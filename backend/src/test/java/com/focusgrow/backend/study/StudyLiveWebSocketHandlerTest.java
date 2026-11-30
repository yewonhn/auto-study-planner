package com.focusgrow.backend.study;

import org.junit.jupiter.api.Test;
import org.springframework.data.redis.connection.DefaultMessage;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.PingMessage;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketMessage;
import org.springframework.web.socket.WebSocketSession;

import java.io.IOException;
import java.lang.reflect.Proxy;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

/** 접속 중인 화면 관리와 알림 전송. 진짜 연결 대신 가짜 세션으로 확인한다. */
class StudyLiveWebSocketHandlerTest {

    @Test
    void broadcastReachesEveryConnectedScreen() {
        StudyLiveWebSocketHandler handler = new StudyLiveWebSocketHandler();
        FakeScreen a = connect(handler, "a");
        FakeScreen b = connect(handler, "b");

        handler.broadcast("{\"type\":\"STARTED\"}");

        assertEquals(List.of("{\"type\":\"STARTED\"}"), a.texts);
        assertEquals(List.of("{\"type\":\"STARTED\"}"), b.texts);
        assertEquals(2, handler.connectionCount());
    }

    @Test
    void aClosedScreenNoLongerReceivesAnything() {
        StudyLiveWebSocketHandler handler = new StudyLiveWebSocketHandler();
        FakeScreen a = connect(handler, "a");
        FakeScreen b = connect(handler, "b");

        handler.afterConnectionClosed(a.session(), CloseStatus.NORMAL);
        handler.broadcast("hello");

        assertTrue(a.texts.isEmpty());
        assertEquals(List.of("hello"), b.texts);
        assertEquals(1, handler.connectionCount());
    }

    @Test
    void aBrokenScreenIsDroppedWhileTheOthersStillReceive() {
        StudyLiveWebSocketHandler handler = new StudyLiveWebSocketHandler();
        FakeScreen broken = connect(handler, "broken");
        FakeScreen healthy = connect(handler, "healthy");
        broken.failSends = true;

        handler.broadcast("one");
        handler.broadcast("two");

        assertEquals(List.of("one", "two"), healthy.texts);
        assertEquals(1, handler.connectionCount());
        assertTrue(broken.closed);
    }

    @Test
    void pingsKeepTheConnectionAliveAndDropDeadScreens() {
        StudyLiveWebSocketHandler handler = new StudyLiveWebSocketHandler();
        FakeScreen alive = connect(handler, "alive");
        FakeScreen dead = connect(handler, "dead");
        dead.failSends = true;

        handler.sendPings();

        assertEquals(1, alive.pings);
        assertEquals(1, handler.connectionCount());
    }

    @Test
    void redisMessagesAreRelayedToEveryScreenAndStrangersAreIgnored() {
        StudyLiveWebSocketHandler handler = new StudyLiveWebSocketHandler();
        StudyLiveRedisListener listener = new StudyLiveRedisListener(handler);
        FakeScreen screen = connect(handler, "a");
        byte[] channel = "study-channel".getBytes(StandardCharsets.UTF_8);

        String event = new StudyLiveEvent(StudyLiveEvent.Type.STARTED, "s_1", 1L).toJson();
        listener.onMessage(new DefaultMessage(channel, event.getBytes(StandardCharsets.UTF_8)), null);
        listener.onMessage(new DefaultMessage(channel, "hello".getBytes(StandardCharsets.UTF_8)), null);

        assertEquals(List.of(event), screen.texts);
    }

    @Test
    void eventJsonCarriesOnlyTypeSessionAndTime() {
        String json = new StudyLiveEvent(StudyLiveEvent.Type.STOPPED, "s_abc123", 1700000000000L).toJson();
        assertEquals("{\"type\":\"STOPPED\",\"sessionId\":\"s_abc123\",\"at\":1700000000000}", json);
    }

    private static FakeScreen connect(StudyLiveWebSocketHandler handler, String id) {
        FakeScreen screen = new FakeScreen(id);
        handler.afterConnectionEstablished(screen.session());
        return screen;
    }

    /** WebSocketSession 중 우리가 쓰는 부분(getId, isOpen, sendMessage, close)만 흉내 낸다. */
    private static final class FakeScreen {
        final String id;
        final List<String> texts = new CopyOnWriteArrayList<>();
        volatile int pings;
        volatile boolean failSends;
        volatile boolean closed;
        private final WebSocketSession proxy;

        FakeScreen(String id) {
            this.id = id;
            this.proxy = (WebSocketSession) Proxy.newProxyInstance(
                    WebSocketSession.class.getClassLoader(), new Class<?>[]{WebSocketSession.class},
                    (self, method, args) -> {
                        Object result = switch (method.getName()) {
                            case "getId" -> id;
                            case "isOpen" -> !closed;
                            case "sendMessage" -> {
                                if (failSends) {
                                    throw new IOException("연결이 끊겼습니다.");
                                }
                                WebSocketMessage<?> message = (WebSocketMessage<?>) args[0];
                                if (message instanceof TextMessage text) {
                                    texts.add(text.getPayload());
                                } else if (message instanceof PingMessage) {
                                    pings++;
                                }
                                yield null;
                            }
                            case "close" -> {
                                closed = true;
                                yield null;
                            }
                            case "hashCode" -> System.identityHashCode(self);
                            case "equals" -> self == args[0];
                            case "toString" -> "FakeScreen(" + id + ")";
                            default -> null;
                        };
                        return result;
                    });
        }

        WebSocketSession session() {
            return proxy;
        }
    }
}
