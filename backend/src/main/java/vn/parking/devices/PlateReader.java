package vn.parking.devices;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.atomic.AtomicBoolean;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import vn.parking.common.Problem;

@Component
public class PlateReader {
  private final ObjectMapper json;
  private final String token;
  private final boolean enabled;
  private final URI scanUri;
  private final AtomicBoolean busy = new AtomicBoolean();
  private final HttpClient client = HttpClient.newBuilder()
      .connectTimeout(Duration.ofMillis(300)).version(HttpClient.Version.HTTP_1_1).build();

  PlateReader(ObjectMapper json,
      @Value("${parking.plate.enabled:false}") boolean enabled,
      @Value("${parking.plate.token:}") String token,
      @Value("${parking.plate.url:http://127.0.0.1:18357/scan}") String url) {
    this.json = json;
    this.enabled = enabled;
    this.token = token;
    URI parsed = URI.create(url);
    String host = parsed.getHost();
    if (enabled && (!"http".equals(parsed.getScheme())
        || host == null
        || !Set.of("127.0.0.1", "localhost", "host.docker.internal").contains(host))) {
      throw new IllegalStateException("Invalid plate URL");
    }
    if (enabled && !token.matches("[a-f0-9]{64}")) throw new IllegalStateException("Missing plate token");
    this.scanUri = parsed;
  }

  boolean enabled() { return enabled; }

  String capture(UUID event, String gate) {
    if (!enabled) return null;
    if (!busy.compareAndSet(false, true)) throw Problem.conflict("CAMERA_BUSY");
    try {
      var body = json.createObjectNode().put("eventId", event.toString()).put("gate", gate);
      var req = HttpRequest.newBuilder(scanUri)
          .header("Authorization", "Bearer " + token).header("Content-Type", "application/json")
          .timeout(Duration.ofMillis(1900)).POST(HttpRequest.BodyPublishers.ofString(body.toString())).build();
      var response = client.send(req, HttpResponse.BodyHandlers.ofString());
      if (response.statusCode() != 200) throw Problem.conflict("CAMERA_UNAVAILABLE");
      var data = json.readTree(response.body());
      if (!event.toString().equals(data.path("eventId").asText()) || !gate.equals(data.path("gate").asText()))
        throw Problem.conflict("CAMERA_UNAVAILABLE");
      String plate = data.path("result").asText();
      if (plate.matches("[0-9]{2}[A-Z][A-Z0-9]?[0-9]{4,5}")) return plate;
      throw Problem.conflict(switch (plate) {
        case "PLATE_AMBIGUOUS", "PLATE_UNREADABLE" -> plate;
        default -> "CAMERA_UNAVAILABLE";
      });
    } catch (InterruptedException ex) {
      Thread.currentThread().interrupt();
      throw Problem.conflict("CAMERA_UNAVAILABLE");
    } catch (java.io.IOException ex) {
      throw Problem.conflict("CAMERA_UNAVAILABLE");
    } finally {
      busy.set(false);
    }
  }
}
