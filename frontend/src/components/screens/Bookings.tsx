"use client";

import { useRef, useState } from "react";
import { api, date, mutate } from "@/lib/api";
import { useResource } from "@/lib/useResource";
import { Empty, ErrorBox, Field, Form, Heading, SkeletonRows } from "../ui/Primitives";

type Slot = { id: string; code: string; available: boolean };
type Booking = {
  id: string;
  slotId: string;
  vehicleType: string;
  startAt: string;
  endAt: string;
  expiresAt: string;
  status: "PENDING" | "CONFIRMED" | "CANCELLED" | "EXPIRED" | "CHECKED_IN" | "COMPLETED";
};

const labels = {
  PENDING: "Chờ xác nhận",
  CONFIRMED: "Đã xác nhận",
  CANCELLED: "Đã hủy",
  EXPIRED: "Hết hạn",
  CHECKED_IN: "Đã qua cổng vào",
  COMPLETED: "Đã đóng phiên",
};

export function Bookings({ admin = false }: { admin?: boolean }) {
  const [page, setPage] = useState(0);
  const list = useResource<{ items: Booking[] }>(
    (admin ? "/admin/bookings" : "/bookings/me") + "?page=" + page,
    true, undefined, ["booking."], 15000,
  );
  const [window, setWindow] = useState<{ startAt: string; endAt: string } | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [message, setMessage] = useState("");
  const requestKey = useRef("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [details, setDetails] = useState<Booking | null>(null);

  async function change(id: string, action: "confirm" | "cancel") {
    if (pending) return;
    setPending(true);
    setError(null);
    setMessage("");
    try {
      const booking = await mutate<Booking>("/bookings/" + id + "/" + action, {});
      setDetails(booking);
      setMessage(labels[booking.status]);
      list.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause : new Error("Thao tác chưa hoàn tất"));
      list.refresh();
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <Heading
        title={admin ? "Quản lý đặt chỗ" : "Đặt chỗ đỗ xe"}
        description={
          admin
            ? "Theo dõi trạng thái giữ chỗ, xác nhận và check-in tại cổng."
            : "Kiểm tra chỗ trống theo khung giờ và giữ chỗ trước khi đến bãi."
        }
      />
      <ErrorBox error={error} />
      {message && <div className="notice info" role="status">{message}</div>}
      {!admin && (
        <section className="panel padded">
          <Form label="Kiểm tra chỗ trống" onSubmit={async (data) => {
            setWindow(null);
            setMessage("");
            const startAt = new Date(String(data.get("startAt"))).toISOString();
            const endAt = new Date(String(data.get("endAt"))).toISOString();
            const next = await api<Slot[]>("/parking/availability?" +
              new URLSearchParams({ lot: "MAIN", startAt, endAt }));
            setSlots(next);
            setWindow({ startAt, endAt });
          }}>
            <p style={{ margin: 0, color: "var(--muted)" }}>
              Bãi MAIN. Nhập theo giờ địa phương của thiết bị.
            </p>
            <div className="form-grid">
              <Field label="Bắt đầu" name="startAt" type="datetime-local" required />
              <Field label="Kết thúc" name="endAt" type="datetime-local" required />
            </div>
          </Form>
          {window && slots.some((slot) => slot.available) && (
            <div className="section-divider">
              <Form label="Giữ chỗ" onSubmit={async (data) => {
                requestKey.current ||= crypto.randomUUID();
                const booking = await mutate<Booking>("/bookings", {
                  ...window,
                  slotId: data.get("slotId"),
                  vehicleType: data.get("vehicleType"),
                  requestKey: requestKey.current,
                });
                requestKey.current = "";
                setDetails(booking);
                setWindow(null);
                setMessage("Đã giữ chỗ. Xác nhận trước khi hết hạn.");
                setPage(0);
                list.refresh();
              }}>
                <div className="form-grid">
                  <label className="field">
                    <span id="booking-slotId-label">Vị trí</span>
                    <select name="slotId" aria-labelledby="booking-slotId-label" required>
                      {slots.filter((slot) => slot.available).map((slot) =>
                        <option key={slot.id} value={slot.id}>{slot.code}</option>)}
                    </select>
                  </label>
                  <label className="field">
                    <span id="booking-vehicleType-label">Loại xe</span>
                    <select name="vehicleType" aria-labelledby="booking-vehicleType-label">
                      <option value="CAR">Ô tô</option>
                      <option value="MOTORCYCLE">Xe máy</option>
                    </select>
                  </label>
                </div>
              </Form>
            </div>
          )}
          {window && !slots.some((slot) => slot.available) && (
            <div className="notice warning" role="status">Hết chỗ trong khoảng đã chọn.</div>
          )}
        </section>
      )}
      <section className="panel padded">
        <h2>{admin ? "Danh sách đặt chỗ" : "Đặt chỗ của tôi"}</h2>
        <ErrorBox error={list.error} retry={list.refresh} />
        {list.loading && <SkeletonRows rows={3} />}
        {list.data?.items.length === 0 && <Empty>Không có đặt chỗ.</Empty>}
        {list.data && list.data.items.length > 0 && (
          <ul className="booking-list">
            {list.data.items.map((booking) => (
              <li key={booking.id} className="booking-row">
                <button
                  type="button"
                  className="booking-summary"
                  onClick={() => setDetails(booking)}
                >
                  <span>{date(booking.startAt)}</span>
                  <span className={"badge " + booking.status.toLowerCase()}>
                    {labels[booking.status]}
                  </span>
                </button>
                <div className="booking-actions">
                  {booking.status === "PENDING" && (
                    <button
                      type="button"
                      className="button primary sm"
                      disabled={pending}
                      onClick={() => void change(booking.id, "confirm")}
                    >
                      Xác nhận
                    </button>
                  )}
                  {(booking.status === "PENDING" || booking.status === "CONFIRMED") && (
                    <button
                      type="button"
                      className="button secondary sm"
                      disabled={pending}
                      onClick={() => void change(booking.id, "cancel")}
                    >
                      Hủy đặt chỗ
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="pager-actions">
          <button
            type="button"
            className="button secondary sm"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Trang trước
          </button>
          <button
            type="button"
            className="button secondary sm"
            disabled={(list.data?.items.length ?? 0) < 20}
            onClick={() => setPage(page + 1)}
          >
            Trang sau
          </button>
        </div>
      </section>
      {details && (
        <section className="panel padded">
          <h2>Chi tiết đặt chỗ</h2>
          <div className="detail-grid">
            <div>
              Mã đặt chỗ: <code>{details.id}</code>
            </div>
            <div>
              Khung giờ: {date(details.startAt)} – {date(details.endAt)}
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              <span className={"badge " + details.status.toLowerCase()}>
                {labels[details.status]}
              </span>
              <span style={{ color: "var(--muted)" }}>Hạn: {date(details.expiresAt)}</span>
            </div>
          </div>
        </section>
      )}
    </>
  );
}
