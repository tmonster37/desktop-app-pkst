"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Activity,
  BarChart3,
  CarFront,
  Cpu,
  CreditCard,
  History as HistoryIcon,
  IdCard,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  Receipt,
  ScanLine,
  ShieldCheck,
  UserCog,
  Users as UsersIcon,
  X,
} from "lucide-react";
import { api, mutate, Row } from "@/lib/api";
import { useOperationsRealtime } from "@/lib/useOperationsRealtime";
import { useSidebarCollapsed, useTheme, type ThemeMode } from "@/lib/theme";
import { Bookings } from "./screens/Bookings";
import { ErrorBox, Field, Form, Heading, ThemeSwitcher } from "./ui/Primitives";
import {
  Dashboard,
  Devices,
  ParkingMonitor,
  Reports,
} from "./screens/OperationsScreens";
import {
  Audit,
  CardDetail,
  Cards,
  Events,
  History,
  Payment,
  Payments,
  Profile,
  Users,
} from "./screens/ManagementScreens";

const val = (d: FormData, k: string) => String(d.get(k) || "");

type NavItem = {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  match?: (path: string) => boolean;
};

export default function ParkingApp() {
  const path = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const { collapsed, setCollapsed } = useSidebarCollapsed();

  const [user, setUser] = useState<Row | null>(null);
  useOperationsRealtime(user?.id ? String(user.id) : null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const publicPage = path === "/login" || path === "/register";

  useEffect(() => {
    setDrawerOpen(false);
  }, [path]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  useEffect(() => {
    let alive = true;
    api("/me")
      .then((u) => {
        if (alive) {
          setUser(u);
          if (path === "/" || publicPage) router.replace("/dashboard");
        }
      })
      .catch((e) => {
        if (alive) {
          if (e.status === 401) {
            setUser(null);
            if (!publicPage) router.replace("/login");
          } else setError(e);
        }
      })
      .finally(() => {
        if (alive) setChecking(false);
      });
    return () => {
      alive = false;
    };
  }, [path, router, publicPage]);

  if (publicPage && !user) {
    return (
      <AuthPage
        register={path === "/register"}
        theme={theme}
        setTheme={setTheme}
        onLogin={(u) => {
          setUser(u);
          router.replace("/dashboard");
        }}
      />
    );
  }

  if (checking || !user) {
    return (
      <main className="boot">
        <div className="brand-mark">P</div>
        <p>{error ? "Không kết nối được hệ thống" : "Đang kết nối bãi đỗ…"}</p>
        <ErrorBox error={error} retry={() => location.reload()} />
      </main>
    );
  }

  const admin = user.role === "ADMIN";

  const overviewNav: NavItem[] = [
    { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
    { href: "/bookings", label: "Đặt chỗ đỗ xe", icon: CarFront },
    { href: "/parking", label: "Giám sát bãi đỗ", icon: CarFront },
    { href: "/parking-history", label: "Lịch sử đỗ xe", icon: HistoryIcon },
  ];

  const personalNav: NavItem[] = [
    {
      href: "/cards",
      label: "Thẻ & gia hạn",
      icon: CreditCard,
      match: (p) => p === "/cards" || p.startsWith("/cards/"),
    },
  ];

  const adminNav: NavItem[] = [
    { href: "/admin/bookings", label: "Quản lý đặt chỗ", icon: CarFront },
    { href: "/admin/users", label: "Người dùng", icon: UsersIcon },
    { href: "/admin/cards", label: "Quản lý thẻ", icon: IdCard },
    { href: "/admin/payments", label: "Thanh toán", icon: Receipt },
    { href: "/admin/devices", label: "Thiết bị", icon: Cpu },
  ];

  const analyticsNav: NavItem[] = [
    { href: "/reports", label: "Báo cáo", icon: BarChart3 },
    ...(admin
      ? [
          { href: "/admin/access-events", label: "Nhật ký quét", icon: ScanLine },
          { href: "/admin/audit", label: "Nhật ký quản trị", icon: ShieldCheck },
        ]
      : []),
  ];

  const systemNav: NavItem[] = [
    {
      href: "/profile",
      label: "Hồ sơ & Cài đặt",
      icon: UserCog,
      match: (p) => p === "/profile" || p === "/settings",
    },
  ];

  const allNav = [
    ...overviewNav,
    ...personalNav,
    ...(admin ? adminNav : []),
    ...analyticsNav,
    ...systemNav,
  ];

  let content: React.ReactNode;
  if (path.startsWith("/admin") && !admin) {
    content = (
      <Heading
        title="Không có quyền truy cập"
        description="Trang này dành cho quản trị viên."
      />
    );
  } else if (path === "/dashboard" || path === "/") {
    content = <Dashboard user={user} />;
  } else if (path === "/bookings" || path === "/admin/bookings") {
    content = <Bookings key={path} admin={path === "/admin/bookings"} />;
  } else if (path === "/parking") {
    content = <ParkingMonitor admin={admin} />;
  } else if (path === "/profile" || path === "/settings") {
    content = (
      <Profile
        user={user}
        updated={setUser}
        theme={theme}
        setTheme={setTheme}
        collapsed={collapsed}
        setCollapsed={setCollapsed}
      />
    );
  } else if (/^\/cards\/[^/]+$/.test(path)) {
    content = <CardDetail id={path.split("/")[2]} />;
  } else if (/^\/payments\/[^/]+$/.test(path)) {
    content = <Payment id={path.split("/")[2]} admin={admin} />;
  } else if (path === "/cards" || path === "/admin/cards") {
    content = <Cards admin={path.startsWith("/admin")} />;
  } else if (path === "/admin/users") {
    content = <Users />;
  } else if (path === "/admin/devices") {
    content = <Devices />;
  } else if (path === "/parking-history") {
    content = <History admin={admin} />;
  } else if (path === "/admin/payments") {
    content = <Payments />;
  } else if (path === "/reports") {
    content = <Reports admin={admin} />;
  } else if (path === "/admin/access-events") {
    content = <Events />;
  } else if (path === "/admin/audit") {
    content = <Audit />;
  } else {
    content = (
      <Heading
        title="Không tìm thấy trang"
        description="Chọn một mục trong menu để tiếp tục."
      />
    );
  }

  const currentLabel =
    allNav.find((n) => (n.match ? n.match(path) : n.href === path))?.label ||
    "Chi tiết";

  const handleLogout = async () => {
    try {
      await api("/auth/logout", { method: "POST" });
      setUser(null);
      router.replace("/login");
    } catch (e) {
      setError(e as Error);
    }
  };

  const renderNavGroup = (title: string, items: NavItem[]) => (
    <>
      <div className="nav-label">{title}</div>
      <nav aria-label={title}>
        {items.map(({ href, label, icon: IconComp, match }) => {
          const active = match ? match(path) : path === href;
          return (
            <Link
              key={href}
              href={href}
              className={active ? "active" : ""}
              title={collapsed ? label : undefined}
              aria-current={active ? "page" : undefined}
            >
              <IconComp size={18} strokeWidth={1.8} aria-hidden="true" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </>
  );

  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      {drawerOpen && (
        <div
          className="drawer-backdrop"
          aria-hidden="true"
          onClick={() => setDrawerOpen(false)}
        />
      )}
      <aside
        id="web-sidebar"
        className={`sidebar ${drawerOpen ? "drawer-open" : ""}`}
      >
        <div className="sidebar-head">
          <Link href="/dashboard" className="brand">
            <div className="brand-mark">P</div>
            <div className="brand-text">
              MAIN<span>SMART PARKING</span>
            </div>
          </Link>
          <button
            type="button"
            className="drawer-close-btn"
            aria-label="Đóng menu"
            onClick={() => setDrawerOpen(false)}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        {renderNavGroup("Tổng quan", overviewNav)}
        {renderNavGroup("Cá nhân", personalNav)}
        {admin && renderNavGroup("Quản trị bãi đỗ", adminNav)}
        {renderNavGroup("Phân tích & Nhật ký", analyticsNav)}
        {renderNavGroup("Hệ thống", systemNav)}

        <div className="sidebar-bottom">
          <div className="lot-chip" title="Bãi MAIN">
            <span className="dot" />
            <span className="lot-chip-text">Bãi MAIN</span>
            <span className="lot-chip-text">IoT Live</span>
          </div>
          <div className="user-chip">
            <div className="avatar">
              {String(user.fullName).charAt(0).toUpperCase()}
            </div>
            <div className="user-meta">
              <strong>{user.fullName}</strong>
              <small>{admin ? "Quản trị viên" : "Thành viên"}</small>
            </div>
            <button
              type="button"
              className="icon-button"
              aria-label="Đăng xuất"
              title="Đăng xuất"
              onClick={handleLogout}
            >
              <LogOut size={17} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-button surface mobile-menu-btn"
              aria-label="Mở menu điều hướng"
              aria-expanded={drawerOpen}
              aria-controls="web-sidebar"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu size={18} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="icon-button surface desktop-collapse-btn"
              aria-label={collapsed ? "Mở rộng thanh bên" : "Thu gọn thanh bên"}
              aria-expanded={!collapsed}
              onClick={() => setCollapsed(!collapsed)}
            >
              <PanelLeft size={18} aria-hidden="true" />
            </button>
            <span className="breadcrumb">
              <span>Bãi đỗ MAIN</span>
              <span className="separator">/</span>
              <strong>{currentLabel}</strong>
            </span>
          </div>
          <div className="topbar-right">
            <span className="topbar-live-pill">
              <Activity size={13} aria-hidden="true" />
              Giám sát 3s
            </span>
            <ThemeSwitcher value={theme} onChange={setTheme} compact />
            <Link
              href="/profile"
              className="topbar-logout"
              aria-label="Hồ sơ & Cài đặt"
              title="Hồ sơ & Cài đặt"
            >
              <UserCog size={14} aria-hidden="true" />
              <span>{String(user.fullName)}</span>
            </Link>
          </div>
        </header>

        <main className="workspace">
          <ErrorBox error={error} />
          {content}
          <footer>
            <span>MAIN SMART PARKING · Nền tảng quản trị bãi xe</span>
            <span>Thời gian hiển thị theo múi giờ Việt Nam (UTC+7)</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

function AuthPage({
  register,
  theme,
  setTheme,
  onLogin,
}: {
  register: boolean;
  theme: ThemeMode;
  setTheme: (m: ThemeMode) => void;
  onLogin: (u: Row) => void;
}) {
  const router = useRouter();
  const [registered, setRegistered] = useState(false);

  useEffect(() => {
    setRegistered(new URLSearchParams(location.search).has("registered"));
  }, []);

  return (
    <div className="auth-layout">
      <section className="auth-art">
        <Link href="/login" className="brand">
          <div className="brand-mark">P</div>
          <div>
            MAIN<span>SMART PARKING</span>
          </div>
        </Link>
        <div className="auth-copy">
          <div className="eyebrow">SMART CITY PARKING PLATFORM</div>
          <h1>Điều hành bãi đỗ xe thông minh theo thời gian thực.</h1>
          <p>
            Kết nối đồng bộ cảm biến siêu âm HC-SR04, đầu đọc RFID RC522 qua
            ESP32 với Spring Boot API và Desktop Client.
          </p>
          <div className="auth-highlights">
            <div className="auth-highlight">
              <CarFront size={18} aria-hidden="true" />
              <span>Giám sát chỗ đỗ trực tiếp, phân biệt rõ trạng thái cảm biến</span>
            </div>
            <div className="auth-highlight">
              <CreditCard size={18} aria-hidden="true" />
              <span>Quản lý thẻ RFID, lịch sử vào/ra và gia hạn QR trực tuyến</span>
            </div>
            <div className="auth-highlight">
              <ShieldCheck size={18} aria-hidden="true" />
              <span>Xác thực session cookie, CSRF và nhật ký kiểm toán đầy đủ</span>
            </div>
          </div>
        </div>
        <small style={{ color: "var(--sidebar-muted)" }}>
          MAIN SMART PARKING · WEB &amp; DESKTOP PORTAL
        </small>
      </section>

      <section className="auth-form">
        <div className="auth-top-theme">
          <ThemeSwitcher value={theme} onChange={setTheme} />
        </div>
        <div className="auth-box">
          <div className="eyebrow">CHÀO MỪNG ĐẾN MAIN</div>
          <h1>{register ? "Tạo tài khoản" : "Chào bạn trở lại"}</h1>
          <p>
            {register
              ? "Bắt đầu quản lý thẻ và hành trình của bạn."
              : "Đăng nhập để xem bãi đỗ và quản lý thẻ của bạn."}
          </p>
          {registered && !register && (
            <div className="notice success">
              Đăng ký thành công. Hãy đăng nhập để tiếp tục.
            </div>
          )}
          <Form
            label={register ? "Tạo tài khoản" : "Đăng nhập"}
            onSubmit={async (d) => {
              if (register) {
                if (val(d, "password") !== val(d, "confirm")) {
                  throw new Error("Mật khẩu xác nhận chưa khớp");
                }
                const phone = val(d, "phone").trim();
                if (!phone) {
                  throw new Error("Vui lòng nhập số điện thoại");
                }
                await mutate("/auth/register", {
                  username: val(d, "username"),
                  password: val(d, "password"),
                  fullName: val(d, "fullName"),
                  phone,
                });
                router.push("/login?registered=1");
              } else {
                onLogin(
                  await mutate("/auth/login", {
                    username: val(d, "username"),
                    password: val(d, "password"),
                  }),
                );
              }
            }}
          >
            <Field
              label="Tên đăng nhập"
              name="username"
              required
              minLength={3}
              maxLength={50}
              autoComplete="username"
              placeholder="Tên đăng nhập của bạn"
            />
            {register && (
              <Field
                label="Họ và tên"
                name="fullName"
                required
                maxLength={100}
                autoComplete="name"
              />
            )}
            <Field
              label="Mật khẩu"
              name="password"
              type="password"
              required
              minLength={register ? 10 : undefined}
              autoComplete={register ? "new-password" : "current-password"}
              placeholder="Nhập mật khẩu"
            />
            {register && (
              <>
                <Field
                  label="Xác nhận mật khẩu"
                  name="confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                />
                <Field
                  label="Số điện thoại"
                  name="phone"
                  required
                  minLength={7}
                  maxLength={20}
                  autoComplete="tel"
                  placeholder="VD: 0912345678"
                />
              </>
            )}
          </Form>
          <p className="auth-switch">
            {register ? "Đã có tài khoản?" : "Bạn chưa có tài khoản?"}{" "}
            <Link href={register ? "/login" : "/register"}>
              {register ? "Đăng nhập" : "Đăng ký ngay"} →
            </Link>
          </p>
          {register && (
            <p className="fine-print" style={{ textAlign: "center", marginTop: 12 }}>
              Sau khi đăng ký, liên hệ quản trị viên để được cấp thẻ RFID.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
