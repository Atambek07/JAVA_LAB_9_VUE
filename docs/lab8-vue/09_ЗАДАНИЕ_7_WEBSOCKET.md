# 09. Задание 7. Уведомления в реальном времени (WebSocket)

[← Оглавление](00_ОГЛАВЛЕНИЕ.md)

## Что требует методичка

- зависимость `spring-boot-starter-websocket`, конечная точка `/ws`, брокер с префиксом `/topic` (`@EnableWebSocketMessageBroker`);
- при выдаче и возврате сервис публикует событие (`ApplicationEventPublisher`); обработчик `@TransactionalEventListener(phase = AFTER_COMMIT)` отправляет сообщение в `/topic/loans` через `SimpMessagingTemplate`;
- страница выдач подписана на `/topic/loans` (клиент STOMP) и обновляет таблицу; операция в одной вкладке видна во второй без перезагрузки;
- подключение к `/ws` — только аутентифицированным.

## Теория в двух абзацах

**HTTP** — «спросил — получил ответ»: сервер не может сам написать браузеру. **WebSocket** — постоянное двустороннее соединение: открывается один раз (запрос с заголовком `Upgrade: websocket`, ответ `101`), дальше сервер присылает сообщения когда угодно.

**STOMP** — простой протокол сообщений поверх WebSocket. Он добавляет **адреса** и **подписки**: клиент подписывается на `/topic/loans`, сервер отправляет туда сообщение, его получают все подписчики. **Брокер** хранит подписки и раздаёт сообщения; у нас простой брокер в памяти приложения.

```mermaid
sequenceDiagram
    participant B as Браузер (stompjs)
    participant S as Spring /ws
    B->>S: GET /ws, Upgrade: websocket
    S-->>B: 101 Switching Protocols
    B->>S: CONNECT (Authorization: Bearer JWT)
    S-->>B: CONNECTED
    B->>S: SUBSCRIBE /topic/loans
    Note over B,S: соединение открыто
    S-->>B: MESSAGE /topic/loans {type: ISSUED, loanId: 17…}
```

## Вся цепочка от выдачи до второй вкладки

```mermaid
sequenceDiagram
    actor A as Вкладка A (Каныкей)
    participant API as LoanController
    participant L as LibraryService
    participant TX as Транзакция
    participant N as LoanEventNotifier
    participant BR as Брокер /topic/loans
    actor B as Вкладка B (Тимур)
    A->>API: POST /api/loans
    API->>L: issueBook(...)
    L->>TX: INSERT выдачи
    L->>L: events.publishEvent(LoanEvent ISSUED)
    Note over L,N: событие ждёт конца транзакции
    TX->>TX: COMMIT
    TX-->>N: AFTER_COMMIT → onLoanEvent(event)
    N->>BR: messaging.convertAndSend("/topic/loans", event)
    BR-->>B: MESSAGE {type: ISSUED, loanId}
    B->>API: GET /api/loans?status=ACTIVE (перечитать таблицу)
    B-->>B: новая строка появилась и подсветилась
```

## Сервер

| Что | Файл |
|---|---|
| `/ws`, брокер `/topic` и `/queue`, разрешённые адреса страницы | `config/WebSocketConfig.java` |
| вход в STOMP по JWT | `config/StompJwtAuthenticationInterceptor.java` |
| права на подписки | `config/WebSocketSecurityConfig.java` |
| событие при выдаче и возврате | `LibraryService.java` → `publishEvent(new LoanEvent(...))` |
| отправка после коммита | `service/LoanEventNotifier.java` |

```java
@Configuration
@EnableWebSocketMessageBroker
@Order(Ordered.HIGHEST_PRECEDENCE + 99)          // раньше настройки Spring Security (+100)
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOriginPatterns(allowedOrigins);   // адрес фронтенда
    }
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/topic", "/queue");
        registry.setUserDestinationPrefix("/user");
    }
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new StompJwtAuthenticationInterceptor(jwtDecoder, jwtAuthenticationConverter));
    }
}
```

```java
@Component
public class LoanEventNotifier {
    @TransactionalEventListener(phase = TransactionPhase.AFTER_COMMIT)
    public void onLoanEvent(LoanEvent event) {
        messaging.convertAndSend("/topic/loans", event);
    }
}
```

### «Только аутентифицированным» — вход по JWT

Браузер не умеет добавлять свои заголовки к самому рукопожатию WebSocket. Поэтому токен передаётся в заголовке **кадра STOMP `CONNECT`**, и его проверяет перехватчик:

```mermaid
flowchart LR
    C["кадр CONNECT"] --> H{"есть заголовок<br/>Authorization: Bearer?"}
    H -- нет --> NO["пользователь не задан →<br/>правило authenticated()<br/>отклоняет CONNECT"]
    H -- да --> D{"JwtDecoder:<br/>подпись и срок верны?"}
    D -- нет --> BAD["ошибка, соединение закрыто"]
    D -- да --> U["accessor.setUser(роли из JWT)<br/>— пользователь сессии STOMP"]
    U --> P{"SUBSCRIBE /topic/loans:<br/>LIBRARIAN или ADMIN?"}
    P -- да --> OK["подписка принята"]
    P -- нет --> DENY["отказ"]
```

```java
public Message<?> preSend(Message<?> message, MessageChannel channel) {
    StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
    if (accessor == null || !StompCommand.CONNECT.equals(accessor.getCommand())) return message;
    String header = accessor.getFirstNativeHeader("Authorization");
    if (header != null && header.startsWith("Bearer ")) {
        accessor.setUser(converter.convert(jwtDecoder.decode(header.substring(7))));   // тот же JwtDecoder, что у REST
    }
    return message;
}
```

- `@Order(HIGHEST_PRECEDENCE + 99)` — наша настройка применяется **раньше** настройки безопасности Spring (`+100`), поэтому перехватчик успевает записать пользователя до проверки прав.
- Права на подписки (`WebSocketSecurityConfig`): CONNECT — только вошедшим; `/topic/loans` — LIBRARIAN и ADMIN; `/user/queue/notifications` — READER; всё остальное запрещено.
- CSRF для STOMP отключён пустым бином `csrfChannelInterceptor`: вход по JWT в заголовке, не по cookie ([07 — безопасность](07_ЗАДАНИЕ_5_БЕЗОПАСНОСТЬ.md)).
- Рукопожатие пускается только с адресов из `app.web.allowed-origins` (по умолчанию `http://localhost:5173`) — страница чужого сайта не откроет наш WebSocket.

## Браузер

`frontend/src/stores/realtime.js` — одно подключение на всё приложение:

```js
client = new Client({
  brokerURL: `ws://${location.host}/ws`,      // через прокси Vite на бэкенд
  reconnectDelay: 5000,                       // обрыв → переподключение через 5 с
  beforeConnect: async (self) => {            // перед каждой попыткой — свежий токен
    if (/* токен почти истёк */) await auth.refresh()
    self.connectHeaders = { Authorization: `Bearer ${auth.accessToken}` }
  },
  onConnect: () => { /* заново подписаться на все адреса */ },
})
```

`frontend/src/views/LoansView.vue`:

```js
onMounted(() => {
  stop = realtime.on('/topic/loans', async (event) => {
    await reload()                                   // перечитать таблицу через REST
    if (event?.type === 'ISSUED') mark(event.loanId) // подсветить новую строку
  })
})
onUnmounted(() => stop?.())                          // ушли со страницы — отписались
```

В сообщении нет таблицы, только сигнал «что-то изменилось». Таблицу браузер перечитывает обычным запросом — с проверкой прав и актуальными данными.

Точка в шапке показывает состояние: зелёная — подключено, жёлтая — подключается, серая — нет связи.

## Почему AFTER_COMMIT

```mermaid
flowchart TB
    subgraph Плохо["@EventListener — сразу"]
        A1["INSERT выдачи"] --> A2["сообщение ушло"]
        A2 --> A3["правило нарушено → ROLLBACK"]
        A3 --> A4["вторая вкладка показывает выдачу,<br/>которой нет"]
    end
    subgraph Хорошо["@TransactionalEventListener(AFTER_COMMIT)"]
        B1["INSERT выдачи"] --> B2["COMMIT"]
        B2 --> B3["только теперь сообщение"]
        B1 -.-> B4["ROLLBACK → сообщения нет"]
    end
```

## Тесты

`src/test/java/kg/course/library/web/WebSocketIntegrationTest.java` — настоящий STOMP-клиент к запущенному серверу:

| Тест | Проверяет |
|---|---|
| `issueAndReturn_elsewhere_arriveToSubscriber_afterCommit` | выдача и возврат приходят подписчику; откатившаяся выдача — нет |
| `reader_cannotSubscribeToLoansTopic` | читатель не получает `/topic/loans` |
| `connectWithoutToken_rejected` | без JWT подключиться нельзя |
| `connectWithForgedToken_rejected` | поддельный JWT — отказ |
| `handshakeFromForeignOrigin_rejected` | рукопожатие с чужого адреса — отказ |
| `dueSoonNotification_onlyToOwner` | доп. задание ([10](10_ДОП_ЗАДАНИЕ_УВЕДОМЛЕНИЯ.md)) |

## Как проверить

1. `kanykei` в обычном окне, `timur` в окне инкогнито, обоим открыть «Выдачи».
2. У Каныкей выдать книгу → у Тимура строка появится и подсветится сама.
3. У Тимура «Принять» → у Каныкей строка исчезнет.
4. DevTools → Network → WS → `ws` → вкладка Messages: видны кадры `CONNECT`, `SUBSCRIBE`, `MESSAGE`.

## Что сказать преподавателю

> «Сервис при выдаче и возврате публикует событие, а `@TransactionalEventListener(AFTER_COMMIT)` после коммита отправляет его в `/topic/loans` — так никто не увидит выдачу, которая откатилась. Браузер держит одно STOMP-подключение и подписан на эту тему; по сигналу он перечитывает таблицу. Подключиться можно только с JWT: токен идёт в кадре CONNECT, его проверяет перехватчик тем же `JwtDecoder`, что и REST, а права на подписки — `WebSocketSecurityConfig`».
