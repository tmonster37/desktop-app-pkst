"use client";

import { useRef, useState } from "react";
import { api, date, mutate } from "@/lib/api";
import { useResource } from "@/lib/useResource";
import { ErrorBox, Field, Form, Heading } from "../ui/Primitives";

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
      <Heading title={admin ? "Quản lý đặt chỗ" : "Đặt chỗ đỗ xe"} />
      <ErrorBox error={error} />
      {message && <p role="status">{message}</p>}
      {!admin && (
        <section className="panel">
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
            <p>Bãi MAIN. Nhập theo giờ địa phương của thiết bị.</p>
            <Field label="Bắt đầu" name="startAt" type="datetime-local" required />
            <Field label="Kết thúc" name="endAt" type="datetime-local" required />
          </Form>
          {window && slots.some((slot) => slot.available) && (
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
              <label><span id="booking-slotId-label">Vị trí</span>
                <select name="slotId" aria-labelledby="booking-slotId-label" required>
                  {slots.filter((slot) => slot.available).map((slot) =>
                    <option key={slot.id} value={slot.id}>{slot.code}</option>)}
                </select>
              </label>
              <label><span id="booking-vehicleType-label">Loại xe</span>
                <select name="vehicleType" aria-labelledby="booking-vehicleType-label">
                  <option value="CAR">Ô tô</option>
                  <option value="MOTORCYCLE">Xe máy</option>
                </select>
              </label>
            </Form>
          )}
          {window && !slots.some((slot) => slot.available) && <p>Hết chỗ trong khoảng đã chọn.</p>}
        </section>
      )}
      <section className="panel">
        <h2>{admin ? "Danh sách đặt chỗ" : "Đặt chỗ của tôi"}</h2>
        <ErrorBox error={list.error} retry={list.refresh} />
        {list.loading && <p role="status">Đang tải đặt chỗ…</p>}
        {list.data?.items.length === 0 && <p>Không có đặt chỗ.</p>}
        <ul>
          {list.data?.items.map((booking) => (
            <li key={booking.id}>
              <button type="button" onClick={() => setDetails(booking)}>
                {date(booking.startAt)} · {labels[booking.status]}
              </button>{" "}
              {booking.status === "PENDING" && (
                <button type="button" disabled={pending} onClick={() => void change(booking.id, "confirm")}>
                  Xác nhận
                </button>
              )}{" "}
              {(booking.status === "PENDING" || booking.status === "CONFIRMED") && (
                <button type="button" disabled={pending} onClick={() => void change(booking.id, "cancel")}>
                  Hủy đặt chỗ
                </button>
              )}
            </li>
          ))}
        </ul>
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</button>{" "}
        <button type="button" disabled={(list.data?.items.length ?? 0) < 20}
          onClick={() => setPage(page + 1)}>Trang sau</button>
      </section>
      {details && (
        <section className="panel">
          <h2>Chi tiết đặt chỗ</h2>
          <p>Mã đặt chỗ {details.id}</p>
          <p>{date(details.startAt)} – {date(details.endAt)}</p>
          <p>{labels[details.status]} · Hạn {date(details.expiresAt)}</p>
        </section>
      )}
    </>
  );
}
