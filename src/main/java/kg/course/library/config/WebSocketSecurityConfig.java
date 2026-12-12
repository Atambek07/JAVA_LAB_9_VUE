package kg.course.library.config;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.security.authorization.AuthorizationManager;
import org.springframework.security.config.annotation.web.socket.EnableWebSocketSecurity;
import org.springframework.security.messaging.access.intercept.MessageMatcherDelegatingAuthorizationManager;

/**
 * ЛР 8, задание 7 (после /critique): права на STOMP-сообщения. Вход проверяется в кадре
 * CONNECT по JWT ({@link StompJwtAuthenticationInterceptor}); без этих правил читатель мог бы
 * подписаться на /topic/loans (чужие номера билетов и книги) и отправлять сообщения прямо в
 * /topic/** или в чужие /user/.../queue/** (поддельные уведомления).
 * <ul>
 *   <li>/topic/loans — только LIBRARIAN и ADMIN (как данные выдач в правилах ЛР 6);</li>
 *   <li>/user/queue/notifications — только READER (каждому — свои сообщения);</li>
 *   <li>SEND от клиента и всё прочее — запрещено: писать в темы может только сервер.</li>
 * </ul>
 * CSRF-проверка кадра CONNECT отключена бином {@code csrfChannelInterceptor} (вход по JWT, не по cookie).
 */
@Configuration
@EnableWebSocketSecurity
public class WebSocketSecurityConfig {

    @Bean
    public AuthorizationManager<Message<?>> messageAuthorizationManager(
            MessageMatcherDelegatingAuthorizationManager.Builder messages) {
        messages
                // CONNECT, DISCONNECT, HEARTBEAT, UNSUBSCRIBE — без адреса назначения
                .nullDestMatcher().authenticated()
                .simpSubscribeDestMatchers("/topic/loans").hasAnyRole("LIBRARIAN", "ADMIN")
                .simpSubscribeDestMatchers("/user/queue/notifications").hasRole("READER")
                .anyMessage().denyAll();
        return messages.build();
    }

    /**
     * Вариант на Vue: CSRF для STOMP не нужен. {@code @EnableWebSocketSecurity} по умолчанию
     * требует CSRF-токен в кадре CONNECT — это защита от входа по cookie сессии, которую браузер
     * отправляет сам. Здесь вход только по JWT в заголовке CONNECT, его чужой сайт подставить не может.
     * Spring Security берёт перехватчик CSRF из бина с этим именем; пустой перехватчик отключает проверку.
     */
    @Bean
    public ChannelInterceptor csrfChannelInterceptor() {
        return new ChannelInterceptor() {
        };
    }
}
