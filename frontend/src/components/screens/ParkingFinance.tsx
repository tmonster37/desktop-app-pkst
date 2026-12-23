"use client";

import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Copy, ExternalLink, QrCode, RefreshCw } from "lucide-react";
import { api, date, mutate, type Row } from "@/lib/api";
import { exportRowsToCsv } from "@/lib/exportCsv";
import { useResource } from "@/lib/useResource";
import { ErrorBox, Field, Form } from "../ui/Primitives";

type Day = {
  date: string;
  entries: number;
  exits: number;
  bookings: number;
  cashPayments: number;
  cashRevenueVnd: string;
  averageStaySeconds: number | null;
};

type Fee = {
  sessionId: string;
  amountVnd: string;
  receiptId: string | null;
  paidAt?: string | null;
  paymentMethod?: string | null;
  qrOrderId?: string | null;
  qrStatus?: string | null;
  qrPayload?: string | null;
  checkoutUrl?: string | null;
  qrExpiresAt?: string | null;
};

const vnd = (value: string) =>
  new Intl.NumberFormat("vi-VN").format(BigInt(value)) + " ₫";

export function ParkingFinance() {
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const [range, setRange] = useState({ from: today, to: today });
  const [fee, setFee] = useState<Fee | null>(null);
  const [sessionId, setSessionId] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrBusy, setQrBusy] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [qrNote, setQrNote] = useState<string | null>(null);

  const report = useResource<{ days: Day[]; activeSessionsNow: number }>(
    "/admin/reports/parking?" + new URLSearchParams(range),
    true,
    undefined,
    ["booking.", "parking.session.", "payment."],
    15000,
  );
  const closedSessions = useResource<{ items: Row[] }>(
    "/parking/sessions?status=CLOSED&size=10",
  );
  const days = report.data?.days;
  const columns = [
    "Ngày",
    "Lượt vào",
    "Lượt ra",
    "Lịch đặt mới",
    "Lượt thu phí",
    "Doanh thu phí gửi xe (VND)",
    "Thời lượng trung bình (giây)",
  ];
  const rows =
    days?.map((d) => [
      d.date,
      d.entries,
      d.exits,
      d.bookings,
      d.cashPayments,
      d.cashRevenueVnd,
      d.averageStaySeconds,
    ]) ?? [];
  const endpoint = (id: string) =>
    "/admin/parking/sessions/" + encodeURIComponent(id);

  useEffect(() => {
    let active = true;
    const payload = fee?.qrPayload;
    if (!payload) {
      setQrDataUrl("");
      return;
    }
    QRCode.toDataURL(payload, { width: 220, margin: 2 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [fee?.qrPayload]);

  // Poll every 2 seconds while a PayOS QR order is PENDING so webhook updates show instantly.
  useEffect(() => {
    if (!sessionId || !fee || fee.receiptId || fee.qrStatus !== "PENDING") return;
    let active = true;
    const timer = window.setInterval(async () => {
      try {
        const next = await api<Fee>(endpoint(sessionId) + "/fee");
        if (!active) return;
        setFee(next);
        if (next.receiptId) {
          setQrNote(`Đã thanh toán phí gửi xe qua ${next.paymentMethod || "PAYOS"}!`);
          report.refresh();
        }
      } catch {
        // Ignore transient poll errors; next tick retries.
      }
    }, 2000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [sessionId, fee?.receiptId, fee?.qrStatus]);

  const handleCreateQr = async () => {
    if (!sessionId || qrBusy) return;
    setQrBusy(true);
    setQrError(null);
    setQrNote(null);
    try {
      const updated = await mutate<Fee>(endpoint(sessionId) + "/qr", {});
      setFee(updated);
      if (updated.receiptId) {
        setQrNote("Phiên gửi xe này đã được thanh toán.");
        report.refresh();
      } else {
        setQrNote("Đã tạo mã QR PayOS. Hệ thống tự cập nhật mỗi 2 giây sau khi chuyển khoản.");
      }
    } catch (err) {
      setQrError(
        err instanceof Error ? err.message : "Không tạo được mã QR PayOS.",
      );
    } finally {
      setQrBusy(false);
    }
  };

  const handleReconcileQr = async () => {
    if (!sessionId || qrBusy) return;
    setQrBusy(true);
    setQrError(null);
    setQrNote(null);
    try {
      const updated = await mutate<Fee>(endpoint(sessionId) + "/qr/reconcile", {});
      setFee(updated);
      if (updated.receiptId) {
        setQrNote(`Đã đối soát thành công qua ${updated.paymentMethod || "PAYOS"}!`);
        report.refresh();
      } else {
        setQrNote(`Trạng thái đơn QR hiện tại: ${updated.qrStatus || "CHƯA CÓ ĐƠN"}.`);
      }
    } catch (err) {
      setQrError(
        err instanceof Error ? err.message : "Không đối soát được giao dịch PayOS.",
      );
    } finally {
      setQrBusy(false);
    }
  };

  const copyQr = async () => {
    if (!fee?.qrPayload) return;
    try {
      await navigator.clipboard.writeText(fee.qrPayload);
      setQrNote("Đã sao chép chuỗi QR PayOS.");
    } catch {
      setQrError("Không sao chép được chuỗi QR.");
    }
  };

  return (
    <section className="panel padded" aria-label="Phí gửi xe và thanh toán PayOS">
      <h2>Phí gửi xe (Tiền mặt &amp; PayOS QR)</h2>
      <p>
        Số liệu theo ngày Việt Nam. Doanh thu gồm cả thu tiền mặt và thanh toán QR PayOS cho từng
        lượt gửi xe, tách riêng với gia hạn thẻ tháng RFID.
      </p>
      <Form
        label="Áp dụng khoảng ngày"
        onSubmit={async (data) => {
          setRange({
            from: String(data.get("from")),
            to: String(data.get("to")),
          });
        }}
      >
        <div className="form-grid">
          <Field
            label="Báo cáo từ ngày"
            name="from"
            type="date"
            defaultValue={range.from}
            required
          />
          <Field
            label="Báo cáo đến ngày"
            name="to"
            type="date"
            defaultValue={range.to}
            required
          />
        </div>
      </Form>
      <ErrorBox error={report.error} retry={report.refresh} />
      {report.data && !report.loading && !report.error && (
        <>
          <p>
            Phiên đang hoạt động hiện tại:{" "}
            <strong>{report.data.activeSessionsNow}</strong>
          </p>
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {columns.map((column) => (
                    <th key={column} scope="col">
                      {column}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {days?.map((d) => (
                  <tr key={d.date}>
                    <th scope="row">{d.date}</th>
                    <td>{d.entries}</td>
                    <td>{d.exits}</td>
                    <td>{d.bookings}</td>
                    <td>{d.cashPayments}</td>
                    <td>{vnd(d.cashRevenueVnd)}</td>
                    <td>{d.averageStaySeconds ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="pager-actions">
            <button
              type="button"
              className="button secondary"
              onClick={() =>
                exportRowsToCsv(
                  "phi-gui-xe-" + range.from + "-" + range.to,
                  columns,
                  rows,
                )
              }
            >
              Xuất báo cáo CSV
            </button>
          </div>
        </>
      )}

      <div className="section-divider">
        <h3 style={{ margin: 0 }}>Tra cứu &amp; thu phí từng lượt (QR PayOS / Tiền mặt)</h3>
        {closedSessions.data?.items?.length ? (
          <label className="field" style={{ maxWidth: 480, marginBottom: 8 }}>
            <span>Chọn nhanh phiên đã đóng gần đây</span>
            <select
              value={sessionId}
              onChange={(e) => {
                setSessionId(e.target.value);
                setFee(null);
                setQrError(null);
                setQrNote(null);
              }}
            >
              <option value="">-- Chọn một phiên đã đóng (CLOSED) --</option>
              {closedSessions.data.items.map((item) => (
                <option key={String(item.id)} value={String(item.id)}>
                  {String(item.entryPlate || item.cardUid)} · Ra {date(item.exitAt)} ·{" "}
                  {String(item.id).slice(0, 8)}
                </option>
              ))}
            </select>
          </label>
        ) : null}

        <Form
          label="Tính hoặc tra cứu phí"
          onSubmit={async (data) => {
            setFee(null);
            setQrError(null);
            setQrNote(null);
            const id = String(data.get("sessionId")).trim();
            setSessionId(id);
            const deviceType = String(data.get("vehicleType"));
            setFee(
              deviceType
                ? await mutate<Fee>(endpoint(id) + "/fee", {
                    vehicleType: deviceType,
                  })
                : await api<Fee>(endpoint(id) + "/fee"),
            );
          }}
        >
          <div className="form-grid">
            <Field
              label="UUID phiên gửi xe"
              name="sessionId"
              value={sessionId}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                setSessionId(e.target.value);
                setFee(null);
              }}
              required
              maxLength={36}
            />
            <label className="field" htmlFor="finance-type">
              <span>Loại xe khi tính phí lần đầu</span>
              <select id="finance-type" name="vehicleType" defaultValue="CAR">
                <option value="">Tra cứu phí đã tính</option>
                <option value="CAR">Ô tô (10.000đ/giờ)</option>
                <option value="MOTORCYCLE">Xe máy (5.000đ/giờ)</option>
              </select>
            </label>
          </div>
        </Form>

        {qrError && (
          <div className="notice error" role="alert">
            {qrError}
          </div>
        )}
        {qrNote && (
          <div className="notice success" role="status">
            {qrNote}
          </div>
        )}

        {fee && (
          <div
            className={fee.receiptId ? "notice success" : "notice info"}
            role="status"
          >
            <span>
              Phí đã tính: <strong>{vnd(fee.amountVnd)}</strong>.{" "}
              {fee.receiptId
                ? `Đã thanh toán (${fee.paymentMethod || "CASH"}) · Phiếu ${fee.receiptId}`
                : "Chưa thanh toán."}
            </span>
          </div>
        )}

        {fee && !fee.receiptId && fee.amountVnd !== "0" && (
          <div style={{ display: "grid", gap: 16, marginTop: 12 }}>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              <button
                type="button"
                className="button primary sm"
                disabled={qrBusy}
                onClick={handleCreateQr}
              >
                <QrCode size={15} aria-hidden="true" />
                {qrBusy ? "Đang tạo QR…" : "Tạo mã QR PayOS"}
              </button>
              {fee.qrOrderId && (
                <button
                  type="button"
                  className="button secondary sm"
                  disabled={qrBusy}
                  onClick={handleReconcileQr}
                >
                  <RefreshCw size={15} aria-hidden="true" />
                  Đối soát PayOS
                </button>
              )}
              {fee.checkoutUrl && /^https:\/\//i.test(fee.checkoutUrl) && (
                <a
                  href={fee.checkoutUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="button secondary sm"
                >
                  <ExternalLink size={15} aria-hidden="true" />
                  Mở trang thanh toán PayOS
                </a>
              )}
            </div>

            {qrDataUrl && fee.qrStatus === "PENDING" && (
              <div
                style={{
                  display: "flex",
                  gap: 16,
                  flexWrap: "wrap",
                  alignItems: "center",
                  padding: 12,
                  border: "1px solid var(--line)",
                  borderRadius: 10,
                }}
              >
                <img
                  src={qrDataUrl}
                  alt="Mã QR PayOS phí gửi xe"
                  width={200}
                  height={200}
                  style={{ borderRadius: 8, background: "#fff" }}
                />
                <div style={{ display: "grid", gap: 6, maxWidth: 360 }}>
                  <strong>Quét VietQR để thanh toán {vnd(fee.amountVnd)}</strong>
                  <span className="fine-print" style={{ margin: 0 }}>
                    Trạng thái: <strong>{fee.qrStatus}</strong> · Hết hạn:{" "}
                    {date(fee.qrExpiresAt)}
                  </span>
                  <span className="fine-print" style={{ margin: 0 }}>
                    Tự động kiểm tra mỗi 2 giây sau khi khách chuyển khoản.
                  </span>
                  <button
                    type="button"
                    className="button secondary sm"
                    style={{ width: "fit-content" }}
                    onClick={copyQr}
                  >
                    <Copy size={14} aria-hidden="true" />
                    Sao chép chuỗi QR
                  </button>
                </div>
              </div>
            )}

            <Form
              key={sessionId}
              label="Ghi nhận tiền mặt đã thu"
              onSubmit={async (data) => {
                setFee(
                  await mutate<Fee>(endpoint(sessionId) + "/cash", {
                    reason: data.get("reason"),
                  }),
                );
                report.refresh();
              }}
            >
              <Field
                label="Lý do hoặc đối chiếu thu tiền mặt"
                name="reason"
                required
                maxLength={255}
              />
            </Form>
          </div>
        )}
      </div>
    </section>
  );
}
