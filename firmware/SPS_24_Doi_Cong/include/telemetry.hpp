#pragma once
#include <mqtt_client.h>
#include <sys/time.h>

namespace telemetry {
constexpr char ackTopic[] = "parking/v1/" PARKING_DEVICE_ID "/ack";
constexpr char heartbeatTopic[] = "parking/v1/" PARKING_DEVICE_ID "/heartbeat";
static esp_mqtt_client_handle_t client = nullptr;
static std::atomic<bool> subscribed{false};
struct Packet { char body[256]; };
static QueueHandle_t inbox;

inline esp_err_t event(esp_mqtt_event_handle_t e) {
  switch (e->event_id) {
    case MQTT_EVENT_CONNECTED:
      esp_mqtt_client_subscribe(e->client, ackTopic, 0);
      break;
    case MQTT_EVENT_SUBSCRIBED:
      subscribed.store(true);
      break;
    case MQTT_EVENT_DISCONNECTED:
      subscribed.store(false);
      backendReady.store(false);
      break;
    case MQTT_EVENT_DATA: {
      Packet p{};
      if (e->retain || e->topic_len != sizeof(ackTopic)-1 ||
          memcmp(e->topic, ackTopic, sizeof(ackTopic)-1) ||
          e->data_len != e->total_data_len || e->data_len <= 0 ||
          size_t(e->data_len) >= sizeof(p.body)) break;
      memcpy(p.body, e->data, e->data_len);
      xQueueOverwrite(inbox, &p);
      break;
    }
    default: break;
  }
  return ESP_OK;
}

inline void begin() {
  if (!strlen(PARKING_MQTT_CA) || !strlen(PARKING_MQTT_PASSWORD) ||
      !strlen(PARKING_MQTT_HOST)) return;
  configTime(0, 0, "pool.ntp.org", "time.google.com");
  inbox = xQueueCreate(1, sizeof(Packet));
  if (!inbox) return;
  esp_mqtt_client_config_t cfg{};
  cfg.host = PARKING_MQTT_HOST;
  cfg.port = PARKING_MQTT_PORT;
  cfg.transport = MQTT_TRANSPORT_OVER_SSL;
  cfg.cert_pem = PARKING_MQTT_CA;
  cfg.username = PARKING_DEVICE_ID;
  cfg.password = PARKING_MQTT_PASSWORD;
  cfg.client_id = PARKING_DEVICE_ID;
  cfg.keepalive = 15;
  cfg.reconnect_timeout_ms = 5000;
  cfg.network_timeout_ms = 1800;
  cfg.event_handle = event;
  client = esp_mqtt_client_init(&cfg);
  if (client) esp_mqtt_client_start(client);
}

inline bool send(JsonDocument& h, JsonDocument& answer) {
  timeval now{};
  gettimeofday(&now, nullptr);
  if (!subscribed.load() || now.tv_sec < 1700000000) return false;
  h["sentAt"] = int64_t(now.tv_sec)*1000 + now.tv_usec/1000;
  std::string body;
  serializeJson(h, body);
  xQueueReset(inbox);
  // Only the next live snapshot is useful. Do not spool offline messages.
  if (esp_mqtt_client_publish(client, heartbeatTopic, body.c_str(), body.size(), 0, 0) < 0)
    return false;
  Packet p{};
  return xQueueReceive(inbox, &p, pdMS_TO_TICKS(1200)) == pdTRUE &&
    subscribed.load() && !deserializeJson(answer, static_cast<const char*>(p.body)) &&
    answer["bootId"].is<const char*>() && !strcmp(answer["bootId"], bootId) &&
    answer["seq"].is<uint64_t>() && answer["seq"].as<uint64_t>() == h["seq"].as<uint64_t>();
}
} // namespace telemetry
