#pragma once
#include <atomic>
#include <ctime>
#include <esp_tls.h>
#include <mbedtls/ssl.h>

namespace parking {
// DNS can block on the Arduino core. Resolve off the backend task so a lookup
// cannot delay an in-flight scan or bypass its network deadline.
inline uint32_t backendAddress() {
    static std::atomic<uint32_t> address{0};
    static std::atomic<bool> resolving{false};
    static uint32_t lastLookup = 0;
    static bool lookupStarted = false;

    const uint32_t now = millis();
    const uint32_t cached = address.load();
    if ((!lookupStarted || now - lastLookup >= (cached ? 60000u : 5000u)) &&
        !resolving.exchange(true)) {
        lookupStarted = true;
        lastLookup = now;
        if (xTaskCreate([](void*) {
                IPAddress resolved;
                if (WiFi.hostByName(PARKING_BACKEND_HOST, resolved) == 1)
                    address.store(static_cast<uint32_t>(resolved));
                resolving.store(false);
                vTaskDelete(nullptr);
            }, "ParkingDNS", 4096, nullptr, 1, nullptr) != pdPASS) {
            resolving.store(false);
        }
    }
    return cached;
}

inline bool retryTls(int result) {
    return result == MBEDTLS_ERR_SSL_WANT_READ || result == MBEDTLS_ERR_SSL_WANT_WRITE;
}

inline HttpReply postHttps(const std::string& request, uint32_t started, uint32_t budgetMs,
                           bool& mayHaveSent) {
    const uint32_t address = backendAddress();
    // Certificate validity dates require a synchronized clock. Never send an
    // authenticated request on a TLS connection that cannot be verified.
    if (!address || std::time(nullptr) < 1704067200) return {};
    const auto ip = IPAddress(address).toString();
    const auto inBudget = [&] { return uint32_t(millis() - started) < budgetMs; };

    esp_tls_cfg_t options{};
    options.cacert_buf = reinterpret_cast<const unsigned char*>(PARKING_BACKEND_TLS_CA);
    options.cacert_bytes = sizeof(PARKING_BACKEND_TLS_CA);
    // Connect to the cached address while using the configured DNS name for
    // both SNI and certificate hostname verification.
    options.common_name = PARKING_BACKEND_HOST;
    options.non_block = true;
    options.timeout_ms = static_cast<int>(budgetMs);
    struct Connection {
        esp_tls_t* handle = esp_tls_init();
        ~Connection() { if (handle) esp_tls_conn_destroy(handle); }
    } tls;
    if (!tls.handle) return {};

    bool connected = false;
    while (inBudget()) {
        const int result = esp_tls_conn_new_async(ip.c_str(), ip.length(), PARKING_BACKEND_PORT,
                                                  &options, tls.handle);
        if (result < 0) return {};
        if (result == 1) { connected = true; break; }
        vTaskDelay(1);
    }
    if (!connected) return {};

    size_t sent = 0;
    while (sent < request.size() && inBudget()) {
        // A TLS write can place part of a record on the socket before it
        // reports WANT_WRITE, so preserve the caller's uncertain-send state.
        mayHaveSent = true;
        const int count = esp_tls_conn_write(tls.handle, request.data() + sent, request.size() - sent);
        if (retryTls(count)) { vTaskDelay(1); continue; }
        if (count <= 0) return {};
        sent += count;
    }
    if (sent != request.size()) return {};

    HttpReply reply;
    std::string wire; wire.reserve(2048);
    while (inBudget()) {
        char buffer[512];
        const int count = esp_tls_conn_read(tls.handle, buffer, sizeof(buffer));
        if (retryTls(count)) { vTaskDelay(1); continue; }
        const bool eof = count == 0 || count == MBEDTLS_ERR_SSL_PEER_CLOSE_NOTIFY;
        if (count < 0 && !eof) return {};
        if (count > 0) wire.append(buffer, count);
        const auto state = parseHttp(wire, eof, reply);
        if (state == HttpParse::Complete && inBudget()) return reply;
        if (state == HttpParse::Invalid || eof) return {};
    }
    return {};
}
}
