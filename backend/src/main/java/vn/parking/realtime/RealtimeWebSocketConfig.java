package vn.parking.realtime;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

@Configuration
@EnableWebSocket
public class RealtimeWebSocketConfig implements WebSocketConfigurer {
  private final ParkingRealtime realtime;

  private final String publicUrl;

  public RealtimeWebSocketConfig(ParkingRealtime realtime, @Value("${parking.public-url}") String publicUrl) {
    this.publicUrl = publicUrl;
    this.realtime = realtime;
  }

  @Override
  public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
    registry.addHandler(realtime, "/api/v1/realtime/parking")
        .addInterceptors(realtime).setAllowedOrigins(publicUrl);
    registry.addHandler(realtime, "/api/v1/realtime/operations")
        .addInterceptors(realtime).setAllowedOrigins(publicUrl);
  }
}
