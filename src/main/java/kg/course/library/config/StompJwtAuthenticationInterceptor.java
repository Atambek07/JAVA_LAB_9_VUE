package kg.course.library.config;

import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;

/**
 * ЛР 8 (вариант на Vue): вход в WebSocket по JWT. У SPA нет cookie сессии, поэтому токен
 * приходит в заголовке {@code Authorization: Bearer ...} кадра STOMP CONNECT (браузер не умеет
 * ставить свои заголовки на само рукопожатие WebSocket). Токен проверяется тем же
 * {@link JwtDecoder}, что и в REST API (подпись HS256, срок exp), роли — тем же конвертером.
 * Пользователя, записанного в CONNECT, Spring запоминает для всех следующих кадров сессии:
 * по нему работают права на подписки ({@link WebSocketSecurityConfig}) и личные очереди
 * {@code /user/queue/...}. Нет токена — пользователь не задан, и CONNECT отклонит
 * правило {@code nullDestMatcher().authenticated()}; неверный или истёкший токен — ошибка сразу.
 */
public class StompJwtAuthenticationInterceptor implements ChannelInterceptor {

    private static final String BEARER = "Bearer ";

    private final JwtDecoder jwtDecoder;
    private final JwtAuthenticationConverter converter;

    public StompJwtAuthenticationInterceptor(JwtDecoder jwtDecoder, JwtAuthenticationConverter converter) {
        this.jwtDecoder = jwtDecoder;
        this.converter = converter;
    }

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || !StompCommand.CONNECT.equals(accessor.getCommand())) {
            return message;
        }
        String header = accessor.getFirstNativeHeader("Authorization");
        if (header != null && header.startsWith(BEARER)) {
            try {
                accessor.setUser(converter.convert(jwtDecoder.decode(header.substring(BEARER.length()))));
            } catch (JwtException e) {
                // причина (подпись, срок) клиенту не сообщается — как и в 401 REST API
                throw new BadCredentialsException("Недействительный токен доступа", e);
            }
        }
        return message;
    }
}
