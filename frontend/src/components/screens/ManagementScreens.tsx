"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { ArrowRight, CarFront, Check, CreditCard, Lock, Palette, Plus, Search, Trash2, User as UserIcon } from "lucide-react";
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

const LICENSE_PLATE_REGEX = /^[0-9]{2}[A-Z]-[0-9]{3}\.[0-9]{2}$/;
const isValidPlate = (value: string) => LICENSE_PLATE_REGEX.test(value.trim().toUpperCase());

function parsePlateInput(raw: string): string[] {
  return Array.from(
    new Set(
      raw
        .split(/[\n,;]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean),
    ),
  );
}

function MyLicensePlatesPanel({ version = 0 }: { version?: number }) {
  const [search, setSearch] = useState("");
  const [newPlate, setNewPlate] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [localVersion, setLocalVersion] = useState(0);
  const query = search.trim()
    ? `/me/license-plates?search=${encodeURIComponent(search.trim())}`
    : "/me/license-plates";
  const plates = useResource<Row>(query + (query.includes("?") ? "&" : "?") + `_v=${version}_${localVersion}`);
  const items: Row[] = plates.data?.items || [];
  const hasActiveCard = Boolean(plates.data?.hasActiveCard);
  const totalCount =
    typeof plates.data?.totalCount === "number"
      ? plates.data.totalCount
      : search.trim()
        ? items.length + 1
        : items.length;
  const cannotDeleteLastPlate = hasActiveCard && totalCount <= 1;

  async function addPlate(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newPlate.trim().toUpperCase();
    if (!trimmed || busy) return;
    if (!isValidPlate(trimmed)) {
      setError(new Error("Biển số xe phải đúng định dạng ví dụ: 30A-256.34"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await mutate("/me/license-plates", { plateNumber: trimmed }, "POST");
      setNewPlate("");
      setLocalVersion((v) => v + 1);
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  async function removePlate(id: string) {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      await api(`/me/license-plates/${id}`, { method: "DELETE" });
      setLocalVersion((v) => v + 1);
    } catch (err) {
      setError(err as Error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel padded" style={{ marginTop: 20 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", marginBottom: 12 }}>
        <div>
          <h2 style={{ margin: 0, display: "inline-flex", alignItems: "center", gap: 8 }}>
            <CarFront size={18} aria-hidden="true" />
            Biển số xe của tôi
          </h2>
          <p className="muted" style={{ margin: "4px 0 0" }}>
            Tìm kiếm và quản lý các biển số xe đã gắn với tài khoản của bạn.
          </p>
        </div>
      </div>
      <ErrorBox error={plates.error || error} retry={plates.refresh} />
      <div className="filter-bar" style={{ marginBottom: 12 }}>
        <Field
          label="Tìm kiếm biển số xe"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="VD: 30A-256.34…"
          maxLength={50}
        />
        <form onSubmit={addPlate} style={{ display: "flex", gap: 8, alignItems: "flex-end", flexWrap: "wrap" }}>
          <Field
            label="Thêm biển số xe"
            value={newPlate}
            onChange={(e) => setNewPlate(e.target.value)}
            placeholder="VD: 30A-256.34"
            maxLength={20}
          />
          <button type="submit" className="button secondary" disabled={busy || !newPlate.trim()}>
            <Plus size={15} aria-hidden="true" />
            Thêm
          </button>
        </form>
      </div>
      {plates.loading && !plates.data ? (
        <SkeletonRows rows={2} />
      ) : items.length === 0 ? (
        <Empty>
          {search.trim()
            ? `Không tìm thấy biển số xe khớp "${search.trim()}".`
            : "Bạn chưa đăng ký biển số xe nào."}
        </Empty>
      ) : (
        <div style={{ display: "grid", gap: 10 }}>
          {hasActiveCard && (
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              Thẻ của bạn vẫn còn thời hạn nên danh sách biển số xe phải có ít nhất 1 biển số.
            </p>
          )}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {items.map((item: Row) => (
              <span
                key={item.id}
                className="badge active mono"
                style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "6px 10px" }}
              >
                <span>{item.plateNumber}</span>
                <button
                  type="button"
                  aria-label={`Xóa biển số ${item.plateNumber}`}
                  title={
                    cannotDeleteLastPlate
                      ? "Thẻ vẫn còn thời hạn nên không thể xóa hết biển số xe"
                      : `Xóa biển số ${item.plateNumber}`
                  }
                  onClick={() => void removePlate(item.id)}
                  disabled={busy || cannotDeleteLastPlate}
                  style={{
                    background: "none",
                    border: "none",
                    color: "inherit",
                    cursor: cannotDeleteLastPlate ? "not-allowed" : "pointer",
                    opacity: cannotDeleteLastPlate ? 0.4 : 1,
                    padding: 0,
                    display: "inline-flex",
                  }}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

function CardRequestModal({
  onClose,
  onPaid,
  initialRequest,
}: {
  onClose: () => void;
  onPaid: () => void;
  initialRequest?: Row | null;
}) {
  const packages = useResource<Row[]>("/renewal-packages");
  const myPlates = useResource<Row>("/me/license-plates");
  const existingPlates: string[] = (myPlates.data?.items || []).map((p: Row) => String(p.plateNumber));
  const hasExistingPlates = existingPlates.length > 0;
  const [plateInputs, setPlateInputs] = useState<string[]>([""]);
  const [packageId, setPackageId] = useState("");
  const [request, setRequest] = useState<Row | null>(initialRequest || null);
  const [qr, setQr] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const idemKeyRef = useRef<string>(newIdempotencyKey());

  useEffect(() => {
    if (!packageId && packages.data?.length) {
      setPackageId(packages.data[0].id);
    }
  }, [packages.data, packageId]);

  useEffect(() => {
    setQr("");
    let live = true;
    if (request?.qrPayload && request.status === "PENDING") {
      QRCode.toDataURL(request.qrPayload, { width: 220, margin: 2 }).then((url) => {
        if (live) setQr(url);
      });
    }
    return () => {
      live = false;
    };
  }, [request]);

  const validPlates = Array.from(
    new Set(plateInputs.map((p) => p.trim().toUpperCase()).filter(Boolean)),
  );
  const effectivePlates = hasExistingPlates
    ? Array.from(new Set([...existingPlates, ...validPlates]))
    : validPlates;

  async function handleCreateRequest(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!hasExistingPlates && validPlates.length < 1) {
      setError("Vui lòng nhập ít nhất 1 biển số xe để tiếp tục.");
      return;
    }
    if (validPlates.some((p) => !isValidPlate(p))) {
      setError("Biển số xe phải đúng định dạng ví dụ: 30A-256.34");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const created = await mutate(
        "/card-requests",
        {
          licensePlates: effectivePlates,
          packageId: packageId || packages.data?.[0]?.id || null,
        },
        "POST",
        { "Idempotency-Key": idemKeyRef.current },
      );
      setRequest(created);
    } catch (err) {
      setError((err as Error).message || "Không tạo được yêu cầu cấp thẻ.");
    } finally {
      setBusy(false);
    }
  }

  async function handlePay(scenario: "SUCCESS" | "FAILURE") {
    if (!request || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await mutate(
        `/card-requests/${request.id}/pay`,
        { scenario },
        "POST",
      );
      setRequest(updated);
      if (updated.status === "PAID" || updated.status === "FULFILLED") {
        onPaid();
      } else {
        setError("Thanh toán thất bại. Vui lòng thử lại.");
      }
    } catch (err) {
      setError((err as Error).message || "Không thể xác nhận thanh toán.");
    } finally {
      setBusy(false);
    }
  }

  async function handleReconcile() {
    if (!request || busy) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await mutate(`/card-requests/${request.id}/reconcile`, {}, "POST");
      setRequest(updated);
      if (updated.status === "PAID" || updated.status === "FULFILLED") {
        onPaid();
      }
    } catch (err) {
      setError((err as Error).message || "Không kiểm tra được trạng thái thanh toán.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!request || request.status !== "PENDING" || request.paymentMode !== "payos") return;
    const timer = setInterval(() => {
      mutate(`/card-requests/${request.id}/reconcile`, {}, "POST")
        .then((updated) => {
          if (updated.status !== request.status) {
            setRequest(updated);
            if (updated.status === "PAID" || updated.status === "FULFILLED") onPaid();
          }
        })
        .catch(() => undefined);
    }, 3000);
    return () => clearInterval(timer);
  }, [request, onPaid]);

  return (
    <Modal title="Yêu cầu cấp thẻ RFID" close={onClose}>
      {error && (
        <div className="notice error" role="alert" style={{ marginBottom: 12 }}>
          {error}
        </div>
      )}

      {request?.status === "PAID" || request?.status === "FULFILLED" ? (
        <div className="paid-state" style={{ padding: "12px 0" }}>
          <span>
            <Check size={28} aria-hidden="true" />
          </span>
          <h2>
            {request.status === "FULFILLED"
              ? "Thẻ RFID đã được kích hoạt!"
              : "Yêu cầu cấp thẻ thành công!"}
          </h2>
          <p style={{ fontSize: 16, fontWeight: 600 }}>Cảm ơn quý khách!</p>
          <p className="muted">
            {request.status === "FULFILLED"
              ? request.assignedCardUid
                ? `Thẻ ${request.assignedCardUid} đã sẵn sàng sử dụng, không cần thanh toán thêm.`
                : "Thẻ đã sẵn sàng sử dụng, không cần thanh toán thêm."
              : `Đã thanh toán gói ${request.packageCode}. Khi quản trị viên gán thẻ, thẻ sẽ tự động kích hoạt ngay mà không cần thanh toán lại.`}
          </p>
          <p className="muted">
            Biển số xe đã đăng ký:{" "}
            <strong className="mono">{(request.licensePlates || []).join(", ")}</strong>
          </p>
          <p className="muted">
            Số tiền đã thanh toán: <strong className="mono">{money(request.amountVnd)}</strong>
          </p>
          <button type="button" className="button primary" onClick={onClose}>
            Hoàn tất
          </button>
        </div>
      ) : request?.status === "PENDING" ? (
        <div style={{ display: "grid", gap: 14 }}>
          <div className={request.paymentMode === "payos" ? "notice info" : "notice warning"}>
            {request.paymentMode === "payos"
              ? "Quét mã QR PayOS hoặc mở trang thanh toán PayOS. Hệ thống tự động cập nhật sau khi thanh toán thành công."
              : "Chờ thanh toán mô phỏng · Sau khi thanh toán thành công, yêu cầu cấp thẻ và các biển số xe sẽ được xác nhận."}
          </div>
          <div>
            <strong>Biển số xe:</strong>{" "}
            <span className="mono">{(request.licensePlates || []).join(", ")}</span>
          </div>
          <div>
            <strong>Số tiền cần thanh toán:</strong>{" "}
            <span className="mono" style={{ fontSize: 20 }}>
              {money(request.amountVnd)}
            </span>{" "}
            ({request.packageCode})
          </div>
          {qr && (
            <div style={{ textAlign: "center" }}>
              <img className="qr-image" src={qr} width={220} height={220} alt="Mã QR thanh toán cấp thẻ" />
            </div>
          )}
          {request.checkoutUrl && /^https:\/\//.test(request.checkoutUrl) && (
            <div style={{ textAlign: "center" }}>
              <a
                className="button primary"
                href={request.checkoutUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                Mở trang thanh toán PayOS ↗
              </a>
            </div>
          )}
          <div className="dev-actions mock-payment-actions" style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            {request.paymentMode === "payos" && (
              <button
                type="button"
                className="button secondary"
                disabled={busy}
                onClick={() => void handleReconcile()}
              >
                {busy ? "Đang kiểm tra…" : "Kiểm tra thanh toán ↻"}
              </button>
            )}
            {request.paymentMode === "mock" && (
              <>
                <button
                  type="button"
                  className="button primary"
                  disabled={busy}
                  onClick={() => void handlePay("SUCCESS")}
                >
                  {busy ? "Đang xử lý…" : "Xác nhận thanh toán thành công"}
                </button>
                <button
                  type="button"
                  className="button secondary"
                  disabled={busy}
                  onClick={() => void handlePay("FAILURE")}
                >
                  Thanh toán thất bại
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleCreateRequest} style={{ display: "grid", gap: 12 }}>
          {hasExistingPlates ? (
            <div className="notice info">
              Bạn đã có biển số xe đã đăng ký:{" "}
              <strong className="mono">{existingPlates.join(", ")}</strong>. Bạn không cần nhập lại
              biển số xe khi yêu cầu cấp thẻ.
            </div>
          ) : (
            <>
              <p className="muted" style={{ margin: 0 }}>
                Nhập ít nhất 1 biển số xe của bạn và chọn gói thanh toán để hoàn tất yêu cầu cấp thẻ RFID.
              </p>
              {plateInputs.map((plate, index) => (
                <div key={index} style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
                  <div style={{ flex: 1 }}>
                    <Field
                      label={index === 0 ? "Biển số xe 1 (bắt buộc)" : `Biển số xe ${index + 1}`}
                      value={plate}
                      required={index === 0}
                      maxLength={20}
                      placeholder="VD: 30A-256.34"
                      onChange={(e) => {
                        const next = [...plateInputs];
                        next[index] = e.target.value;
                        setPlateInputs(next);
                        if (error) setError(null);
                      }}
                    />
                  </div>
                  {plateInputs.length > 1 && (
                    <button
                      type="button"
                      className="button secondary"
                      aria-label={`Xóa dòng biển số ${index + 1}`}
                      onClick={() => setPlateInputs(plateInputs.filter((_, i) => i !== index))}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  )}
                </div>
              ))}
              <div>
                <button
                  type="button"
                  className="button secondary"
                  disabled={plateInputs.length >= 20}
                  onClick={() => setPlateInputs([...plateInputs, ""])}
                >
                  <Plus size={15} aria-hidden="true" />
                  Thêm biển số xe
                </button>
              </div>
            </>
          )}
          {packages.data && packages.data.length > 0 && (
            <label className="field">
              <span>Gói đăng ký & thanh toán</span>
              <select
                value={packageId || packages.data[0].id}
                onChange={(e) => setPackageId(e.target.value)}
              >
                {packages.data.map((pack) => (
                  <option key={pack.id} value={pack.id}>
                    {pack.code} — {pack.name} ({pack.durationDays} ngày · {money(pack.priceVnd)})
                  </option>
                ))}
              </select>
            </label>
          )}
          <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", marginTop: 4 }}>
            <button type="button" className="button secondary" onClick={onClose}>
              Hủy
            </button>
            <button
              type="submit"
              className="button primary"
              disabled={busy || (!hasExistingPlates && validPlates.length < 1)}
            >
              {busy ? "Đang tạo yêu cầu…" : "Tiếp tục thanh toán"}
              <ArrowRight size={15} aria-hidden="true" />
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export function Cards({ admin }: { admin: boolean }) {
  const [create, setCreate] = useState(false);
  const [requestOpen, setRequestOpen] = useState(false);
  const [activeRequest, setActiveRequest] = useState<Row | null>(null);
  const [selected, setSelected] = useState<Row | null>(null);
  const [version, setVersion] = useState(0);
  const cardRequests = useResource<Row>(`/card-requests?_v=${version}`, !admin);

  return (
    <>
      <Heading
        eyebrow={admin ? "QUẢN LÝ THẺ" : "CỔNG NGƯỜI DÙNG"}
        title={admin ? "Quản lý thẻ RFID" : "Thẻ & gia hạn"}
        description={
          admin
            ? "Cấp thẻ vật lý, quản lý chủ thẻ và trạng thái sử dụng."
            : "Theo dõi thời hạn, đăng ký yêu cầu cấp thẻ và tìm kiếm biển số xe của bạn."
        }
        action={
          admin ? (
            <button className="button primary" onClick={() => setCreate(true)}>
              <Plus size={16} aria-hidden="true" />
              Cấp thẻ mới
            </button>
          ) : (
            <button
              className="button primary"
              onClick={() => {
                setActiveRequest(null);
                setRequestOpen(true);
              }}
            >
              <CreditCard size={16} aria-hidden="true" />
              Yêu cầu cấp thẻ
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
      {!admin && (
        <>
          <MyLicensePlatesPanel version={version} />
          {cardRequests.data?.items?.length > 0 && (
            <section className="panel padded" style={{ marginTop: 20 }}>
              <h2 style={{ marginTop: 0 }}>Lịch sử yêu cầu cấp thẻ</h2>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Biển số xe</th>
                      <th>Gói</th>
                      <th>Số tiền</th>
                      <th>Trạng thái</th>
                      <th>Ngày tạo</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {cardRequests.data?.items?.map((req: Row) => (
                      <tr key={req.id}>
                        <td className="mono">{(req.licensePlates || []).join(", ")}</td>
                        <td>{req.packageCode}</td>
                        <td className="mono">{money(req.amountVnd)}</td>
                        <td>
                          <Badge value={req.status} />
                        </td>
                        <td>{date(req.createdAt)}</td>
                        <td>
                          {req.status === "PENDING" && (
                            <button
                              type="button"
                              className="button primary sm"
                              onClick={() => {
                                setActiveRequest(req);
                                setRequestOpen(true);
                              }}
                            >
                              Thanh toán tiếp
                            </button>
                          )}
                          {req.status === "FULFILLED" && req.assignedCardUid && (
                            <span className="mono">UID: {req.assignedCardUid}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
      {requestOpen && (
        <CardRequestModal
          initialRequest={activeRequest}
          onClose={() => {
            setRequestOpen(false);
            setActiveRequest(null);
          }}
          onPaid={() => setVersion((v) => v + 1)}
        />
      )}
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
          <MyLicensePlatesPanel />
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
  const [searchText, setSearchText] = useState("");
  const [plateSearch, setPlateSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const params = new URLSearchParams();
  if (searchText.trim()) params.set("search", searchText.trim());
  if (plateSearch.trim()) params.set("licensePlate", plateSearch.trim());
  if (statusFilter) params.set("status", statusFilter);
  const queryString = params.toString();

  return (
    <>
      <Heading
        eyebrow="QUẢN TRỊ TÀI KHOẢN"
        title="Người dùng"
        description="Quản lý tài khoản thành viên, biển số xe và trạng thái truy cập."
        action={
          <button className="button primary" onClick={() => setCreate(true)}>
            <Plus size={16} aria-hidden="true" />
            Tạo người dùng
          </button>
        }
      />
      <div className="filter-bar">
        <Field
          label="Tìm tên hoặc tài khoản"
          value={searchText}
          onChange={(e) => setSearchText(e.target.value)}
          placeholder="Họ tên hoặc username…"
          maxLength={100}
        />
        <Field
          label="Tìm theo biển số xe"
          value={plateSearch}
          onChange={(e) => setPlateSearch(e.target.value)}
          placeholder="VD: 30A-123.45…"
          maxLength={50}
        />
        <label className="field">
          <span>Trạng thái</span>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">Tất cả</option>
            <option value="ACTIVE">Hoạt động</option>
            <option value="DISABLED">Vô hiệu hóa</option>
          </select>
        </label>
        {(searchText || plateSearch || statusFilter) && (
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              setSearchText("");
              setPlateSearch("");
              setStatusFilter("");
            }}
          >
            <Search size={14} aria-hidden="true" />
            Xóa bộ lọc
          </button>
        )}
      </div>
      <DataTable
        key={`${version}_${queryString}`}
        path={"/admin/users" + (queryString ? "?" + queryString : "")}
        filters={false}
        onExport={(items) =>
          exportRowsToCsv(
            "nguoi-dung.csv",
            ["Họ và tên", "Tên đăng nhập", "Số điện thoại", "Biển số xe", "Trạng thái", "Ngày tạo"],
            items.map((r) => [
              r.fullName,
              r.username,
              r.phone,
              Array.isArray(r.licensePlates) ? r.licensePlates.join(" | ") : "",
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
            key: "licensePlates",
            title: "Biển số xe",
            render: (r) =>
              Array.isArray(r.licensePlates) && r.licensePlates.length > 0 ? (
                <span className="mono">{r.licensePlates.join(", ")}</span>
              ) : (
                "—"
              ),
          },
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
            onSubmit={async (d) => {
              const plates = parsePlateInput(val(d, "licensePlates"));
              if (plates.some((p) => !isValidPlate(p))) {
                throw new Error("Mỗi biển số xe phải đúng định dạng ví dụ: 30A-256.34");
              }
              return create
                ? mutate("/admin/users", {
                    username: val(d, "username"),
                    initialPassword: val(d, "initialPassword"),
                    fullName: val(d, "fullName"),
                    phone: val(d, "phone") || null,
                    licensePlates: plates,
                  })
                : mutate(
                    "/admin/users/" + selected?.id,
                    {
                      fullName: val(d, "fullName"),
                      phone: val(d, "phone") || null,
                      status: val(d, "status"),
                      licensePlates: plates,
                    },
                    "PATCH",
                  );
            }}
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
            <Field
              label="Biển số xe (ngăn cách bằng dấu phẩy)"
              name="licensePlates"
              defaultValue={
                Array.isArray(selected?.licensePlates)
                  ? selected.licensePlates.join(", ")
                  : ""
              }
              placeholder="VD: 30A-256.34, 29B-678.90"
              maxLength={400}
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
