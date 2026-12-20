#pragma once
// Copy to parking_config.h (ignored by Git). Uncomment to use the Render demo.
// #define PARKING_RENDER_BACKEND
#define PARKING_WIFI_SSID "YOUR_WIFI"
#define PARKING_WIFI_PASSWORD "YOUR_WIFI_PASSWORD"
#ifdef PARKING_RENDER_BACKEND
#define PARKING_BACKEND_HOST "main-parking-web.onrender.com"
#define PARKING_BACKEND_PORT 443
#define PARKING_BACKEND_TLS_CA parking::RenderRootCa
#else
// The plain HTTP transport is for a trusted demo LAN. Use the backend IPv4.
#define PARKING_BACKEND_IP "192.168.1.117"
#define PARKING_BACKEND_PORT 3000
#endif
#define PARKING_DEVICE_ID "ESP32-01"
#define PARKING_DEVICE_KEY "COPY_DEVICE_KEY_FROM_PROJECT_ENV"
// Local OTA login, separate from website accounts. Stop the model before OTA.
#define PARKING_OTA_USER "admin"
#define PARKING_OTA_PASSWORD "CHANGE_THIS_OTA_PASSWORD"

// Compile-only check. For a device set all four macros in ignored parking_config.h.
// Use a broker DNS name matching its certificate and a separate per-device password.
#ifdef PARKING_MQTT_COMPILE_CHECK
#define PARKING_MQTT_HOST "broker.invalid"
#define PARKING_MQTT_PORT 8883
#define PARKING_MQTT_CA ""
#define PARKING_MQTT_PASSWORD ""
#endif
