package vn.parking.realtime;

import jakarta.servlet.http.HttpSession;
import jakarta.websocket.Session;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.*;
import org.springframework.web.socket.adapter.NativeWebSocketSession;
import org.springframework.web.socket.handler.AbstractWebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

@Component
public class ParkingRealtime extends AbstractWebSocketHandler implements HandshakeInterceptor {
  private static final String HTTP_SESSION = ParkingRealtime.class.getName();
  private static final int MAX_CONNECTIONS = 32;
  private static final String HEARTBEAT = """
      {"eventType":"heartbeat","schemaVersion":1}
      """;

  private final Map<String, Peer> peers = new ConcurrentHashMap<>();
  private final AtomicBoolean changed = new AtomicBoolean();
  private long sequence;

  private record Peer(WebSocketSession socket, Session nativeSocket, HttpSession session,
                      AtomicBoolean sending) {}

  public void occupancyChanged() {
    changed.set(true);
  }

  @Override
  public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response,
                                 WebSocketHandler handler, Map<String, Object> attributes) {
    if (!(request instanceof ServletServerHttpRequest servlet) || request.getPrincipal() == null)
      return false;
    HttpSession session = servlet.getServletRequest().getSession(false);
    if (session == null || !active(session)) return false;
    attributes.put(HTTP_SESSION, session);
    return true;
  }

  @Override
  public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response,
                             WebSocketHandler handler, Exception exception) {}

  @Override
  public synchronized void afterConnectionEstablished(WebSocketSession socket) throws IOException {
    if (peers.size() >= MAX_CONNECTIONS
        || !(socket.getAttributes().get(HTTP_SESSION) instanceof HttpSession session)
        || !active(session)
        || peers.values().stream().anyMatch(peer -> peer.session().getId().equals(session.getId()))
        || !(socket instanceof NativeWebSocketSession nativeSocket)
        || nativeSocket.getNativeSession(Session.class) == null) {
      socket.close(CloseStatus.POLICY_VIOLATION);
      return;
    }
    socket.setTextMessageSizeLimit(1024);
    socket.setBinaryMessageSizeLimit(1024);
    Session transport = nativeSocket.getNativeSession(Session.class);
    transport.getAsyncRemote().setSendTimeout(2000);
    Peer peer = new Peer(socket, transport, session, new AtomicBoolean());
    peers.put(socket.getId(), peer);
    send(peer, HEARTBEAT);
  }

  @Override
  public void handleMessage(WebSocketSession socket, WebSocketMessage<?> message) throws Exception {
    if (!(message instanceof PongMessage)) socket.close(CloseStatus.POLICY_VIOLATION);
  }

  @Override
  public void afterConnectionClosed(WebSocketSession socket, CloseStatus status) {
    peers.remove(socket.getId());
  }

  @Override
  public void handleTransportError(WebSocketSession socket, Throwable error) {
    Peer peer = peers.remove(socket.getId());
    if (peer != null) close(peer, CloseStatus.SERVER_ERROR);
  }

  @Scheduled(fixedDelay = 1000)
  void deliver() {
    boolean invalidate = changed.getAndSet(false);
    long next = ++sequence;
    String message = invalidate
        ? """
          {"eventType":"parking.slot.updated","schemaVersion":1,"eventId":"%s","occurredAt":"%s","sequence":%d}
          """.formatted(UUID.randomUUID(), Instant.now(), next)
        : next % 15 == 0 ? HEARTBEAT : null;
    for (Peer peer : peers.values()) {
      if (!active(peer.session())) close(peer, CloseStatus.POLICY_VIOLATION);
      else if (message != null) send(peer, message);
    }
  }

  private void send(Peer peer, String message) {
    if (!peer.sending().compareAndSet(false, true)) {
      close(peer, CloseStatus.SERVER_ERROR);
      return;
    }
    try {
      peer.nativeSocket().getAsyncRemote().sendText(message, result -> {
        peer.sending().set(false);
        if (!result.isOK()) close(peer, CloseStatus.SERVER_ERROR);
      });
    } catch (IllegalStateException disconnected) {
      close(peer, CloseStatus.SERVER_ERROR);
    }
  }

  private static boolean active(HttpSession session) {
    try {
      int seconds = session.getMaxInactiveInterval();
      return session.getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY) != null
          && (seconds <= 0 || System.currentTimeMillis() - session.getLastAccessedTime() < seconds * 1000L);
    } catch (IllegalStateException expired) {
      return false;
    }
  }

  private void close(Peer peer, CloseStatus reason) {
    peers.remove(peer.socket().getId(), peer);
    try {
      peer.socket().close(reason);
    } catch (IOException ignored) {
      // The transport has already gone away.
    }
  }
}
