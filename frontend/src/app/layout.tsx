import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MAIN Smart Parking — Hệ thống quản lý bãi đỗ thông minh",
  description:
    "Quản lý chỗ đỗ thời gian thực, thẻ RFID, thiết bị ESP32 và gia hạn trong một nền tảng thống nhất.",
};

const themeInitScript = `
(function() {
  try {
    var stored = localStorage.getItem('main-parking-web-theme') || 'system';
    var resolved = stored === 'system'
      ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
      : stored;
    document.documentElement.setAttribute('data-theme', resolved);
  } catch (e) {}
})();
`;

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
