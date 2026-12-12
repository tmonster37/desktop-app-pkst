package vn.parking.realtime;

import jakarta.servlet.http.HttpSession;
import jakarta.websocket.Session;
import java.io.IOException;
import java.time.Instant;
import java.util.Map;
import java.util.Arrays;
import java.util.concurrent.atomic.AtomicInteger;
import java.util.stream.Collectors;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.transaction.event.TransactionalEventListener;
import vn.parking.auth.Actor;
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
                      AtomicBoolean sending, boolean operations, AtomicInteger pending) {}

  public void occupancyChanged() {
    changed.set(true);
    queue(new OperationsChange(OperationsChange.Kind.SLOT_UPDATED, null));
    queue(new OperationsChange(OperationsChange.Kind.DEVICE_UPDATED, null));
  }

  @TransactionalEventListener
  public void committed(OperationsChange event) {
    queue(event);
  }

  private void queue(OperationsChange event) {
    int bit = 1 << event.kind().ordinal();
    for (Peer peer : peers.values()) {
      if (!peer.operations()) continue;
      Actor actor = actor(peer.session());
      if (actor != null && (event.owner() == null || actor.admin() || actor.id().equals(event.owner())))
        peer.pending().getAndUpdate(current -> current | bit);
    }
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
        || peers.values().stream().anyMatch(peer -> peer.session().getId().equals(session.getId())
            && peer.operations() == operations(socket))
        || !(socket instanceof NativeWebSocketSession nativeSocket)
        || nativeSocket.getNativeSession(Session.class) == null) {
      socket.close(CloseStatus.POLICY_VIOLATION);
      return;
    }
    socket.setTextMessageSizeLimit(1024);
    socket.setBinaryMessageSizeLimit(1024);
    Session transport = nativeSocket.getNativeSession(Session.class);
    transport.getAsyncRemote().setSendTimeout(2000);
    Peer peer = new Peer(socket, transport, session, new AtomicBoolean(), operations(socket),
        new AtomicInteger());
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
      else if (peer.operations()) {
        int pending = peer.pending().getAndSet(0);
        if (pending != 0) send(peer, batch(pending, next));
        else if (next % 15 == 0) send(peer, HEARTBEAT);
      } else if (message != null) send(peer, message);
    }
  }

  private static boolean operations(WebSocketSession socket) {
    return socket.getUri() != null && socket.getUri().getPath().equals("/api/v1/realtime/operations");
  }

  private static String batch(int pending, long sequence) {
    String events = Arrays.stream(OperationsChange.Kind.values())
        .filter(kind -> (pending & (1 << kind.ordinal())) != 0)
        .map(kind -> "\""+ kind.eventType() + "\"").collect(Collectors.joining(","));
    return """
        {"eventType":"operations.changed","schemaVersion":1,"eventId":"%s","occurredAt":"%s","sequence":%d,"changes":[%s]}
        """.formatted(UUID.randomUUID(), Instant.now(), sequence, events);
  }

  private static Actor actor(HttpSession session) {
    try {
      if (session.getAttribute(HttpSessionSecurityContextRepository.SPRING_SECURITY_CONTEXT_KEY)
          instanceof SecurityContext context && context.getAuthentication() != null
          && context.getAuthentication().getPrincipal() instanceof Actor principal) return principal;
      return null;
    } catch (IllegalStateException expired) {
      return null;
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
      return actor(session) != null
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
