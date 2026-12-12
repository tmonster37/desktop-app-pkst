package vn.parking.realtime;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class RealtimeWebSocketConfig implements WebSocketConfigurer {
  private final ParkingRealtime realtime;

  public RealtimeWebSocketConfig(ParkingRealtime realtime) {
    this.realtime = realtime;
  }

  @Override
  public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
    registry.addHandler(realtime, "/api/v1/realtime/parking").addInterceptors(realtime);
  }
}
