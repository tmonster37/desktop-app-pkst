import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

test("mobile install metadata and offline recovery from a deep link", async ({
  context,
  page,
  request,
}) => {
  await page.goto("/login");

  const manifestUrl = await page.locator('link[rel="manifest"]').getAttribute("href");
  expect(manifestUrl).toBe("/manifest.webmanifest");
  const response = await request.get("/manifest.webmanifest");
  expect(response.ok()).toBeTruthy();
  const manifest = await response.json();
  expect(manifest).toMatchObject({ start_url: "/", scope: "/", display: "standalone" });
  for (const size of [192, 512]) {
    const icon = manifest.icons.find(({ sizes }: { sizes: string }) => sizes === `${size}x${size}`);
    expect(icon).toBeDefined();
    const image = await request.get(icon.src);
    expect(image.ok()).toBeTruthy();
    const png = await image.body();
    expect(png.readUInt32BE(16)).toBe(size);
    expect(png.readUInt32BE(20)).toBe(size);
  }

  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.state))
    .toBe("activated");
  const entries = await page.evaluate(async () => {
    const names = await caches.keys();
    return Promise.all(names.map(async (name) => {
      const cache = await caches.open(name);
      return (await cache.keys()).map(({ url }) => new URL(url).pathname);
    }));
  });
  expect(entries.flat()).toEqual(["/offline.html"]);

  await context.setOffline(true);
  await page.goto("/bookings?source=pwa");
  await expect(page.getByRole("heading", { name: "Không thể kết nối" })).toBeVisible();
  const apiPage = await context.newPage();
  await expect(apiPage.goto("/api/v1/me")).rejects.toThrow("ERR_INTERNET_DISCONNECTED");
  await apiPage.close();

  await context.setOffline(false);
  const [recovered] = await Promise.all([
    page.waitForResponse((res) =>
      res.request().isNavigationRequest() && res.url().endsWith("/bookings?source=pwa")),
    page.getByRole("link", { name: "Thử lại" }).click(),
  ]);
  expect(recovered.ok()).toBeTruthy();
  await expect(page.getByRole("heading", { name: "Không thể kết nối" })).toHaveCount(0);
});
