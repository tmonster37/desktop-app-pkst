"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { ArrowRight, Check, CreditCard, Lock, Palette, Plus, User as UserIcon } from "lucide-react";
import { api, mutate, Row, date, money } from "@/lib/api";
import { exportRowsToCsv } from "@/lib/exportCsv";
import { useResource } from "@/lib/useResource";
import type { ThemeMode } from "@/lib/theme";
import {
  Badge,
  DataTable,
  DateFilters,
  Empty,
  ErrorBox,
  Field,
  Form,
  Heading,
  Modal,
  SkeletonRows,
  ThemeSwitcher,
  labels,
} from "../ui/Primitives";

const val = (d: FormData, k: string) => String(d.get(k) || "");

function safeFormatJson(raw: unknown): string {
  if (typeof raw !== "string" || !raw.trim()) return "Không có dữ liệu.";
  try {
    return JSON.stringify(JSON.parse(raw), null, 2);
  } catch {
    return raw;
  }
}

export function Cards({ admin }: { admin: boolean }) {
  const [create, setCreate] = useState(false);
  const [selected, setSelected] = useState<Row | null>(null);
  const [version, setVersion] = useState(0);

  return (
    <>
      <Heading
        eyebrow={admin ? "QUẢN LÝ THẺ" : "CỔNG NGƯỜI DÙNG"}
        title={admin ? "Quản lý thẻ RFID" : "Thẻ & gia hạn"}
        description={
          admin
            ? "Cấp thẻ vật lý, quản lý chủ thẻ và trạng thái sử dụng."
            : "Theo dõi thời hạn và quản lý các lần gia hạn của bạn."
        }
        action={
          admin && (
            <button className="button primary" onClick={() => setCreate(true)}>
              <Plus size={16} aria-hidden="true" />
              Cấp thẻ mới
            </button>
          )
        }
      />
      <DataTable
        key={version}
        path="/cards"
        empty="Bạn chưa có thẻ. Vui lòng liên hệ quản trị viên để được cấp thẻ."
        onExport={(items) =>
          exportRowsToCsv(
            "danh-sach-the-rfid.csv",
            ["UID", "Chủ thẻ", "Trạng thái", "Hạn sử dụng", "Phiên mở"],
            items.map((r) => [
              r.uid,
              r.ownerName,
              r.effectiveStatus,
              r.expiresAt,
              r.hasOpenSession ? "Có" : "Không",
            ]),
          )
        }
        columns={[
          {
            key: "uid",
            title: "Mã thẻ",
            render: (r) => (
              <Link className="text-link mono" href={"/cards/" + r.id}>
                {r.uid} ↗
              </Link>
            ),
          },
          { key: "ownerName", title: "Chủ thẻ" },
          {
            key: "effectiveStatus",
            title: "Trạng thái",
            render: (r) => <Badge value={r.effectiveStatus} />,
          },
          {
            key: "expiresAt",
            title: "Hạn sử dụng",
            render: (r) => (r.expiresAt ? date(r.expiresAt) : "Chưa kích hoạt"),
          },
          {
            key: "hasOpenSession",
            title: "Trong bãi",
            render: (r) => (r.hasOpenSession ? "Có phiên đang mở" : "—"),
          },
        ]}
        onSelect={admin ? setSelected : undefined}
      />
      {create && (
        <Modal title="Cấp thẻ cho người dùng" close={() => setCreate(false)}>
          <CreateCard
            onDone={() => {
              setCreate(false);
              setVersion((v) => v + 1);
            }}
          />
        </Modal>
      )}
      {selected && (
        <Modal
          title={"Trạng thái thẻ " + selected.uid}
          close={() => setSelected(null)}
        >
          <Form
            onSubmit={(d) =>
              mutate(
                "/admin/cards/" + selected.id + "/status",
                { status: val(d, "status"), reason: val(d, "reason") },
                "PATCH",
              )
            }
            onDone={() => {
              setSelected(null);
              setVersion((v) => v + 1);
            }}
          >
            <label className="field">
              <span>Trạng thái</span>
              <select name="status" defaultValue={selected.status}>
                <option value="ENABLED">Bật thẻ</option>
                <option value="BLOCKED">Khóa thẻ</option>
              </select>
            </label>
            <Field
              label="Lý do thay đổi"
              name="reason"
              required
              minLength={10}
              maxLength={500}
            />
          </Form>
        </Modal>
      )}
    </>
  );
}

function CreateCard({ onDone }: { onDone: () => void }) {
  const [search, setSearch] = useState("");
  const users = useResource<Row>(
    "/admin/users?size=100&search=" + encodeURIComponent(search),
  );
  return (
    <Form
      label="Cấp thẻ"
      onSubmit={(d) =>
        mutate("/admin/cards", {
          uid: val(d, "uid"),
          ownerId: val(d, "ownerId"),
        })
      }
      onDone={onDone}
    >
      <Field
        label="Tìm chủ thẻ"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        maxLength={100}
      />
      <label className="field">
        <span>Người dùng</span>
        <select required name="ownerId">
          <option value="">Chọn người dùng</option>
          {users.data?.items?.map((u: Row) => (
            <option key={u.id} value={u.id}>
              {u.fullName} · {u.username}
            </option>
          ))}
        </select>
      </label>
      <Field
        label="UID đọc từ thẻ vật lý"
        name="uid"
        required
        placeholder="04A10B7C"
      />
      <p className="fine-print">
        Thẻ mới chưa có hạn sử dụng. Chủ thẻ cần thanh toán gói gia hạn.
      </p>
    </Form>
  );
}

function newIdempotencyKey() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function CardDetail({ id }: { id: string }) {
  const c = useResource<Row>("/cards/" + id);
  const p = useResource<Row[]>("/renewal-packages");
  const router = useRouter();
  const keys = useRef<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  return (
    <>
      <Heading
        eyebrow="CHI TIẾT THẺ RFID"
        title="Chi tiết thẻ"
        description="Quyền sử dụng và lịch sử gia hạn được lưu theo từng đơn."
      />
      <ErrorBox error={c.error || p.error || error} retry={c.refresh} />
      {c.loading && !c.data ? (
        <section className="panel">
          <SkeletonRows rows={4} />
        </section>
      ) : (
        c.data && (
          <>
            <div className="detail-card">
              <CreditCard size={36} aria-hidden="true" />
              <div>
                <span>THẺ RFID</span>
                <h2 className="mono">{c.data.uid}</h2>
                <p>
                  {c.data.ownerName} · Hạn: {date(c.data.expiresAt)}
                </p>
              </div>
              <Badge value={c.data.effectiveStatus} />
            </div>

            <h2 className="section-title">Chọn gói gia hạn</h2>
            <div className="package-grid">
              {p.data?.map((pack) => (
                <div className="package" key={pack.id}>
                  <span className="eyebrow">{pack.code}</span>
                  <h2>
                    {pack.durationDays}
                    <small> ngày</small>
                  </h2>
                  <strong className="mono">{money(pack.priceVnd)}</strong>
                  <p>
                    Thời hạn tính theo ngày 24 giờ.
                    <br />
                    Cộng tiếp nếu thẻ còn hạn.
                  </p>
                  <button
                    disabled={busy || c.data?.status === "BLOCKED"}
                    className="button primary"
                    onClick={async () => {
                      setBusy(true);
                      setError(null);
                      try {
                        keys.current[pack.id] ??= newIdempotencyKey();
                        const o = await mutate(
                          "/cards/" + id + "/renewal-orders",
                          { packageId: pack.id },
                          "POST",
                          { "Idempotency-Key": keys.current[pack.id] },
                        );
                        router.push("/payments/" + o.id);
                      } catch (e) {
                        setError(e as Error);
                      } finally {
                        setBusy(false);
                      }
                    }}
                  >
                    {busy ? "Đang xử lý…" : "Chọn gói"}{" "}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
            <p className="fine-print">
              Giá cấu hình demo. Chế độ thanh toán được hiển thị ở bước tiếp
              theo.
            </p>

            <h2 className="section-title">Đơn gia hạn</h2>
            <DataTable
              path={"/renewal-orders?cardId=" + id}
              filters={false}
              columns={[
                {
                  key: "id",
                  title: "Mã đơn",
                  render: (r) => (
                    <Link className="text-link mono" href={"/payments/" + r.id}>
                      {r.id.slice(0, 8)} ↗
                    </Link>
                  ),
                },
                { key: "packageCode", title: "Gói" },
                {
                  key: "status",
                  title: "Trạng thái",
                  render: (r) => <Badge value={r.status} />,
                },
                {
                  key: "createdAt",
                  title: "Ngày tạo",
                  render: (r) => date(r.createdAt),
                },
              ]}
            />

            <h2 className="section-title">Lịch sử gia hạn thành công</h2>
            <DataTable
              path={"/renewal-orders?cardId=" + id + "&applied=true"}
              filters={false}
              columns={[
                { key: "packageCode", title: "Gói" },
                {
                  key: "amountVnd",
                  title: "Số tiền",
                  render: (r) => (
                    <span className="mono">{money(r.amountVnd)}</span>
                  ),
                },
                {
                  key: "oldExpiresAt",
                  title: "Hạn trước",
                  render: (r) =>
                    r.oldExpiresAt ? date(r.oldExpiresAt) : "Chưa kích hoạt",
                },
                {
                  key: "newExpiresAt",
                  title: "Hạn sau",
                  render: (r) => date(r.newExpiresAt),
                },
                {
                  key: "renewalAppliedAt",
                  title: "Áp dụng lúc",
                  render: (r) => date(r.renewalAppliedAt),
                },
              ]}
            />
          </>
        )
      )}
    </>
  );
}

export function Payment({ id, admin }: { id: string; admin: boolean }) {
  const resource = useResource<Row>("/renewal-orders/" + id, true, (o) =>
    ["PENDING", "CREATING"].includes(o.status),
  );
  const o = resource.data;
  const [qr, setQr] = useState("");
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const offset = useRef(0);

  useEffect(() => {
    if (o) {
      offset.current = new Date(o.serverTime).getTime() - Date.now();
      setNow(Date.now() + offset.current);
    }
    setQr("");
    let live = true;
    if (o?.qrPayload) {
      QRCode.toDataURL(o.qrPayload, { width: 280, margin: 2 }).then((q) => {
        if (live) setQr(q);
      });
    }
    return () => {
      live = false;
    };
  }, [o]);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now() + offset.current), 1000);
    return () => clearInterval(timer);
  }, []);

  const remaining = o
    ? Math.max(0, Math.floor((new Date(o.expiresAt).getTime() - now) / 1000))
    : 0;

  async function action(body: Row, simulate = false, ownerSimulation = false) {
    setBusy(true);
    setError(null);
    try {
      await mutate(
        simulate
          ? (ownerSimulation
              ? "/renewal-orders/"
              : "/admin/dev/renewal-orders/") +
              id +
              "/simulate-payment"
          : "/renewal-orders/" + id + "/reconcile",
        body,
      );
      resource.refresh();
    } catch (e) {
      setError(e as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Heading
        eyebrow="GIA HẠN THẺ RFID"
        title="Thanh toán gia hạn"
        description="Thẻ được gia hạn tự động sau khi hệ thống xác minh thanh toán."
      />
      <ErrorBox error={resource.error || error} retry={resource.refresh} />
      {resource.loading && !o ? (
        <section className="panel">
          <SkeletonRows rows={4} />
        </section>
      ) : (
        o && (
          <div className="payment-layout">
            <section className="panel payment-qr">
              {o.paymentMode === "mock" && (
                <div className="notice warning">
                  THANH TOÁN MÔ PHỎNG · Không chuyển tiền thật
                </div>
              )}
              <Badge value={o.status} />
              {o.status === "PAID" && o.renewalAppliedAt ? (
                <div className="paid-state">
                  <span>
                    <Check size={28} aria-hidden="true" />
                  </span>
                  <h2>Đã thanh toán — Đã gia hạn</h2>
                  <p>Hạn mới: {date(o.newExpiresAt)}</p>
                  <Link className="button primary" href={"/cards/" + o.cardId}>
                    Xem thẻ của bạn
                  </Link>
                </div>
              ) : o.status === "PENDING" && remaining > 0 ? (
                <>
                  <h2 className="mono" style={{ marginTop: 16, fontSize: 28 }}>
                    {money(o.amountVnd)}
                  </h2>
                  {qr ? (
                    <img
                      className="qr-image"
                      src={qr}
                      width="280"
                      height="280"
                      alt="Mã QR thanh toán gia hạn"
                    />
                  ) : (
                    <p>Đang chuẩn bị mã QR…</p>
                  )}
                  {o.paymentMode === "mock" && (
                    <>
                      <p className="mock-payment-note">
                        QR mô phỏng, không dùng để chuyển tiền. Chọn kết quả
                        thanh toán bên dưới.
                      </p>
                      <div className="dev-actions mock-payment-actions">
                        <button
                          disabled={busy}
                          className="button primary"
                          onClick={() =>
                            action({ scenario: "SUCCESS" }, true, true)
                          }
                        >
                          Xác nhận thanh toán thành công
                        </button>
                        <button
                          disabled={busy}
                          className="button secondary"
                          onClick={() =>
                            action({ scenario: "FAILURE" }, true, true)
                          }
                        >
                          Xác nhận thanh toán thất bại
                        </button>
                      </div>
                    </>
                  )}
                  <p style={{ marginTop: 14 }}>
                    QR còn hiệu lực{" "}
                    <strong className="mono">
                      {Math.floor(remaining / 60)}:
                      {String(remaining % 60).padStart(2, "0")}
                    </strong>
                  </p>
                  {o.checkoutUrl && /^https:\/\//.test(o.checkoutUrl) && (
                    <a
                      className="button primary"
                      href={o.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Mở trang thanh toán ↗
                    </a>
                  )}
                </>
              ) : (
                <Empty>
                  {o.status === "CREATING"
                    ? "Đang xác định kết quả tạo QR…"
                    : o.status === "REVIEW"
                      ? "Đơn cần tra soát. Hãy liên hệ quản trị viên."
                      : o.status === "FAILED"
                        ? "Thanh toán mô phỏng thất bại. Hãy quay lại thẻ để chọn gói và tạo đơn mới."
                        : "QR không còn được hiển thị. Bạn có thể kiểm tra lại thanh toán."}
                </Empty>
              )}
              {o.status !== "PAID" && (
                <button
                  disabled={busy}
                  className="button secondary"
                  onClick={() => action({ acceptLatePayment: false })}
                >
                  Kiểm tra thanh toán ↻
                </button>
              )}
            </section>

            <section className="panel order-info">
              <h2>Thông tin đơn</h2>
              <dl>
                <dt>Mã đơn</dt>
                <dd className="mono break">{o.id}</dd>
                <dt>Gói gia hạn</dt>
                <dd>
                  {o.packageCode} · {o.durationDays} ngày
                </dd>
                <dt>Số tiền</dt>
                <dd className="mono">{money(o.amountVnd)}</dd>
                <dt>Tạo lúc</dt>
                <dd>{date(o.createdAt)}</dd>
                <dt>Hết hạn QR</dt>
                <dd>{date(o.expiresAt)}</dd>
                <dt>Gia hạn lúc</dt>
                <dd>{date(o.renewalAppliedAt)}</dd>
              </dl>
              <div className="notice info">
                Bạn có thể đóng trang. Việc xác minh thanh toán và gia hạn vẫn
                được hệ thống tiếp tục xử lý.
              </div>
              {admin &&
                o.paymentMode === "mock" &&
                !["PAID", "FAILED"].includes(o.status) && (
                  <div className="dev-actions">
                    <h3>Kịch bản mô phỏng</h3>
                    {[
                      ["SUCCESS", "Thành công"],
                      ["DUPLICATE", "Callback lặp"],
                      ["AMOUNT_MISMATCH", "Sai số tiền"],
                      ["LATE", "Trả tiền muộn"],
                    ].map(([scenario, label]) => (
                      <button
                        disabled={busy}
                        key={scenario}
                        className="button secondary sm"
                        onClick={() => action({ scenario }, true)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}
              {admin && o.status === "REVIEW" && (
                <Form
                  label="Tra soát & nhận khoản trả muộn"
                  onSubmit={(d) =>
                    mutate("/renewal-orders/" + id + "/reconcile", {
                      acceptLatePayment: true,
                      reason: val(d, "reason"),
                    })
                  }
                  onDone={resource.refresh}
                >
                  <Field
                    label="Lý do nhận khoản trả muộn"
                    name="reason"
                    required
                    minLength={10}
                    maxLength={500}
                  />
                </Form>
              )}
            </section>
          </div>
        )
      )}
    </>
  );
}

export function Profile({
  user,
  updated,
  theme,
  setTheme,
  collapsed,
  setCollapsed,
}: {
  user: Row;
  updated: (u: Row) => void;
  theme: ThemeMode;
  setTheme: (m: ThemeMode) => void;
  collapsed: boolean;
  setCollapsed: (v: boolean) => void;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"account" | "security" | "appearance">(
    "account",
  );

  return (
    <>
      <Heading
        eyebrow="TÀI KHOẢN & CÀI ĐẶT"
        title="Hồ sơ & Cài đặt"
        description="Quản lý thông tin tài khoản, bảo mật đăng nhập và tùy chọn hiển thị giao diện."
      />
      <div className="tabs" role="tablist" aria-label="Danh mục cài đặt">
        <button
          type="button"
          role="tab"
          aria-selected={tab === "account"}
          className={tab === "account" ? "active" : ""}
          onClick={() => setTab("account")}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <UserIcon size={15} aria-hidden="true" />
            Thông tin cá nhân
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "security"}
          className={tab === "security" ? "active" : ""}
          onClick={() => setTab("security")}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Lock size={15} aria-hidden="true" />
            Bảo mật & Mật khẩu
          </span>
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === "appearance"}
          className={tab === "appearance" ? "active" : ""}
          onClick={() => setTab("appearance")}
        >
          <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
            <Palette size={15} aria-hidden="true" />
            Giao diện & Hiển thị
          </span>
        </button>
      </div>

      {tab === "account" && (
        <section className="panel padded" role="tabpanel">
          <h2>Thông tin cá nhân</h2>
          <p className="muted">
            Tên đăng nhập: <strong className="mono">{user.username}</strong> ·
            Vai trò: <Badge value={user.role === "ADMIN" ? "ACTIVE" : "OPEN"} />{" "}
            <span className="mono">{String(user.role)}</span>
          </p>
          <Form
            onSubmit={async (d) => {
              updated(
                await mutate(
                  "/me",
                  {
                    fullName: val(d, "fullName"),
                    phone: val(d, "phone") || null,
                  },
                  "PATCH",
                ),
              );
            }}
          >
            <Field
              label="Họ và tên"
              name="fullName"
              defaultValue={user.fullName}
              required
              maxLength={100}
            />
            <Field
              label="Số điện thoại"
              name="phone"
              defaultValue={user.phone || ""}
              maxLength={20}
            />
          </Form>
        </section>
      )}

      {tab === "security" && (
        <section className="panel padded" role="tabpanel">
          <h2>Đổi mật khẩu</h2>
          <p className="muted">
            Bạn sẽ cần đăng nhập lại sau khi đổi mật khẩu.
          </p>
          <Form
            label="Đổi mật khẩu"
            onSubmit={async (d) => {
              await mutate(
                "/me/password",
                {
                  currentPassword: val(d, "currentPassword"),
                  newPassword: val(d, "newPassword"),
                },
                "PUT",
              );
              router.replace("/login");
            }}
          >
            <Field
              label="Mật khẩu hiện tại"
              name="currentPassword"
              type="password"
              required
              autoComplete="current-password"
            />
            <Field
              label="Mật khẩu mới"
              name="newPassword"
              type="password"
              required
              minLength={10}
              autoComplete="new-password"
            />
          </Form>
        </section>
      )}

      {tab === "appearance" && (
        <section className="panel padded" role="tabpanel">
          <h2>Tùy chọn giao diện</h2>
          <div className="settings-row">
            <div>
              <strong>Chế độ màu</strong>
              <p>Chuyển đổi Sáng, Tối hoặc theo hệ điều hành của bạn.</p>
            </div>
            <ThemeSwitcher value={theme} onChange={setTheme} />
          </div>
          <div className="settings-row">
            <div>
              <strong>Thu gọn thanh bên trên máy tính</strong>
              <p>Chỉ hiển thị biểu tượng điều hướng để mở rộng bảng dữ liệu.</p>
            </div>
            <label style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
              <input
                type="checkbox"
                checked={collapsed}
                onChange={(e) => setCollapsed(e.currentTarget.checked)}
              />
              <span>{collapsed ? "Đang thu gọn" : "Đang mở rộng"}</span>
            </label>
          </div>
        </section>
      )}
    </>
  );
}

export function Users() {
  const [selected, setSelected] = useState<Row | null>(null);
  const [create, setCreate] = useState(false);
  const [version, setVersion] = useState(0);

  return (
    <>
      <Heading
        eyebrow="QUẢN TRỊ TÀI KHOẢN"
        title="Người dùng"
        description="Quản lý tài khoản thành viên và trạng thái truy cập."
        action={
          <button className="button primary" onClick={() => setCreate(true)}>
            <Plus size={16} aria-hidden="true" />
            Tạo người dùng
          </button>
        }
      />
      <DataTable
        key={version}
        path="/admin/users"
        onExport={(items) =>
          exportRowsToCsv(
            "nguoi-dung.csv",
            ["Họ và tên", "Tên đăng nhập", "Số điện thoại", "Trạng thái", "Ngày tạo"],
            items.map((r) => [
              r.fullName,
              r.username,
              r.phone,
              r.status,
              r.createdAt,
            ]),
          )
        }
        columns={[
          {
            key: "fullName",
            title: "Họ và tên",
            render: (r) => (
              <span className="user-avatar-cell">
                <span className="user-avatar-badge" aria-hidden="true">
                  {String(r.fullName || "U").charAt(0).toUpperCase()}
                </span>
                <span>{r.fullName}</span>
              </span>
            ),
          },
          {
            key: "username",
            title: "Tên đăng nhập",
            render: (r) => <span className="mono">{r.username}</span>,
          },
          { key: "phone", title: "Số điện thoại" },
          {
            key: "status",
            title: "Trạng thái",
            render: (r) => <Badge value={r.status} />,
          },
          {
            key: "createdAt",
            title: "Ngày tạo",
            render: (r) => date(r.createdAt),
          },
        ]}
        onSelect={setSelected}
      />
      {(create || selected) && (
        <Modal
          title={create ? "Tạo tài khoản USER" : "Chỉnh sửa người dùng"}
          close={() => {
            setCreate(false);
            setSelected(null);
          }}
        >
          <Form
            onSubmit={(d) =>
              create
                ? mutate("/admin/users", {
                    username: val(d, "username"),
                    initialPassword: val(d, "initialPassword"),
                    fullName: val(d, "fullName"),
                    phone: val(d, "phone") || null,
                  })
                : mutate(
                    "/admin/users/" + selected?.id,
                    {
                      fullName: val(d, "fullName"),
                      phone: val(d, "phone") || null,
                      status: val(d, "status"),
                    },
                    "PATCH",
                  )
            }
            onDone={() => {
              setCreate(false);
              setSelected(null);
              setVersion((v) => v + 1);
            }}
          >
            {create && (
              <>
                <Field
                  label="Tên đăng nhập"
                  name="username"
                  required
                  minLength={3}
                  maxLength={50}
                />
                <Field
                  label="Mật khẩu ban đầu"
                  name="initialPassword"
                  type="password"
                  required
                  minLength={10}
                  autoComplete="new-password"
                />
              </>
            )}
            <Field
              label="Họ và tên"
              name="fullName"
              defaultValue={selected?.fullName}
              required
              maxLength={100}
            />
            <Field
              label="Số điện thoại"
              name="phone"
              defaultValue={selected?.phone || ""}
              maxLength={20}
            />
            {!create && (
              <label className="field">
                <span>Trạng thái</span>
                <select name="status" defaultValue={selected?.status}>
                  <option value="ACTIVE">Hoạt động</option>
                  <option value="DISABLED">Vô hiệu hóa</option>
                </select>
              </label>
            )}
          </Form>
        </Modal>
      )}
    </>
  );
}

export function History({ admin }: { admin: boolean }) {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Row | null>(null);
  const [version, setVersion] = useState(0);

  return (
    <>
      <Heading
        eyebrow="PHIÊN ĐỖ XE"
        title="Lịch sử đỗ xe"
        description="Các lượt vào, ra được hệ thống cho phép và các phiên đã hiệu chỉnh."
      />
      <DateFilters onChange={setQ} statuses={["OPEN", "CLOSED", "VOIDED"]} />
      <DataTable
        key={version}
        path={"/parking/sessions?" + q}
        filters={false}
        poll
        onExport={(items) =>
          exportRowsToCsv(
            "lich-su-do-xe.csv",
            ["Thẻ", "Chủ thẻ", "Biển số vào", "Biển số ra", "Vào lúc", "Ra lúc", "Trạng thái"],
            items.map((r) => [
              r.cardUid,
              r.ownerName,
              r.entryPlate ?? "",
              r.exitPlate ?? "",
              r.entryAt,
              r.exitAt,
              r.status,
            ]),
          )
        }
        columns={[
          {
            key: "cardUid",
            title: "Thẻ",
            render: (r) => <span className="mono">{r.cardUid}</span>,
          },
          { key: "ownerName", title: "Chủ thẻ" },
          {
            key: "entryPlate",
            title: "Biển số vào",
            render: (r) => <span className="mono">{r.entryPlate ?? "—"}</span>,
          },
          {
            key: "exitPlate",
            title: "Biển số ra",
            render: (r) => <span className="mono">{r.exitPlate ?? "—"}</span>,
          },
          { key: "entryAt", title: "Vào lúc", render: (r) => date(r.entryAt) },
          { key: "exitAt", title: "Ra lúc", render: (r) => date(r.exitAt) },
          {
            key: "status",
            title: "Trạng thái",
            render: (r) => <Badge value={r.status} />,
          },
        ]}
        onSelect={admin ? setSelected : undefined}
      />
      {selected && (
        <Modal title="Hiệu chỉnh phiên đỗ" close={() => setSelected(null)}>
          <p>
            Biển số vào: <strong className="mono">{selected.entryPlate ?? "Chưa ghi nhận"}</strong>
            {" · "}
            Biển số ra: <strong className="mono">{selected.exitPlate ?? "Chưa ghi nhận"}</strong>
          </p>
          <p>
            Đối chiếu xe thực tế trước khi sửa. Thao tác được ghi nhật ký và
            không mở barrier.
          </p>
          <Form
            onSubmit={(d) =>
              mutate(
                "/admin/parking/sessions/" + selected.id + "/corrections",
                { action: val(d, "action"), reason: val(d, "reason") },
              )
            }
            onDone={() => {
              setSelected(null);
              setVersion((v) => v + 1);
            }}
          >
            <label className="field">
              <span>Thao tác</span>
              <select name="action" required>
                {selected.status === "OPEN" ? (
                  <>
                    <option value="VOID_ENTRY">
                      Hủy lượt vào chưa thực hiện
                    </option>
                    <option value="CLOSE">Đóng phiên thủ công</option>
                  </>
                ) : selected.status === "CLOSED" ? (
                  <option value="REOPEN">Mở lại phiên</option>
                ) : (
                  <option value="">Phiên đã hủy không thể sửa</option>
                )}
              </select>
            </label>
            <Field
              label="Lý do hiệu chỉnh"
              name="reason"
              required
              minLength={10}
              maxLength={500}
            />
          </Form>
        </Modal>
      )}
    </>
  );
}

export function Payments() {
  const [tab, setTab] = useState("orders");
  const [q, setQ] = useState("");

  return (
    <>
      <Heading
        eyebrow="GIAO DỊCH & ĐỐI SOÁT"
        title="Thanh toán & tra soát"
        description="Theo dõi đơn gia hạn và xử lý các khoản thanh toán cần đối chiếu."
      />
      <div className="tabs">
        <button
          className={tab === "orders" ? "active" : ""}
          onClick={() => {
            setTab("orders");
            setQ("");
          }}
        >
          Đơn gia hạn
        </button>
        <button
          className={tab === "receipts" ? "active" : ""}
          onClick={() => {
            setTab("receipts");
            setQ("");
          }}
        >
          Biên nhận thanh toán
        </button>
      </div>
      {tab === "orders" ? (
        <>
          <DateFilters
            onChange={setQ}
            statuses={[
              "CREATING",
              "PENDING",
              "PAID",
              "EXPIRED",
              "REVIEW",
              "FAILED",
            ]}
          />
          <DataTable
            path={"/renewal-orders?" + q}
            filters={false}
            onExport={(items) =>
              exportRowsToCsv(
                "don-gia-han.csv",
                ["Mã đơn", "Gói", "Số tiền", "Chế độ", "Trạng thái", "Ngày tạo"],
                items.map((r) => [
                  r.id,
                  r.packageCode,
                  r.amountVnd,
                  r.paymentMode,
                  r.status,
                  r.createdAt,
                ]),
              )
            }
            columns={[
              {
                key: "id",
                title: "Mã đơn",
                render: (r) => (
                  <Link className="text-link mono" href={"/payments/" + r.id}>
                    {r.id.slice(0, 8)} ↗
                  </Link>
                ),
              },
              { key: "packageCode", title: "Gói" },
              {
                key: "amountVnd",
                title: "Số tiền",
                render: (r) => <span className="mono">{money(r.amountVnd)}</span>,
              },
              { key: "paymentMode", title: "Chế độ" },
              {
                key: "status",
                title: "Trạng thái",
                render: (r) => <Badge value={r.status} />,
              },
              {
                key: "createdAt",
                title: "Ngày tạo",
                render: (r) => date(r.createdAt),
              },
            ]}
          />
        </>
      ) : (
        <>
          <div className="filter-bar">
            <label className="field">
              <span>Kết quả xử lý</span>
              <select
                onChange={(e) =>
                  setQ(
                    e.target.value ? "processingStatus=" + e.target.value : "",
                  )
                }
              >
                <option value="">Tất cả</option>
                {[
                  "APPLIED",
                  "REVIEW",
                  "UNMATCHED",
                  "EXCESS_PAYMENT_REVIEW",
                ].map((s) => (
                  <option key={s} value={s}>
                    {labels[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <DataTable
            path={"/admin/payment-receipts?" + q}
            filters={false}
            onExport={(items) =>
              exportRowsToCsv(
                "bien-nhan-thanh-toan.csv",
                ["Mã giao dịch", "Mã nhà cung cấp", "Số tiền", "Kết quả", "Nhận lúc"],
                items.map((r) => [
                  r.transactionRef,
                  r.providerOrderCode,
                  r.amountVnd,
                  r.processingStatus,
                  r.receivedAt,
                ]),
              )
            }
            columns={[
              { key: "transactionRef", title: "Mã giao dịch" },
              { key: "providerOrderCode", title: "Mã nhà cung cấp" },
              {
                key: "amountVnd",
                title: "Số tiền",
                render: (r) =>
                  r.amountVnd == null ? (
                    "—"
                  ) : (
                    <span className="mono">{money(r.amountVnd)}</span>
                  ),
              },
              {
                key: "processingStatus",
                title: "Kết quả",
                render: (r) => <Badge value={r.processingStatus} />,
              },
              {
                key: "receivedAt",
                title: "Nhận lúc",
                render: (r) => date(r.receivedAt),
              },
            ]}
          />
        </>
      )}
    </>
  );
}

export function Events() {
  const [q, setQ] = useState("");

  return (
    <>
      <Heading
        eyebrow="KIỂM SOÁT RA VÀO"
        title="Nhật ký quét thẻ"
        description="Mọi quyết định cho phép và từ chối tại hai cổng."
      />
      <form
        className="filter-bar"
        onSubmit={(e) => {
          e.preventDefault();
          const d = new FormData(e.currentTarget);
          const params = new URLSearchParams();
          for (const k of ["uid", "gate", "decision"]) {
            if (val(d, k)) params.set(k, val(d, k));
          }
          setQ(params.toString());
        }}
      >
        <Field label="UID" name="uid" />
        <label className="field">
          <span>Cổng</span>
          <select name="gate">
            <option value="">Tất cả</option>
            <option>IN</option>
            <option>OUT</option>
          </select>
        </label>
        <label className="field">
          <span>Quyết định</span>
          <select name="decision">
            <option value="">Tất cả</option>
            <option>ALLOW</option>
            <option>DENY</option>
          </select>
        </label>
        <button className="button secondary">Lọc nhật ký</button>
      </form>
      <DataTable
        path={"/admin/access-events?" + q}
        filters={false}
        poll
        onExport={(items) =>
          exportRowsToCsv(
            "nhat-ky-quet-the.csv",
            ["Thời điểm", "UID", "Biển số AI", "Cổng", "Quyết định", "Lý do"],
            items.map((r) => [
              r.receivedAt,
              r.cardUid,
              r.observedPlate ?? "",
              r.gate,
              r.decision,
              r.reason,
            ]),
          )
        }
        columns={[
          {
            key: "receivedAt",
            title: "Thời điểm",
            render: (r) => date(r.receivedAt),
          },
          {
            key: "cardUid",
            title: "UID",
            render: (r) => <span className="mono">{r.cardUid}</span>,
          },
          {
            key: "observedPlate",
            title: "Biển số AI",
            render: (r) => <span className="mono">{r.observedPlate ?? "—"}</span>,
          },
          { key: "gate", title: "Cổng" },
          {
            key: "decision",
            title: "Quyết định",
            render: (r) => <Badge value={r.decision} />,
          },
          {
            key: "reason",
            title: "Lý do",
            render: (r) => labels[r.reason] || r.reason,
          },
        ]}
      />
    </>
  );
}

export function Audit() {
  const [q, setQ] = useState("");
  const [selected, setSelected] = useState<Row | null>(null);

  return (
    <>
      <Heading
        eyebrow="KIỂM TOÁN HỆ THỐNG"
        title="Nhật ký quản trị"
        description="Dấu vết thay đổi tài khoản, thẻ, phiên đỗ và gia hạn."
      />
      <DateFilters onChange={setQ} />
      <DataTable
        path={"/admin/audit-logs?" + q}
        filters={false}
        onExport={(items) =>
          exportRowsToCsv(
            "nhat-ky-quan-tri.csv",
            ["Thời điểm", "Thao tác", "Nguồn", "Đối tượng", "Lý do"],
            items.map((r) => [
              r.createdAt,
              r.action,
              r.actorType,
              r.entityType,
              r.reason,
            ]),
          )
        }
        columns={[
          {
            key: "createdAt",
            title: "Thời điểm",
            render: (r) => date(r.createdAt),
          },
          { key: "action", title: "Thao tác" },
          { key: "actorType", title: "Nguồn" },
          { key: "entityType", title: "Đối tượng" },
          { key: "reason", title: "Lý do" },
        ]}
        onSelect={setSelected}
      />
      {selected && (
        <Modal title="Chi tiết thay đổi" close={() => setSelected(null)}>
          <h3>Trước thay đổi</h3>
          <pre>{safeFormatJson(selected.beforeJson)}</pre>
          <h3>Sau thay đổi</h3>
          <pre>{safeFormatJson(selected.afterJson)}</pre>
          <p>{selected.reason || "Không có lý do kèm theo."}</p>
        </Modal>
      )}
    </>
  );
}
