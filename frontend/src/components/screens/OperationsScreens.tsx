"use client";

import { ParkingFinance } from "./ParkingFinance";

import { useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  CarFront,
  Cpu,
  CreditCard,
  Download,
  History,
  LayoutGrid,
  List,
  ParkingSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Row, date } from "@/lib/api";
import { exportRowsToCsv } from "@/lib/exportCsv";
import { useResource } from "@/lib/useResource";
import {
  ActivityBarChart,
  Badge,
  Empty,
  ErrorBox,
  Heading,
  OccupancyDonut,
  SkeletonRows,
} from "../ui/Primitives";

export function Dashboard({ user }: { user: Row }) {
  const occupancy = useResource<Row>("/parking/occupancy", true, undefined, ["parking.slot."]);
  const device = useResource<Row>("/devices/summary", true);
  const cards = useResource<Row>("/cards?size=4");
  const o = occupancy.data;
  const d = device.data;
  const admin = user.role === "ADMIN";
  const slots: Row[] =
    o?.slots ||
    ["S1", "S2", "S3"].map((slotId) => ({
      slotId,
      state: "UNKNOWN",
      reportedState: "UNKNOWN",
      reportedAt: null,
    }));
  const capacity = o?.capacity ?? slots.length;
  const freeCount = o && !occupancy.error ? Number(o.freeCount ?? 0) : 0;
  const occupiedCount = o && !occupancy.error ? Number(o.occupiedCount ?? 0) : 0;
  const unknownCount =
    o && !occupancy.error ? Number(o.unknownCount ?? 0) : capacity;

  const quickActions = admin
    ? [
        {
          href: "/parking",
          title: "Giám sát bãi đỗ",
          desc: "Sơ đồ cảm biến và chi tiết vị trí",
          icon: CarFront,
        },
        {
          href: "/admin/cards",
          title: "Quản lý thẻ RFID",
          desc: "Cấp mới, khóa hoặc mở thẻ",
          icon: CreditCard,
        },
        {
          href: "/admin/users",
          title: "Quản lý người dùng",
          desc: "Tạo tài khoản và cập nhật trạng thái",
          icon: Users,
        },
        {
          href: "/reports",
          title: "Báo cáo vận hành",
          desc: "Thống kê phiên, lượt quét và xuất CSV",
          icon: BarChart3,
        },
      ]
    : [
        {
          href: "/parking",
          title: "Xem chỗ trống",
          desc: "Kiểm tra trực tiếp trước khi đến bãi",
          icon: CarFront,
        },
        {
          href: "/cards",
          title: "Thẻ & gia hạn",
          desc: "Kiểm tra hạn dùng và thanh toán QR",
          icon: CreditCard,
        },
        {
          href: "/parking-history",
          title: "Lịch sử gửi xe",
          desc: "Tra cứu các lượt vào/ra của bạn",
          icon: History,
        },
        {
          href: "/profile",
          title: "Hồ sơ & bảo mật",
          desc: "Cập nhật thông tin và đổi mật khẩu",
          icon: ShieldCheck,
        },
      ];

  return (
    <>
      <Heading
        eyebrow="KHÔNG GIAN ĐỖ XE CỦA BẠN"
        title={`Xin chào, ${String(user.fullName)}`}
        description="Trung tâm theo dõi tình trạng bãi đỗ, thiết bị và thẻ RFID theo thời gian thực."
        action={
          <span className="live-label">
            <span className="dot" /> Cập nhật mỗi 3 giây
          </span>
        }
      />
      <ErrorBox
        error={occupancy.error || device.error}
        retry={() => {
          occupancy.refresh();
          device.refresh();
        }}
      />
      <div className="stats-grid">
        <div className="stat featured">
          <div className="stat-top">
            <span>Chỗ đỗ còn trống</span>
            <span className="stat-icon">
              <ParkingSquare size={17} aria-hidden="true" />
            </span>
          </div>
          <strong>
            {o && !occupancy.error ? o.freeCount : "—"}
            <small>/ {capacity}</small>
          </strong>
          <span>
            {occupancy.error
              ? "Dữ liệu cũ — chưa cập nhật"
              : o?.unknownCount
                ? "Có chỗ chưa xác định"
                : "Theo cảm biến tại bãi"}
          </span>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span>Chỗ đang sử dụng</span>
            <span className="stat-icon">
              <CarFront size={17} aria-hidden="true" />
            </span>
          </div>
          <strong>
            {o && !occupancy.error ? o.occupiedCount : "—"}
            <small>chỗ</small>
          </strong>
          <span>
            {o && !occupancy.error
              ? `${o.unknownCount ?? 0} chỗ chưa xác định`
              : "Đang chờ dữ liệu cảm biến"}
          </span>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span>Phiên đang mở</span>
            <span className="stat-icon">
              <Activity size={17} aria-hidden="true" />
            </span>
          </div>
          <strong>
            {o && !occupancy.error ? (o.openSessionCount ?? 0) : "—"}
            <small>phiên</small>
          </strong>
          <span>Xe đang trong bãi theo hệ thống</span>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span>Kết nối thiết bị</span>
            <span className="stat-icon">
              <Cpu size={17} aria-hidden="true" />
            </span>
          </div>
          <div className="device-stat">
            {device.error ? (
              <Badge value="UNKNOWN" />
            ) : (
              <Badge value={d?.status} />
            )}
          </div>
          <span>
            {d?.code || "ESP32-01"} ·{" "}
            {device.error
              ? "Chưa lấy được trạng thái"
              : "Theo heartbeat thiết bị"}
          </span>
        </div>
      </div>

      <div className="dashboard-split">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Không gian bãi đỗ</h2>
              <p>Trạng thái thực tế của {capacity} vị trí tại bãi MAIN</p>
            </div>
            <div className="legend">
              <span>
                <i className="green" />
                Còn trống
              </span>
              <span>
                <i className="red" />
                Có xe
              </span>
              <span>
                <i />
                Chưa xác định
              </span>
            </div>
          </div>
          <div className="parking-map">
            <div className="lane">
              <span>↑ LỐI VÀO</span>
              <span>MAIN / SƠ ĐỒ LOGIC</span>
              <span>LỐI RA ↑</span>
            </div>
            <div className="slots">
              {slots.map((s: Row) => {
                const state = occupancy.error
                  ? "UNKNOWN"
                  : String(s.state || "UNKNOWN");
                return (
                  <Link
                    href="/parking"
                    key={s.slotId}
                    className={"slot " + state.toLowerCase()}
                  >
                    <div className="slot-top">
                      <span>VỊ TRÍ</span>
                      <strong>{s.slotId}</strong>
                    </div>
                    <div className="slot-center">
                      {state === "OCCUPIED" ? (
                        <CarFront size={34} aria-hidden="true" />
                      ) : (
                        <span className="parking-letter">
                          {state === "FREE" ? "P" : "—"}
                        </span>
                      )}
                    </div>
                    <Badge value={state} />
                  </Link>
                );
              })}
            </div>
            <div className="map-bottom">
              <span>↗ Bấm vào vị trí để mở màn giám sát chi tiết</span>
              <span>Cập nhật: {date(o?.updatedAt)}</span>
            </div>
          </div>
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Tỷ lệ lấp đầy</h2>
              <p>Phân bố chỗ trống và đã đỗ hiện tại</p>
            </div>
            <Link href="/reports" className="text-link">
              Báo cáo <ArrowRight size={14} aria-hidden="true" />
            </Link>
          </div>
          <OccupancyDonut
            freeCount={freeCount}
            occupiedCount={occupiedCount}
            unknownCount={unknownCount}
            hasError={Boolean(occupancy.error) || !o}
          />
        </section>
      </div>

      <div className="two-columns">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>{admin ? "Thẻ trong hệ thống" : "Thẻ của bạn"}</h2>
              <p>Quyền sử dụng và thời hạn thẻ RFID</p>
            </div>
            <Link href="/cards" className="text-link">
              Xem tất cả ↗
            </Link>
          </div>
          {cards.loading && !cards.data ? (
            <SkeletonRows rows={3} />
          ) : cards.data?.items?.length ? (
            cards.data.items.map((c: Row) => (
              <Link href={"/cards/" + c.id} className="card-row" key={c.id}>
                <div className="card-symbol">
                  <CreditCard size={18} aria-hidden="true" />
                </div>
                <div>
                  <strong className="mono">{c.uid}</strong>
                  <small>Hạn sử dụng: {date(c.expiresAt)}</small>
                </div>
                <Badge value={c.effectiveStatus} />
              </Link>
            ))
          ) : (
            <Empty>
              Bạn chưa có thẻ. Vui lòng liên hệ quản trị viên để được cấp thẻ.
            </Empty>
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Thao tác nhanh</h2>
              <p>
                {admin
                  ? "Lối tắt điều hành và quản trị hệ thống"
                  : "Truy cập nhanh các tiện ích thành viên"}
              </p>
            </div>
          </div>
          <div className="quick-actions-grid">
            {quickActions.map(({ href, title, desc, icon: IconComp }) => (
              <Link key={href} href={href} className="quick-action-card">
                <span className="card-symbol">
                  <IconComp size={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>{title}</strong>
                  <small>{desc}</small>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

export function ParkingMonitor() {
  const occupancy = useResource<Row>("/parking/occupancy", true, undefined, ["parking.slot."]);
  const [view, setView] = useState<"map" | "list">("map");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);

  const o = occupancy.data;
  const slots: Row[] = o?.slots ?? [];
  const filteredSlots = slots.filter((slot) => {
    const idMatch = String(slot.slotId)
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const effectiveState = occupancy.error ? "UNKNOWN" : String(slot.state);
    const stateMatch =
      statusFilter === "ALL" || effectiveState === statusFilter;
    return idMatch && stateMatch;
  });
  const selectedSlot =
    slots.find((s) => s.slotId === selectedSlotId) ?? slots[0] ?? null;

  const capacity = o?.capacity ?? slots.length;
  const knownRate =
    o && !occupancy.error && o.unknownCount === 0 && capacity > 0
      ? `${new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 }).format(
          (Number(o.occupiedCount) / capacity) * 100,
        )}%`
      : "—";

  return (
    <>
      <Heading
        eyebrow="TRUNG TÂM GIÁM SÁT"
        title="Giám sát bãi đỗ"
        description="Theo dõi trạng thái cảm biến từng vị trí (polling 3 giây, tạm dừng khi ẩn tab)."
        action={
          <button
            type="button"
            className="button secondary"
            onClick={occupancy.refresh}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Làm mới
          </button>
        }
      />

      <ErrorBox error={occupancy.error} retry={occupancy.refresh} />

      {o?.stale && !occupancy.error && (
        <div className="notice warning" role="status">
          Dữ liệu cảm biến đang quá hạn (stale). Vị trí chưa xác minh sẽ hiển
          thị Chưa xác định.
        </div>
      )}

      <div className="stats-grid">
        <div className="stat">
          <div className="stat-top">
            <span>Tổng vị trí</span>
          </div>
          <strong>{o ? capacity : "—"}</strong>
          <span>Sơ đồ logic từ Backend</span>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span>Còn trống</span>
          </div>
          <strong style={{ color: "var(--success)" }}>
            {o && !occupancy.error ? o.freeCount : "—"}
          </strong>
          <span role="status">
            {o && !occupancy.error && !o.stale && !o.unknownCount &&
             typeof o.suggestedSlot === "string" && /^S[123]$/.test(o.suggestedSlot) &&
             o.slots?.some((s: Row) => s.slotId === o.suggestedSlot && s.state === "FREE")
              ? "Gợi ý " + o.suggestedSlot + " · Chưa giữ chỗ"
              : "Chưa có gợi ý"}
          </span>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span>Có xe</span>
          </div>
          <strong style={{ color: "var(--danger)" }}>
            {o && !occupancy.error ? o.occupiedCount : "—"}
          </strong>
          <span>Đang có phương tiện</span>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span>Tỷ lệ sử dụng</span>
          </div>
          <strong>{knownRate}</strong>
          <span>Chưa xác định: {o ? o.unknownCount : "—"}</span>
        </div>
      </div>

      <div className="filter-bar">
        <label className="field">
          <span>Tìm mã vị trí</span>
          <input
            placeholder="Ví dụ: S1, S2…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Lọc trạng thái</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="FREE">Còn trống</option>
            <option value="OCCUPIED">Có xe</option>
            <option value="UNKNOWN">Chưa xác định</option>
          </select>
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className={`button sm ${view === "map" ? "primary" : "secondary"}`}
            onClick={() => setView("map")}
          >
            <LayoutGrid size={15} aria-hidden="true" />
            Sơ đồ
          </button>
          <button
            type="button"
            className={`button sm ${view === "list" ? "primary" : "secondary"}`}
            onClick={() => setView("list")}
          >
            <List size={15} aria-hidden="true" />
            Danh sách
          </button>
        </div>
      </div>

      <div className="monitor-layout">
        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Sơ đồ vị trí đỗ</h2>
              <p>Cập nhật gần nhất: {date(o?.updatedAt)}</p>
            </div>
          </div>
          {occupancy.loading && !o ? (
            <SkeletonRows rows={4} />
          ) : filteredSlots.length === 0 ? (
            <Empty>Không tìm thấy vị trí phù hợp bộ lọc.</Empty>
          ) : view === "map" ? (
            <div className="parking-map">
              <div className="lane">
                <span>↑ CỔNG VÀO</span>
                <span>LÀN XE CHÍNH (SƠ ĐỒ LOGIC)</span>
                <span>CỔNG RA ↑</span>
              </div>
              <div className="slots">
                {filteredSlots.map((slot) => {
                  const state = occupancy.error
                    ? "UNKNOWN"
                    : String(slot.state || "UNKNOWN");
                  const isSelected = selectedSlot?.slotId === slot.slotId;
                  return (
                    <button
                      type="button"
                      key={slot.slotId}
                      className={`slot ${state.toLowerCase()} ${isSelected ? "selected" : ""}`}
                      onClick={() => setSelectedSlotId(slot.slotId)}
                    >
                      <div className="slot-top">
                        <span>VỊ TRÍ</span>
                        <strong>{slot.slotId}</strong>
                      </div>
                      <div className="slot-center">
                        {state === "OCCUPIED" ? (
                          <CarFront size={34} aria-hidden="true" />
                        ) : (
                          <span className="parking-letter">
                            {state === "FREE" ? "P" : "—"}
                          </span>
                        )}
                      </div>
                      <Badge value={state} />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Mã vị trí</th>
                    <th>Trạng thái hiệu lực</th>
                    <th>Cảm biến báo</th>
                    <th>Lần báo cuối</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSlots.map((slot) => (
                    <tr
                      key={slot.slotId}
                      onClick={() => setSelectedSlotId(slot.slotId)}
                      style={{ cursor: "pointer" }}
                    >
                      <td className="mono">{slot.slotId}</td>
                      <td>
                        <Badge
                          value={occupancy.error ? "UNKNOWN" : slot.state}
                        />
                      </td>
                      <td>
                        <Badge value={slot.reportedState} />
                      </td>
                      <td>{date(slot.reportedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="panel padded">
          <h2>Chi tiết vị trí</h2>
          {selectedSlot ? (
            <dl>
              <dt>Mã vị trí</dt>
              <dd className="mono">{selectedSlot.slotId}</dd>
              <dt>Trạng thái hiệu lực</dt>
              <dd>
                <Badge
                  value={occupancy.error ? "UNKNOWN" : selectedSlot.state}
                />
              </dd>
              <dt>Trạng thái cảm biến</dt>
              <dd>
                <Badge value={selectedSlot.reportedState} />
              </dd>
              <dt>Cập nhật cảm biến</dt>
              <dd>{date(selectedSlot.reportedAt)}</dd>
              <dt>Thời gian máy chủ</dt>
              <dd>{date(o?.serverTime)}</dd>
            </dl>
          ) : (
            <Empty>Chọn một vị trí đỗ để xem chi tiết.</Empty>
          )}
          <p className="fine-print">
            Lưu ý: Trạng thái vị trí dựa trên cảm biến siêu âm HC-SR04 và
            heartbeat ESP32; mất kết nối không tự đổi về Còn trống.
          </p>
        </section>
      </div>
    </>
  );
}

export function Devices() {
  const r = useResource<Row[]>("/admin/devices", true);
  const [view, setView] = useState<"grid" | "table">("grid");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");

  const devices = r.data ?? [];
  const filtered = devices.filter((d) => {
    const matchCode = String(d.code)
      .toLowerCase()
      .includes(search.trim().toLowerCase());
    const matchStatus = statusFilter === "ALL" || d.status === statusFilter;
    return matchCode && matchStatus;
  });

  const onlineCount = devices.filter((d) => d.status === "ONLINE").length;
  const offlineCount = devices.filter((d) => d.status === "OFFLINE").length;
  const unknownCount = devices.filter((d) => d.status === "NEVER_SEEN").length;

  return (
    <>
      <Heading
        eyebrow="GIÁM SÁT PHẦN CỨNG"
        title="Thiết bị IoT"
        description="Theo dõi trạng thái heartbeat và thông tin firmware ESP32 tại bãi."
        action={
          <button
            type="button"
            className="button secondary"
            onClick={r.refresh}
          >
            <RefreshCw size={15} aria-hidden="true" />
            Làm mới
          </button>
        }
      />
      <ErrorBox error={r.error} retry={r.refresh} />

      <div className="stats-grid">
        <div className="stat">
          <div className="stat-top">
            <span>Tổng thiết bị</span>
          </div>
          <strong>{r.data ? devices.length : "—"}</strong>
          <span>Thiết bị đã đăng ký</span>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span>Đang kết nối</span>
          </div>
          <strong style={{ color: "var(--success)" }}>
            {r.data ? onlineCount : "—"}
          </strong>
          <span>Heartbeat bình thường</span>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span>Mất kết nối</span>
          </div>
          <strong style={{ color: "var(--danger)" }}>
            {r.data ? offlineCount : "—"}
          </strong>
          <span>Quá thời gian heartbeat</span>
        </div>
        <div className="stat">
          <div className="stat-top">
            <span>Chưa kết nối</span>
          </div>
          <strong>{r.data ? unknownCount : "—"}</strong>
          <span>Chưa từng gửi heartbeat</span>
        </div>
      </div>

      <div className="filter-bar">
        <label className="field">
          <span>Tìm mã thiết bị</span>
          <input
            placeholder="Ví dụ: ESP32-01"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Trạng thái</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="ALL">Tất cả</option>
            <option value="ONLINE">Đang kết nối</option>
            <option value="OFFLINE">Mất kết nối</option>
            <option value="NEVER_SEEN">Chưa kết nối</option>
          </select>
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            type="button"
            className={`button sm ${view === "grid" ? "primary" : "secondary"}`}
            onClick={() => setView("grid")}
          >
            <LayoutGrid size={15} aria-hidden="true" />
            Thẻ
          </button>
          <button
            type="button"
            className={`button sm ${view === "table" ? "primary" : "secondary"}`}
            onClick={() => setView("table")}
          >
            <List size={15} aria-hidden="true" />
            Bảng
          </button>
        </div>
      </div>

      {r.loading && !r.data ? (
        <section className="panel">
          <SkeletonRows rows={3} />
        </section>
      ) : filtered.length === 0 ? (
        <section className="panel">
          <Empty>Không có thiết bị nào khớp bộ lọc.</Empty>
        </section>
      ) : view === "grid" ? (
        <div className="device-grid">
          {filtered.map((d) => (
            <section className="panel padded" key={d.code}>
              <div
                className="panel-heading"
                style={{ padding: 0, marginBottom: 16 }}
              >
                <h2 className="mono">{d.code}</h2>
                {!r.error && <Badge value={d.status} />}
              </div>
              <dl>
                <dt>Heartbeat cuối</dt>
                <dd>{date(d.lastSeenAt)}</dd>
                <dt>Firmware</dt>
                <dd className="mono">{d.firmwareVersion || "Chưa có dữ liệu"}</dd>
                <dt>Uptime</dt>
                <dd className="mono">
                  {d.uptimeMs == null
                    ? "—"
                    : Math.floor(d.uptimeMs / 1000) + " giây"}
                </dd>
                <dt>Boot hiện tại</dt>
                <dd className="mono break">{d.currentBootId || "—"}</dd>
              </dl>
              <p className="fine-print">
                Trạng thái kết nối dựa trên heartbeat, không xác nhận hoạt động
                cơ khí của barrier.
              </p>
            </section>
          ))}
        </div>
      ) : (
        <section className="panel">
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Mã thiết bị</th>
                  <th>Trạng thái</th>
                  <th>Heartbeat cuối</th>
                  <th>Firmware</th>
                  <th>Uptime</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((d) => (
                  <tr key={d.code}>
                    <td className="mono">{d.code}</td>
                    <td>
                      <Badge value={d.status} />
                    </td>
                    <td>{date(d.lastSeenAt)}</td>
                    <td className="mono">{d.firmwareVersion || "—"}</td>
                    <td className="mono">
                      {d.uptimeMs == null
                        ? "—"
                        : Math.floor(d.uptimeMs / 1000) + "s"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </>
  );
}

export function Reports({ admin }: { admin: boolean }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");

  const rangeQuery = new URLSearchParams();
  if (from) rangeQuery.set("from", new Date(from + "T00:00:00+07:00").toISOString());
  if (to)
    rangeQuery.set(
      "to",
      new Date(Date.parse(to + "T00:00:00+07:00") + 86_400_000).toISOString(),
    );
  const qs = rangeQuery.toString() ? `&${rangeQuery.toString()}` : "";

  const occupancy = useResource<Row>("/parking/occupancy");
  const sessions = useResource<Row>(`/parking/sessions?page=0&size=1${qs}`);
  const inAllow = useResource<Row>(
    admin ? `/admin/access-events?page=0&size=1&gate=IN&decision=ALLOW${qs}` : null,
  );
  const outAllow = useResource<Row>(
    admin ? `/admin/access-events?page=0&size=1&gate=OUT&decision=ALLOW${qs}` : null,
  );
  const denied = useResource<Row>(
    admin ? `/admin/access-events?page=0&size=1&decision=DENY${qs}` : null,
  );

  const refreshAll = () => {
    occupancy.refresh();
    sessions.refresh();
    if (admin) {
      inAllow.refresh();
      outAllow.refresh();
      denied.refresh();
    }
  };

  const o = occupancy.data;
  const slots: Row[] = o?.slots ?? [];
  const capacity = o?.capacity ?? slots.length;
  const barData = [
    { name: "Phiên vào", value: Number(sessions.data?.totalElements ?? 0) },
    ...(admin
      ? [
          { name: "Quét IN", value: Number(inAllow.data?.totalElements ?? 0) },
          { name: "Quét OUT", value: Number(outAllow.data?.totalElements ?? 0) },
          { name: "Từ chối", value: Number(denied.data?.totalElements ?? 0) },
        ]
      : []),
  ];

  const handleExportCsv = () => {
    const rows: Array<Array<string | number>> = [
      ["Từ ngày", from || "Không giới hạn"],
      ["Đến ngày", to || "Không giới hạn"],
      ["Phiên vào trong kỳ", sessions.data?.totalElements ?? "Chưa tải"],
      ...(admin
        ? [
            ["Quét IN cho phép", inAllow.data?.totalElements ?? "Chưa tải"],
            ["Quét OUT cho phép", outAllow.data?.totalElements ?? "Chưa tải"],
            ["Quét bị từ chối", denied.data?.totalElements ?? "Chưa tải"],
          ]
        : []),
      ...(o
        ? [
            ["Chỗ trống hiện tại", o.freeCount ?? 0],
            ["Chỗ có xe hiện tại", o.occupiedCount ?? 0],
            ["Chưa xác định hiện tại", o.unknownCount ?? 0],
            ["Tổng vị trí", capacity],
          ]
        : []),
    ];
    exportRowsToCsv(
      `bao-cao-main-parking-${from || "all"}-${to || "now"}.csv`,
      ["Chỉ số", "Giá trị"],
      rows,
    );
  };

  return (
    <>
      <Heading
        eyebrow="PHÂN TÍCH & THỐNG KÊ"
        title="Báo cáo vận hành"
        description="Số liệu tổng hợp được truy vết trực tiếp từ tổng đếm (totalElements) của Backend."
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className="button secondary"
              disabled={!sessions.data && !o}
              onClick={handleExportCsv}
            >
              <Download size={15} aria-hidden="true" />
              Xuất CSV
            </button>
            <button
              type="button"
              className="button secondary"
              onClick={refreshAll}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Làm mới
            </button>
          </div>
        }
      />

      {admin && <ParkingFinance />}
      <div className="filter-bar">
        <label className="field">
          <span>Từ ngày</span>
          <input
            type="date"
            value={from}
            max={to || undefined}
            onChange={(e) => setFrom(e.target.value)}
          />
        </label>
        <label className="field">
          <span>Đến ngày</span>
          <input
            type="date"
            value={to}
            min={from || undefined}
            onChange={(e) => setTo(e.target.value)}
          />
        </label>
      </div>

      <ErrorBox
        error={
          occupancy.error ||
          sessions.error ||
          inAllow.error ||
          outAllow.error ||
          denied.error
        }
        retry={refreshAll}
      />

      <div className="stats-grid">
        <div className="stat">
          <div className="stat-top">
            <span>Phiên vào trong kỳ</span>
          </div>
          <strong>
            {sessions.data ? sessions.data.totalElements : "—"}
          </strong>
          <span>Gồm OPEN, CLOSED, VOIDED</span>
        </div>
        {admin && (
          <>
            <div className="stat">
              <div className="stat-top">
                <span>Quét IN cho phép</span>
              </div>
              <strong style={{ color: "var(--success)" }}>
                {inAllow.data ? inAllow.data.totalElements : "—"}
              </strong>
              <span>Theo thời điểm nhận sự kiện</span>
            </div>
            <div className="stat">
              <div className="stat-top">
                <span>Quét OUT cho phép</span>
              </div>
              <strong>
                {outAllow.data ? outAllow.data.totalElements : "—"}
              </strong>
              <span>Theo thời điểm nhận sự kiện</span>
            </div>
            <div className="stat">
              <div className="stat-top">
                <span>Quét bị từ chối</span>
              </div>
              <strong style={{ color: "var(--warning)" }}>
                {denied.data ? denied.data.totalElements : "—"}
              </strong>
              <span>Không tính vào lượt vào thành công</span>
            </div>
          </>
        )}
      </div>

      <div className="dashboard-split">
        <section className="panel padded">
          <div className="panel-heading" style={{ padding: 0 }}>
            <div>
              <h2>Thống kê hoạt động trong kỳ</h2>
              <p>Đối chiếu số lượng phiên và lượt quét được Backend xác nhận</p>
            </div>
          </div>
          {sessions.loading && !sessions.data ? (
            <SkeletonRows rows={4} />
          ) : (
            <ActivityBarChart data={barData} />
          )}
        </section>

        <section className="panel">
          <div className="panel-heading">
            <div>
              <h2>Snapshot chỗ đỗ hiện tại</h2>
              <p>Không chịu bộ lọc ngày; UNKNOWN không phải chỗ trống</p>
            </div>
          </div>
          <OccupancyDonut
            freeCount={o && !occupancy.error ? Number(o.freeCount ?? 0) : 0}
            occupiedCount={
              o && !occupancy.error ? Number(o.occupiedCount ?? 0) : 0
            }
            unknownCount={
              o && !occupancy.error ? Number(o.unknownCount ?? 0) : capacity
            }
            hasError={Boolean(occupancy.error) || !o}
          />
        </section>
      </div>

      <div className="notice info">
        <span>
          Giới hạn phạm vi API: Backend hiện chưa cung cấp API tổng hợp doanh
          thu, lịch sử occupancy theo thời gian hay thống kê xe ra theo{" "}
          <code className="mono">exitAt</code>; các báo cáo đó không được dựng
          số liệu giả.
        </span>
      </div>
    </>
  );
}
