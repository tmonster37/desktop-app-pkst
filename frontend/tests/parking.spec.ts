import { test, expect, APIRequestContext } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
const env = Object.fromEntries(
  readFileSync(resolve(__dirname, process.env.E2E_BASE_URL === "https://localhost:18443" ? "../../.runtime/iot.env" : "../../.env"), "utf8")
    .split(/\r?\n/)
    .filter((l) => /^[A-Z_]+=/.test(l))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1)];
    }),
);
async function mutation(
  request: APIRequestContext,
  path: string,
  body: object,
  headers: Record<string, string> = {},
) {
  const token = await (await request.get("/api/v1/auth/csrf")).json();
  const response = await request.post("/api/v1" + path, {
    data: body,
    headers: { [token.headerName]: token.token, ...headers },
  });
  expect(response.ok(), await response.text()).toBeTruthy();
  return response.json();
}
test("public registration, USER empty state, ADMIN assignment, payment, parking and audit", async ({
  page,
  request,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const username = "e2e" + Date.now(),
    password = "Browser-test-123456";
  await page.goto("/register");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill(username);
  await page.getByLabel("Họ và tên", { exact: true }).fill("Khách kiểm thử");
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByLabel("Xác nhận mật khẩu").fill(password);
  await page.getByLabel("Số điện thoại", { exact: true }).fill("0912345678");
  await page.getByRole("button", { name: "Tạo tài khoản" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill(username);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await expect(
    page.getByText(
      "Bạn chưa có thẻ. Vui lòng liên hệ quản trị viên để được cấp thẻ.",
    ),
  ).toBeVisible();
  await page.goto("/admin/users");
  await expect(
    page.getByRole("heading", { name: "Không có quyền truy cập" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Đăng xuất" }).click();
  await expect(page).toHaveURL(/\/login/);
  await page
    .getByLabel("Tên đăng nhập", { exact: true })
    .fill(env.ADMIN_USERNAME);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(env.ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.goto("/admin/cards");
  await page.getByRole("button", { name: "Cấp thẻ mới" }).click();
  await page.getByLabel("Tìm chủ thẻ").fill(username);
  const select = page.getByRole("combobox", {
    name: "Người dùng",
    exact: true,
  });
  await expect(select.locator("option")).toHaveCount(2);
  await select.selectOption({ label: "Khách kiểm thử · " + username });
  const uid = Date.now().toString(16).slice(-8).toUpperCase();
  await page.getByLabel("UID đọc từ thẻ vật lý").fill(uid);
  await page.getByRole("button", { name: "Cấp thẻ", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("link", { name: uid + " ↗" }).click();
  await expect(page.getByText("Chọn gói gia hạn")).toBeVisible();
  await page.getByRole("button", { name: "Chọn gói" }).first().click();
  await expect(page).toHaveURL(/\/payments\//);
  await expect(page.getByText("THANH TOÁN MÔ PHỎNG")).toBeVisible();
  await page.getByRole("button", { name: "Callback lặp", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Đã thanh toán — Đã gia hạn" }),
  ).toBeVisible();
  // Register a test device through the device API independently of browser sessions.
  const boot = crypto.randomUUID();
  const headers = { "X-Device-Id": "ESP32-01", "X-Device-Key": env.DEVICE_KEY };
  const hb = await request.post("/api/v1/device/heartbeats", {
    headers,
    data: {
      bootId: boot,
      seq: 1,
      uptimeMs: 0,
      firmwareVersion: "e2e-test",
      slots: ["S1", "S2", "S3"].map((slotId) => ({ slotId, state: "FREE" })),
    },
  });
  expect(hb.ok()).toBeTruthy();
  const initialHistory = page.waitForResponse(
    (response) => new URL(response.url()).pathname === "/api/v1/parking/sessions",
  );
  await page.goto("/parking-history");
  await initialHistory;
  const session = page.getByRole("row").filter({
    has: page.getByRole("cell", { name: uid, exact: true }),
  });
  await expect(session).toHaveCount(0);
  const entry = await request.post("/api/v1/device/access-events", {
    headers,
    data: {
      eventId: crypto.randomUUID(),
      bootId: boot,
      gate: "IN",
      cardUid: uid,
    },
  });
  expect((await entry.json()).reason).toBe("ENTRY_ALLOWED");
  await expect(session).toContainText("Đang trong bãi", { timeout: 10000 });
  const exit = await request.post("/api/v1/device/access-events", {
    headers,
    data: {
      eventId: crypto.randomUUID(),
      bootId: boot,
      gate: "OUT",
      cardUid: uid,
    },
  });
  expect((await exit.json()).reason).toBe("EXIT_ALLOWED");
  await expect(session).toContainText("Đã kết thúc", { timeout: 10000 });
  await page.goto("/admin/access-events");
  await expect(
    page.getByRole("cell", { name: uid, exact: true }).first(),
  ).toBeVisible();
  await page.goto("/admin/audit");
  await expect(
    page.getByRole("cell", { name: "CARD_RENEWED", exact: true }).first(),
  ).toBeVisible();
  await page.goto("/dashboard");
  await expect(
    page.getByText("Không gian bãi đỗ", { exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("dashboard-desktop.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: test.info().outputPath("dashboard-mobile.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBeTruthy();
  expect(errors).toEqual([]);
});
test("login rejects missing CSRF and device API rejects cookie-only authentication", async ({
  request,
}) => {
  const login = await request.post("/api/v1/auth/login", {
    data: { username: env.ADMIN_USERNAME, password: env.ADMIN_PASSWORD },
  });
  expect(login.status()).toBe(403);
  const device = await request.post("/api/v1/device/heartbeats", { data: {} });
  expect(device.status()).toBe(401);
});
test("credential form cannot submit before JavaScript hydration", async ({
  browser,
  baseURL,
}) => {
  const context = await browser.newContext({ baseURL, javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/login");
  await expect(
    page.getByRole("button", { name: "Đăng nhập", exact: true }),
  ).toBeDisabled();
  await expect(page.locator("form")).toHaveAttribute("method", "post");
  await context.close();
});
test("ten sensor changes reach the visible dashboard and stale heartbeat becomes UNKNOWN", async ({
  page,
  request,
}) => {
  test.setTimeout(70000);
  await page.goto("/login");
  await page
    .getByLabel("Tên đăng nhập", { exact: true })
    .fill(env.ADMIN_USERNAME);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(env.ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  const boot = crypto.randomUUID(),
    headers = { "X-Device-Id": "ESP32-01", "X-Device-Key": env.DEVICE_KEY };
  for (let i = 0; i < 10; i++) {
    const state = i % 2 === 0 ? "OCCUPIED" : "FREE";
    const response = await request.post("/api/v1/device/heartbeats", {
      headers,
      data: {
        bootId: boot,
        seq: i + 1,
        uptimeMs: i * 3000,
        firmwareVersion: "polling-test",
        slots: [
          { slotId: "S1", state },
          { slotId: "S2", state: "FREE" },
          { slotId: "S3", state: "FREE" },
        ],
      },
    });
    expect(response.ok()).toBeTruthy();
    await expect(page.locator(".slot").first()).toHaveClass(
      new RegExp(state.toLowerCase()),
      { timeout: 5000 },
    );
  }
  await expect(page.locator(".device-stat")).toContainText("Mất kết nối", {
    timeout: 19000,
  });
  await expect(page.locator(".slot.unknown")).toHaveCount(3);
  // API failure must be distinct from an independently reported device OFFLINE state.
  await page.route("**/api/v1/parking/occupancy", (route) => route.abort());
  await expect(
    page.getByRole("alert").filter({ hasText: "Không kết nối được hệ thống" }),
  ).toBeVisible({ timeout: 5000 });
});

test("customer checks availability, holds, confirms and cancels a parking reservation", async ({ page }) => {
    const username = "booking" + Date.now();
    const password = "Booking-test-123456";
    await page.goto("/register");
    await page.getByLabel("Tên đăng nhập", { exact: true }).fill(username);
    await page.getByLabel("Họ và tên", { exact: true }).fill("Khách đặt chỗ");
    await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
    await page.getByLabel("Xác nhận mật khẩu").fill(password);
    await page.getByLabel("Số điện thoại", { exact: true }).fill("0987654321");
    await page.getByRole("button", { name: "Tạo tài khoản" }).click();
    await expect(page).toHaveURL(/\/login/);
    await page.getByLabel("Tên đăng nhập", { exact: true }).fill(username);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(password);
    await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.getByRole("link", { name: "Đặt chỗ đỗ xe" }).click();

    const range = await page.evaluate(() => [60, 120].map((minutes) => {
      const local = new Date(Date.now() + minutes * 60_000);
      return new Date(local.getTime() - local.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
    }));
    await page.getByLabel("Bắt đầu", { exact: true }).fill(range[0]);
    await page.getByLabel("Kết thúc", { exact: true }).fill(range[1]);
    await page.getByRole("button", { name: "Kiểm tra chỗ trống" }).click();
    await expect(page.getByLabel("Vị trí", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Giữ chỗ" }).click();
    await expect(page.getByText("Đã giữ chỗ. Xác nhận trước khi hết hạn.")).toBeVisible();
    await page.getByRole("button", { name: "Xác nhận", exact: true }).click();
    await expect(page.getByRole("status").filter({ hasText: "Đã xác nhận" })).toBeVisible();
    await page.getByRole("button", { name: "Hủy đặt chỗ" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Đã hủy" })).toBeVisible();
    await page.goto("/admin/bookings");
    await expect(page.getByRole("heading", { name: "Không có quyền truy cập" })).toBeVisible();
  });

test("admin can export the cash-only parking report in CSV", async ({ page }) => {
  const sockets: string[] = [];
  page.on("websocket", (socket) => sockets.push(socket.url()));
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập", { exact: true }).fill(env.ADMIN_USERNAME);
  await page.getByLabel("Mật khẩu", { exact: true }).fill(env.ADMIN_PASSWORD);
  await page.getByRole("button", { name: "Đăng nhập", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard/);
  await page.getByRole("navigation", { name: "Phân tích & Nhật ký" })
    .getByRole("link", { name: "Báo cáo", exact: true }).click();
  const finance = page.getByRole("region", { name: "Phí gửi xe và báo cáo tiền mặt" });
  await expect(finance.getByRole("columnheader", { name: "Tiền mặt đã ghi nhận (VND)" })).toBeVisible();
  expect(sockets.some((url) => url.endsWith("/api/v1/realtime/operations"))).toBe(true);
  const waitForDownload = page.waitForEvent("download");
  await finance.getByRole("button", { name: "Xuất báo cáo tiền mặt CSV" }).click();
  const download = await waitForDownload;
  const csv = readFileSync((await download.path())!, "utf8");
  expect(csv).toContain("Tiền mặt đã ghi nhận (VND)");
  expect(csv).toContain("Thời lượng trung bình (giây)");
  expect(csv.trim().split(/\r?\n/)).toHaveLength(2);
});

test("parking map withdraws server guidance when a sensor becomes unknown", async ({page, request}) => {
  test.skip(process.env.E2E_BASE_URL !== "https://localhost:18443", "IoT staging only");
  await page.goto("/login");
  await page.getByLabel("Tên đăng nhập", {exact:true}).fill(env.ADMIN_USERNAME);
  await page.getByLabel("Mật khẩu", {exact:true}).fill(env.ADMIN_PASSWORD);
  await page.getByRole("button", {name:"Đăng nhập", exact:true}).click();
  await expect(page).toHaveURL(/\/dashboard/);
  const bootId = crypto.randomUUID();
  async function report(seq:number, state:string) {
    const result = await request.post("/api/v1/device/heartbeats", {
      headers: {"X-Device-Id":"ESP32-01", "X-Device-Key":env.DEVICE_KEY},
      data: {bootId, seq, uptimeMs:seq*1000, firmwareVersion:"web-test",
        slots:["OCCUPIED",state,"FREE"].map((value,i)=>({slotId:"S"+(i+1),state:value}))}
    });
    expect(result.ok()).toBeTruthy();
  }
  await report(1,"FREE");
  await page.goto("/parking");
  await expect(page.getByText("Gợi ý S2 · Chưa giữ chỗ")).toBeVisible();
  await report(2,"UNKNOWN");
  await expect(page.getByText("Chưa có gợi ý")).toBeVisible({timeout:7000});
});
