"""Bounded, read-only occupancy load on the isolated Day 19 loopback server."""
import concurrent.futures
import http.cookiejar
import json
import math
import os
import statistics
import time
import urllib.parse
import urllib.request


def main():
    base = os.environ["PARKING_TEST_BACKEND_URL"].rstrip("/")
    url = urllib.parse.urlsplit(base)
    if url.scheme != "http" or url.netloc != "127.0.0.1:23816" or url.path or url.query or url.fragment:
        raise SystemExit("Expected the isolated Day 19 loopback backend on port 23816")
    jar = http.cookiejar.CookieJar()
    session = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(jar))

    def request(path, body=None, headers=None):
        payload = None if body is None else json.dumps(body).encode()
        return urllib.request.Request(base + "/api/v1" + path, data=payload, headers=headers or {})

    with session.open(request("/auth/csrf"), timeout=5) as response:
        csrf = json.load(response)
    with session.open(request("/auth/login", {
        "username": os.environ["PARKING_TEST_ADMIN_USER"],
        "password": os.environ["PARKING_TEST_ADMIN_PASS"],
    }, {"Content-Type": "application/json", csrf["headerName"]: csrf["token"]}), timeout=5) as response:
        if response.status != 200:
            raise RuntimeError("Isolated login failed")

    def read():
        started = time.perf_counter()
        try:
            with urllib.request.urlopen(request("/parking/occupancy", headers={
                "Cookie": cookie_header
            }), timeout=5) as response:
                body = json.load(response)
                if response.status != 200 or "slots" not in body:
                    return None
        except (OSError, ValueError):
            return None
        return (time.perf_counter() - started) * 1000

    cookie_header = "; ".join(c.name + "=" + c.value for c in jar if c.name == "JSESSIONID")
    if not cookie_header:
        raise RuntimeError("Session cookie missing")
    for _ in range(10):
        if read() is None:
            raise RuntimeError("Occupancy warm-up failed")

    def percentile(samples, fraction):
        return round(samples[math.ceil(fraction * len(samples)) - 1], 2)

    measurements = []
    for workers in (1, 5, 10, 25):
        total = workers * 20
        start = time.perf_counter()
        with concurrent.futures.ThreadPoolExecutor(max_workers=workers) as pool:
            results = list(pool.map(lambda _: read(), range(total)))
        duration = time.perf_counter() - start
        samples = sorted(value for value in results if value is not None)
        measurements.append({
            "workers": workers, "requests": total, "errors": total - len(samples),
            "meanMs": round(statistics.mean(samples), 2) if samples else None,
            "p50Ms": percentile(samples, .50) if samples else None,
            "p95Ms": percentile(samples, .95) if samples else None,
            "p99Ms": percentile(samples, .99) if samples else None,
            "requestsPerSecond": round(total / duration, 1),
        })
    print(json.dumps(measurements))
    return int(any(row["errors"] for row in measurements))


if __name__ == "__main__":
    raise SystemExit(main())
