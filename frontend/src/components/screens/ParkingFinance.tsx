"use client";

import { useState } from "react";
import { api, mutate } from "@/lib/api";
import { exportRowsToCsv } from "@/lib/exportCsv";
import { useResource } from "@/lib/useResource";
import { ErrorBox, Field, Form } from "../ui/Primitives";

type Day = {
  date: string; entries: number; exits: number; bookings: number; cashPayments: number;
  cashRevenueVnd: string; averageStaySeconds: number | null;
};

type Fee = { sessionId: string; amountVnd: string; receiptId: string | null };
const vnd = (value: string) => new Intl.NumberFormat("vi-VN").format(BigInt(value)) + " ₫";

export function ParkingFinance() {
  const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const [range, setRange] = useState({ from: today, to: today });
  const [fee, setFee] = useState<Fee | null>(null);
  const [sessionId, setSessionId] = useState("");
  const report = useResource<{ days: Day[]; activeSessionsNow: number }>(
    "/admin/reports/parking?" + new URLSearchParams(range), true, undefined,
    ["booking.", "parking.session.", "payment."], 15000);
  const days = report.data?.days;
  const columns = ["Ngày", "Lượt vào", "Lượt ra", "Lịch đặt mới", "Phiếu thu tiền mặt",
    "Tiền mặt đã ghi nhận (VND)", "Thời lượng trung bình (giây)"];
  const rows = days?.map((d) => [d.date, d.entries, d.exits, d.bookings, d.cashPayments,
    d.cashRevenueVnd, d.averageStaySeconds]) ?? [];
  const endpoint = (id: string) => "/admin/parking/sessions/" + encodeURIComponent(id);

  return (
    <section className="panel padded" aria-label="Phí gửi xe và báo cáo tiền mặt">
      <h2>Phí gửi xe và báo cáo tiền mặt</h2>
      <p>Số liệu theo ngày Việt Nam. Tiền mặt đã ghi nhận chỉ gồm phí gửi xe, tách riêng với gia hạn RFID.</p>
      <Form label="Áp dụng khoảng ngày" onSubmit={async (data) => {
        setRange({ from: String(data.get("from")), to: String(data.get("to")) });
      }}>
        <div className="form-grid">
          <Field label="Báo cáo từ ngày" name="from" type="date" defaultValue={range.from} required />
          <Field label="Báo cáo đến ngày" name="to" type="date" defaultValue={range.to} required />
        </div>
      </Form>
      <ErrorBox error={report.error} retry={report.refresh} />
      {report.data && !report.loading && !report.error && (
        <>
          <p>Phiên đang hoạt động hiện tại: <strong>{report.data.activeSessionsNow}</strong></p>
          <div className="table-scroll">
            <table>
              <thead><tr>{columns.map((column) => <th key={column} scope="col">{column}</th>)}</tr></thead>
              <tbody>{days?.map((d) => <tr key={d.date}>
                <th scope="row">{d.date}</th><td>{d.entries}</td><td>{d.exits}</td><td>{d.bookings}</td>
                <td>{d.cashPayments}</td><td>{vnd(d.cashRevenueVnd)}</td><td>{d.averageStaySeconds ?? "—"}</td>
              </tr>)}</tbody>
            </table>
          </div>
          <div className="pager-actions">
            <button type="button" className="button secondary" onClick={() =>
              exportRowsToCsv("phi-gui-xe-" + range.from + "-" + range.to, columns, rows)}>
              Xuất báo cáo tiền mặt CSV
            </button>
          </div>
        </>
      )}
      <div className="section-divider">
        <h3 style={{ margin: 0 }}>Tra cứu và ghi nhận thu phí</h3>
        <Form label="Tính hoặc tra cứu phí" onSubmit={async (data) => {
          setFee(null);
          const id = String(data.get("sessionId")).trim();
          setSessionId(id);
          const deviceType = String(data.get("vehicleType"));
          setFee(deviceType
            ? await mutate<Fee>(endpoint(id) + "/fee", { vehicleType: deviceType })
            : await api<Fee>(endpoint(id) + "/fee"));
        }}>
          <div className="form-grid">
            <Field label="UUID phiên gửi xe" name="sessionId" required maxLength={36} />
            <label className="field" htmlFor="finance-type">
              <span>Loại xe khi tính phí lần đầu</span>
              <select id="finance-type" name="vehicleType">
                <option value="">Tra cứu phí đã tính</option>
                <option value="CAR">Ô tô</option>
                <option value="MOTORCYCLE">Xe máy</option>
              </select>
            </label>
          </div>
        </Form>
        {fee && (
          <div className={fee.receiptId ? "notice success" : "notice info"} role="status">
            <span>
              Phí đã tính: <strong>{vnd(fee.amountVnd)}</strong>.
              {fee.receiptId ? " Phiếu thu " + fee.receiptId : " Chưa có phiếu thu."}
            </span>
          </div>
        )}
        {fee && !fee.receiptId && fee.amountVnd !== "0" && (
          <Form key={sessionId} label="Ghi nhận tiền mặt đã thu" onSubmit={async (data) => {
            setFee(await mutate<Fee>(endpoint(sessionId) + "/cash", { reason: data.get("reason") }));
            report.refresh();
          }}>
            <Field label="Lý do hoặc đối chiếu thu tiền" name="reason" required maxLength={255} />
          </Form>
        )}
      </div>
    </section>
  );
}
