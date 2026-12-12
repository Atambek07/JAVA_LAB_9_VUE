package kg.course.library.config;

import org.springframework.context.annotation.Configuration;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

/**
 * ЛР 8, задание 7: STOMP поверх WebSocket, адрес {@code /ws}, простой брокер в памяти:
 * {@code /topic/...} — всем подписчикам, {@code /user/queue/...} — одному пользователю.
 *
 * <p>Вариант на Vue: {@code @Order(HIGHEST_PRECEDENCE + 99)} — эта настройка применяется раньше
 * настройки Spring Security ({@code HIGHEST_PRECEDENCE + 100}), поэтому перехватчик JWT стоит в
 * канале до проверки прав и успевает записать пользователя в кадр CONNECT.
 */
@Configuration
@EnableWebSocketMessageBroker
@Order(Ordered.HIGHEST_PRECEDENCE + 99)
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtDecoder jwtDecoder;
    private final JwtAuthenticationConverter jwtAuthenticationConverter;
    private final String[] allowedOrigins;

    public WebSocketConfig(JwtDecoder jwtDecoder, JwtAuthenticationConverter jwtAuthenticationConverter,
                           AppProperties properties) {
        this.jwtDecoder = jwtDecoder;
        this.jwtAuthenticationConverter = jwtAuthenticationConverter;
        this.allowedOrigins = properties.web().allowedOrigins().toArray(String[]::new);
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        // SPA открывается с другого адреса (сервер разработки Vite, :5173): без явного списка
        // Spring пустил бы рукопожатие только с того же origin, что и сервер (:8080)
        registry.addEndpoint("/ws").setAllowedOriginPatterns(allowedOrigins);
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new StompJwtAuthenticationInterceptor(jwtDecoder, jwtAuthenticationConverter));
    }
}
