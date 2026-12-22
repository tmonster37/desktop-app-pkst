"use client";

import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Monitor,
  Moon,
  RefreshCw,
  Search,
  Sun,
  X,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { ApiError, Row } from "@/lib/api";
import { useResource } from "@/lib/useResource";
import type { ThemeMode } from "@/lib/theme";

export const labels: Record<string, string> = {
  ACTIVE: "Đang hoạt động",
  DISABLED: "Đã vô hiệu hóa",
  ENABLED: "Đã bật",
  BLOCKED: "Đã khóa",
  EXPIRED: "Hết hạn",
  NOT_ACTIVATED: "Chưa kích hoạt",
  ONLINE: "Đang kết nối",
  OFFLINE: "Mất kết nối",
  NEVER_SEEN: "Chưa kết nối",
  FREE: "Còn trống",
  OCCUPIED: "Có xe",
  UNKNOWN: "Chưa xác định",
  OPEN: "Đang trong bãi",
  CLOSED: "Đã kết thúc",
  VOIDED: "Đã hủy lượt vào",
  CREATING: "Đang tạo QR",
  PENDING: "Chờ thanh toán",
  PAID: "Đã thanh toán",
  FAILED: "Không thành công",
  REVIEW: "Cần tra soát",
  ALLOW: "Cho phép",
  DENY: "Từ chối",
  APPLIED: "Đã gia hạn",
  UNMATCHED: "Chưa khớp đơn",
  EXCESS_PAYMENT_REVIEW: "Thanh toán dư",
  ENTRY_ALLOWED: "Được phép vào",
  EXIT_ALLOWED: "Được phép ra",
  UNKNOWN_CARD: "Thẻ chưa đăng ký",
  CARD_BLOCKED: "Thẻ bị khóa",
  USER_DISABLED: "Tài khoản bị khóa",
  CARD_EXPIRED: "Thẻ chưa có hạn hợp lệ",
  ALREADY_INSIDE: "Đang có phiên đỗ",
  OCCUPANCY_UNKNOWN: "Chưa xác định sức chứa",
  PARKING_FULL: "Không còn sức chứa",
  NO_ACTIVE_SESSION: "Không có phiên đang mở",
  PLATE_MISMATCH: "Biển số không khớp lượt vào",
  CAMERA_UNAVAILABLE: "Không kết nối được camera hoặc AI",
  CAMERA_BUSY: "Camera đang phục vụ cổng khác",
  PLATE_NO_ENTRY: "Thiếu biển số lúc vào, cần xác minh",
  PLATE_AMBIGUOUS: "Có nhiều biển số trong khung hình",
  PLATE_UNREADABLE: "Không đọc được biển số",
};

export function Badge({ value }: { value: unknown }) {
  const s = String(value ?? "UNKNOWN");
  return <span className={"badge " + s.toLowerCase()}>{labels[s] || s}</span>;
}

export function ErrorBox({
  error,
  retry,
}: {
  error: Error | null;
  retry?: () => void;
}) {
  if (!error) return null;
  return (
    <div className="notice error" role="alert">
      <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
        <AlertCircle size={16} aria-hidden="true" />
        <span>
          {error.message}
          {error instanceof ApiError &&
            error.retryAfter &&
            ` · Thử lại sau ${error.retryAfter} giây.`}
        </span>
      </span>
      {retry && (
        <button type="button" className="text-button" onClick={retry}>
          Thử lại
        </button>
      )}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon">
        <CreditCard size={20} aria-hidden="true" />
      </span>
      <div>{children}</div>
    </div>
  );
}

export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <div className="skeleton-list" aria-busy="true" aria-label="Đang tải dữ liệu">
      {Array.from({ length: rows }).map((_, i) => (
        <div
          key={i}
          className="skeleton-bar"
          style={{ width: i % 2 === 0 ? "100%" : "82%" }}
        />
      ))}
    </div>
  );
}

export function Heading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="page-heading">
      <div>
        <div className="eyebrow">{eyebrow || "MAIN SMART PARKING"}</div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Field({
  label,
  type,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  const [visible, setVisible] = useState(false);
  const isPassword = type === "password";
  return (
    <label className="field">
      <span>{label}</span>
      {isPassword ? (
        <div className="password-wrap">
          <input {...props} type={visible ? "text" : "password"} />
          <button
            type="button"
            className="password-toggle"
            aria-label={visible ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
            onClick={() => setVisible((v) => !v)}
          >
            {visible ? (
              <EyeOff size={16} aria-hidden="true" />
            ) : (
              <Eye size={16} aria-hidden="true" />
            )}
          </button>
        </div>
      ) : (
        <input {...props} type={type} />
      )}
    </label>
  );
}

export function Form({
  children,
  onSubmit,
  label = "Lưu thay đổi",
  onDone,
}: {
  children: React.ReactNode;
  onSubmit: (data: FormData) => Promise<unknown>;
  label?: string;
  onDone?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [success, setSuccess] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => setReady(true), []);

  return (
    <form
      method="post"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(e.currentTarget);
        setBusy(true);
        setError(null);
        setSuccess(false);
        try {
          await onSubmit(data);
          setSuccess(true);
          onDone?.();
        } catch (ex) {
          setError(ex as Error);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="form-fields">{children}</div>
      <ErrorBox error={error} />
      {success && (
        <div className="notice success" role="status">
          Đã lưu thành công.
        </div>
      )}
      <button className="button primary" disabled={busy || !ready}>
        {busy ? "Đang xử lý…" : label}
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    </form>
  );
}

export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [close]);

  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <section
        className="modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="panel-heading">
          <h2>{title}</h2>
          <button
            type="button"
            className="icon-button surface"
            aria-label="Đóng"
            onClick={close}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

export type Column = {
  key: string;
  title: string;
  render?: (r: Row) => React.ReactNode;
};

export function DataTable({
  path,
  columns,
  empty = "Chưa có dữ liệu.",
  filters = true,
  onSelect,
  poll = false,
  onExport,
}: {
  path: string;
  columns: Column[];
  empty?: string;
  filters?: boolean;
  onSelect?: (r: Row) => void;
  poll?: boolean;
  onExport?: (items: Row[]) => void;
}) {
  const [page, setPage] = useState(0);
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");

  useEffect(() => {
    setPage(0);
  }, [path, search]);

  const resource = useResource<Row>(
    `${path}${path.includes("?") ? "&" : "?"}page=${page}&size=10${search ? "&search=" + encodeURIComponent(search) : ""}`,
    poll,
  );

  const items = resource.data?.items ?? [];

  return (
    <section className="panel table-panel">
      {(filters || onExport) && (
        <form
          className="table-toolbar"
          onSubmit={(e) => {
            e.preventDefault();
            setSearch(query);
          }}
        >
          {filters && (
            <>
              <input
                aria-label="Tìm kiếm"
                placeholder="Tìm theo tên, mã…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={100}
              />
              <button className="button secondary sm">
                <Search size={14} aria-hidden="true" />
                Tìm kiếm
              </button>
            </>
          )}
          <div className="toolbar-actions">
            {onExport && (
              <button
                type="button"
                className="button secondary sm"
                disabled={items.length === 0}
                onClick={() => onExport(items)}
              >
                <Download size={14} aria-hidden="true" />
                Xuất CSV
              </button>
            )}
            <button
              type="button"
              className="text-button"
              onClick={resource.refresh}
            >
              <RefreshCw size={14} aria-hidden="true" />
              Làm mới
            </button>
          </div>
        </form>
      )}
      <ErrorBox error={resource.error} retry={resource.refresh} />
      {resource.loading && !resource.data ? (
        <SkeletonRows rows={5} />
      ) : items.length ? (
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c.key}>{c.title}</th>
                ))}
                {onSelect && <th>Thao tác</th>}
              </tr>
            </thead>
            <tbody>
              {items.map((r: Row) => (
                <tr key={r.id}>
                  {columns.map((c) => (
                    <td key={c.key}>
                      {c.render ? c.render(r) : String(r[c.key] ?? "—")}
                    </td>
                  ))}
                  {onSelect && (
                    <td>
                      <button
                        type="button"
                        className="text-button"
                        onClick={() => onSelect(r)}
                      >
                        Chi tiết
                        <ArrowRight size={14} aria-hidden="true" />
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <Empty>{empty}</Empty>
      )}
      <div className="pagination">
        <span className="mono">{resource.data?.totalElements || 0} kết quả</span>
        <div>
          <button
            type="button"
            disabled={page === 0}
            onClick={() => setPage((p) => p - 1)}
            aria-label="Trang trước"
          >
            <ChevronLeft size={16} aria-hidden="true" />
          </button>
          <span className="mono">
            Trang {page + 1} / {Math.max(1, resource.data?.totalPages || 0)}
          </span>
          <button
            type="button"
            disabled={!resource.data || page + 1 >= resource.data.totalPages}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Trang tiếp theo"
          >
            <ChevronRight size={16} aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
}

const val = (d: FormData, k: string) => String(d.get(k) || "");

export function DateFilters({
  onChange,
  statuses = [],
}: {
  onChange: (q: string) => void;
  statuses?: string[];
}) {
  return (
    <form
      className="filter-bar"
      onSubmit={(e) => {
        e.preventDefault();
        const d = new FormData(e.currentTarget);
        const q = new URLSearchParams();
        for (const k of ["from", "to"]) {
          if (val(d, k)) q.set(k, new Date(val(d, k)).toISOString());
        }
        if (val(d, "status")) q.set("status", val(d, "status"));
        onChange(q.toString());
      }}
    >
      <Field label="Từ thời điểm" name="from" type="datetime-local" />
      <Field label="Đến trước thời điểm" name="to" type="datetime-local" />
      {statuses.length > 0 && (
        <label className="field">
          <span>Trạng thái</span>
          <select name="status">
            <option value="">Tất cả</option>
            {statuses.map((s) => (
              <option key={s} value={s}>
                {labels[s] || s}
              </option>
            ))}
          </select>
        </label>
      )}
      <button className="button secondary">Áp dụng</button>
    </form>
  );
}

export function ThemeSwitcher({
  value,
  onChange,
  compact = false,
}: {
  value: ThemeMode;
  onChange: (mode: ThemeMode) => void;
  compact?: boolean;
}) {
  const options: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
    { id: "light", label: "Sáng", icon: Sun },
    { id: "dark", label: "Tối", icon: Moon },
    { id: "system", label: "Hệ thống", icon: Monitor },
  ];
  return (
    <div
      className="theme-segments"
      role="group"
      aria-label="Chế độ giao diện"
    >
      {options.map(({ id, label, icon: IconComp }) => (
        <button
          key={id}
          type="button"
          className={value === id ? "active" : ""}
          aria-pressed={value === id}
          aria-label={label}
          title={label}
          onClick={() => onChange(id)}
        >
          <IconComp size={14} aria-hidden="true" />
          <span className={compact ? "theme-label" : ""}>{label}</span>
        </button>
      ))}
    </div>
  );
}

const percentFormatter = new Intl.NumberFormat("vi-VN", {
  maximumFractionDigits: 1,
});

export function OccupancyDonut({
  freeCount,
  occupiedCount,
  unknownCount,
  hasError = false,
}: {
  freeCount: number;
  occupiedCount: number;
  unknownCount: number;
  hasError?: boolean;
}) {
  const total = freeCount + occupiedCount + unknownCount;
  const known = !hasError && unknownCount === 0 && total > 0;
  const rate = known ? (occupiedCount / total) * 100 : null;
  const chartData =
    !hasError && total > 0
      ? [
          { name: "Còn trống", value: freeCount, color: "var(--success)" },
          { name: "Có xe", value: occupiedCount, color: "var(--danger)" },
          { name: "Chưa xác định", value: unknownCount, color: "var(--secondary)" },
        ].filter((item) => item.value > 0)
      : [{ name: "Chưa có dữ liệu", value: 1, color: "var(--line)" }];

  return (
    <div className="donut-wrap">
      <div className="donut-box" role="img" aria-label="Biểu đồ tỷ lệ sử dụng bãi đỗ">
        <PieChart width={176} height={176}>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={56}
            outerRadius={78}
            paddingAngle={total > 0 && !hasError ? 2 : 0}
            stroke="none"
            isAnimationActive={false}
          >
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          {total > 0 && !hasError && (
            <RechartsTooltip
              formatter={(v) => [`${v} vị trí`, "Số lượng"]}
              contentStyle={{
                background: "var(--surface-elevated)",
                border: "1px solid var(--line)",
                borderRadius: "8px",
                color: "var(--ink)",
                fontSize: "12px",
              }}
              itemStyle={{ color: "var(--ink)" }}
            />
          )}
        </PieChart>
        <div className="donut-center">
          <strong>{rate === null ? "—" : `${percentFormatter.format(rate)}%`}</strong>
          <span>Lấp đầy</span>
        </div>
      </div>
      <ul className="chart-legend">
        <li>
          <span>
            <i className="legend-dot" style={{ background: "var(--success)" }} />
            Còn trống
          </span>
          <strong>{hasError ? "—" : freeCount}</strong>
        </li>
        <li>
          <span>
            <i className="legend-dot" style={{ background: "var(--danger)" }} />
            Có xe
          </span>
          <strong>{hasError ? "—" : occupiedCount}</strong>
        </li>
        <li>
          <span>
            <i className="legend-dot" style={{ background: "var(--secondary)" }} />
            Chưa rõ
          </span>
          <strong>{hasError ? "—" : unknownCount}</strong>
        </li>
      </ul>
    </div>
  );
}

export function ActivityBarChart({
  data,
}: {
  data: Array<{ name: string; value: number }>;
}) {
  return (
    <div style={{ width: "100%", height: 240, minWidth: 0, overflow: "hidden" }}>
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <BarChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" />
          <XAxis dataKey="name" stroke="var(--muted)" fontSize={12} />
          <YAxis allowDecimals={false} stroke="var(--muted)" fontSize={12} />
          <RechartsTooltip
            formatter={(v) => [`${v}`, "Số lượng"]}
            contentStyle={{
              background: "var(--surface-elevated)",
              border: "1px solid var(--line)",
              borderRadius: "8px",
              color: "var(--ink)",
              fontSize: "12px",
            }}
          />
          <Bar
            dataKey="value"
            fill="var(--primary)"
            radius={[6, 6, 0, 0]}
            maxBarSize={56}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
