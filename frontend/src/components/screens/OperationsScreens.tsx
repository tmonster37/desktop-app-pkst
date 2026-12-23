"use client";

import { ParkingFinance } from "./ParkingFinance";

import { useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  BarChart3,
  Box,
  CarFront,
  Cpu,
  CreditCard,
  Download,
  History,
  LayoutGrid,
  List,
  Navigation,
  ParkingSquare,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { ApiError, Row, api, date, mutate } from "@/lib/api";
import {
  computeEntryGuidance,
  computeExitGuidance,
  formatElapsedDuration,
  isKnownSlotId,
  resolveGuidanceSlot,
  type RouteResult,
} from "@/lib/parkingNavigation";
import {
  formatPlateForSpeech,
  readVoiceEnabled,
  speakVietnamese,
  stopVoice,
  writeVoiceEnabled,
} from "@/lib/voiceGuide";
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

function buildWebOverlayCoords(slotOrder: string[]): {
  width: number;
  coords: Record<string, [number, number]>;
} {
  const count = Math.max(1, slotOrder.length);
  const step = count <= 4 ? 130 : 112;
  const firstSlotX = 180;
  const lastSlotX = firstSlotX + (count - 1) * step;
  const width = Math.max(640, lastSlotX + 180);
  const coords: Record<string, [number, number]> = {
    GATE_IN: [56, 92],
    GATE_OUT: [width - 56, 92],
  };
  const offset = (width - (lastSlotX + firstSlotX)) / 2;
  for (let i = 0; i < slotOrder.length; i++) {
    const x = firstSlotX + i * step + offset;
    coords[`LANE_${i + 1}`] = [x, 92];
    coords[slotOrder[i]] = [x, 32];
  }
  return { width, coords };
}

function WebRouteBanner({ route }: { route: RouteResult }) {
  const { width, coords } = buildWebOverlayCoords(route.slotOrder);
  const points = route.nodes
    .map((id) => coords[id])
    .filter((pt): pt is [number, number] => Boolean(pt))
    .map((pt) => pt.join(","))
    .join(" ");
  const isExit = route.mode === "exit";
  const color = isExit ? "#d97706" : "var(--primary)";
  const [tx, ty] = coords[route.to] ?? [56, 92];
  const gateOutX = coords.GATE_OUT[0];
  return (
    <div className={`web-route-banner ${isExit ? "is-exit" : ""}`}>
      <div className="web-route-head">
        <span className="web-route-title">
          <Navigation size={15} aria-hidden="true" />
          <strong>
            {isExit ? "Lộ trình lấy xe ra cổng" : "Chỉ dẫn đỗ xe (Dijkstra)"}
          </strong>
        </span>
        <span className={`badge ${isExit ? "pending" : "free"}`}>
          {route.summary}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${width} 124`}
        className="web-route-svg"
        role="img"
        aria-label={`Sơ đồ lộ trình ${route.summary}`}
      >
        <line x1="56" y1="92" x2={gateOutX} y2="92" className="web-route-base" />
        {route.slotOrder.map((code) => {
          const [cx] = coords[code] ?? [0, 0];
          return (
            <line
              key={`branch-${code}`}
              x1={cx}
              y1="32"
              x2={cx}
              y2="92"
              className="web-route-base"
            />
          );
        })}
        <polyline
          points={points}
          fill="none"
          stroke={color}
          strokeWidth="5"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="web-route-path"
        />
        <circle cx="56" cy="92" r="7" fill="var(--surface)" stroke="var(--primary)" strokeWidth="3" />
        <text x="56" y="116" textAnchor="middle" className="web-route-label">
          VÀO
        </text>
        <circle cx={gateOutX} cy="92" r="7" fill="var(--surface)" stroke="#d97706" strokeWidth="3" />
        <text x={gateOutX} y="116" textAnchor="middle" className="web-route-label">
          RA
        </text>
        {route.slotOrder.map((code) => {
          const [cx, cy] = coords[code] ?? [0, 0];
          const active = route.targetSlotId === code;
          return (
            <g key={code}>
              <rect
                x={cx - 22}
                y={cy - 14}
                width="44"
                height="26"
                rx="6"
                fill={active ? color : "var(--surface)"}
                stroke={active ? color : "var(--control-border)"}
                strokeWidth="2"
              />
              <text
                x={cx}
                y={cy + 3}
                textAnchor="middle"
                className="web-route-slot-text"
                fill={active ? "#ffffff" : "var(--ink)"}
              >
                {code}
              </text>
            </g>
          );
        })}
        <circle cx={tx} cy={ty} r="5" fill="#ffffff" stroke={color} strokeWidth="2.5" opacity="0.9" />
      </svg>
      <ol className="web-route-steps">
        {route.instructions.map((step, i) => (
          <li key={i}>{step}</li>
        ))}
      </ol>
    </div>
  );
}

const ParkingDigitalTwin3D = dynamic(
  () => import("../parking/ParkingDigitalTwin3D"),
  {
    ssr: false,
    loading: () => <SkeletonRows rows={4} />,
  },
);

function webSlotErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 403) return "Chỉ quản trị viên mới được thêm hoặc xóa ô đỗ.";
    if (err.code === "MAX_SLOTS_REACHED") return "Đã đạt giới hạn tối đa 24 vị trí đỗ.";
    if (err.code === "SLOT_CODE_EXISTS") return "Mã vị trí đỗ đã tồn tại.";
    if (err.code === "MIN_SLOT_REQUIRED") return "Phải giữ lại ít nhất 1 vị trí đỗ.";
    if (err.code === "SLOT_HAS_HISTORY")
      return "Không thể xóa vì ô đỗ đã có lịch sử đặt chỗ hoặc phiên gửi xe.";
  }
  return "Không thể cập nhật vị trí đỗ. Vui lòng thử lại.";
}

export function ParkingMonitor({ admin = false }: { admin?: boolean }) {
  const occupancy = useResource<Row>("/parking/occupancy", true, undefined, ["parking.slot."]);
  const [view, setView] = useState<"map" | "3d" | "list">("map");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [manualGuideSlot, setManualGuideSlot] = useState<string | null>(null);
  const [slotBusy, setSlotBusy] = useState(false);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<string | null>(null);
  const [slotNotice, setSlotNotice] = useState<{ kind: "ok" | "error"; text: string } | null>(null);

  const [finderQuery, setFinderQuery] = useState("");
  const [finderBusy, setFinderBusy] = useState(false);
  const [finderError, setFinderError] = useState<string | null>(null);
  const [finderResults, setFinderResults] = useState<Row[] | null>(null);
  const [foundVehicle, setFoundVehicle] = useState<Row | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(() => readVoiceEnabled());

  const o = occupancy.data;
  const slots: Row[] = o?.slots ?? [];
  const slotIds = slots.map((s) => String(s.slotId));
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

  const guidedSuggestedSlot = !occupancy.error
    ? resolveGuidanceSlot(
        o
          ? {
              stale: Boolean(o.stale),
              unknownCount: Number(o.unknownCount ?? 0),
              suggestedSlot:
                typeof o.suggestedSlot === "string" ? o.suggestedSlot : null,
              slots: slots.map((s) => ({
                slotId: String(s.slotId),
                state: String(s.state),
              })),
            }
          : undefined,
      )
    : null;

  const activeRoute: RouteResult | null = foundVehicle?.slotCode
    ? computeExitGuidance(String(foundVehicle.slotCode), slotIds)
    : manualGuideSlot &&
        slots.some((s) => s.slotId === manualGuideSlot && s.state === "FREE")
      ? computeEntryGuidance(manualGuideSlot, slotIds)
      : computeEntryGuidance(guidedSuggestedSlot, slotIds);

  const handleAddSlot = async () => {
    if (!admin || slotBusy) return;
    setSlotBusy(true);
    setSlotNotice(null);
    setConfirmDeleteSlot(null);
    try {
      const updated = await mutate<Row>("/admin/parking/slots", {}, "POST");
      const nextSlots: Row[] = updated?.slots ?? [];
      const newest = nextSlots.find((s) => !slotIds.includes(String(s.slotId)));
      if (newest) setSelectedSlotId(String(newest.slotId));
      setSlotNotice({
        kind: "ok",
        text: newest
          ? `Đã thêm vị trí đỗ ${String(newest.slotId)} (tổng ${String(updated?.capacity ?? nextSlots.length)} ô).`
          : `Đã thêm vị trí đỗ mới (tổng ${String(updated?.capacity ?? nextSlots.length)} ô).`,
      });
      occupancy.refresh();
    } catch (err) {
      setSlotNotice({ kind: "error", text: webSlotErrorMessage(err) });
    } finally {
      setSlotBusy(false);
    }
  };

  const handleDeleteSlot = async (code: string) => {
    if (!admin || slotBusy) return;
    setSlotBusy(true);
    setSlotNotice(null);
    try {
      const updated = await api<Row>(
        "/admin/parking/slots/" + encodeURIComponent(code),
        { method: "DELETE" },
      );
      setConfirmDeleteSlot(null);
      if (selectedSlotId === code) setSelectedSlotId(null);
      if (manualGuideSlot === code) setManualGuideSlot(null);
      setSlotNotice({
        kind: "ok",
        text: `Đã xóa vị trí đỗ ${code} (còn ${String(updated?.capacity ?? "")} ô).`,
      });
      occupancy.refresh();
    } catch (err) {
      setSlotNotice({ kind: "error", text: webSlotErrorMessage(err) });
    } finally {
      setSlotBusy(false);
    }
  };

  const toggleVoice = () => {
    const next = !voiceEnabled;
    setVoiceEnabled(next);
    writeVoiceEnabled(next);
    if (next) speakVietnamese("Đã bật hướng dẫn bằng giọng nói tiếng Việt.");
    else stopVoice();
  };

  const readActiveGuidance = () => {
    if (foundVehicle) {
      const plateText = foundVehicle.entryPlate
        ? `biển số ${formatPlateForSpeech(String(foundVehicle.entryPlate))}`
        : `thẻ ${String(foundVehicle.cardUid)}`;
      if (foundVehicle.slotCode) {
        const exitRoute = computeExitGuidance(String(foundVehicle.slotCode), slotIds);
        const dist = exitRoute
          ? ` Lộ trình ra cổng khoảng ${exitRoute.distanceMeters} mét.`
          : "";
        speakVietnamese(
          `Xe ${plateText} đang đỗ tại ô ${String(foundVehicle.slotCode)}.${dist}`,
          { interrupt: true },
        );
      } else {
        speakVietnamese(
          `Xe ${plateText} đang ở trong bãi, chưa cố định vị trí ô đỗ.`,
          { interrupt: true },
        );
      }
      return;
    }
    if (activeRoute) {
      speakVietnamese(activeRoute.instructions.join(" "), { interrupt: true });
    }
  };

  const runFinder = async (e: React.FormEvent) => {
    e.preventDefault();
    const term = finderQuery.trim();
    if (!term || finderBusy) return;
    setFinderBusy(true);
    setFinderError(null);
    try {
      const params = new URLSearchParams({
        status: "OPEN",
        search: term,
        size: "10",
      });
      const res = await api("/parking/sessions?" + params.toString());
      const items: Row[] = res?.items ?? [];
      setFinderResults(items);
      const first = items[0] ?? null;
      setFoundVehicle(first);
      setManualGuideSlot(null);
      if (first?.slotCode && isKnownSlotId(String(first.slotCode), slotIds)) {
        setSelectedSlotId(String(first.slotCode));
        setView("map");
      }
      if (voiceEnabled) {
        if (!first) {
          speakVietnamese("Không tìm thấy xe đang gửi khớp thông tin.");
        } else {
          const plateText = first.entryPlate
            ? `biển số ${formatPlateForSpeech(String(first.entryPlate))}`
            : `thẻ ${String(first.cardUid)}`;
          speakVietnamese(
            first.slotCode
              ? `Tìm thấy xe ${plateText} tại ô ${String(first.slotCode)}.`
              : `Tìm thấy xe ${plateText} đang trong bãi, chưa cố định ô đỗ.`,
          );
        }
      }
    } catch {
      setFinderError("Không tra cứu được xe đang gửi. Kiểm tra kết nối máy chủ.");
      setFinderResults(null);
      setFoundVehicle(null);
    } finally {
      setFinderBusy(false);
    }
  };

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
        description="Tìm xe đã gửi, điều hướng Dijkstra đến ô gợi ý và theo dõi cảm biến thời gian thực."
        action={
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              className={`button sm ${voiceEnabled ? "primary" : "secondary"}`}
              aria-pressed={voiceEnabled}
              onClick={toggleVoice}
            >
              {voiceEnabled ? (
                <Volume2 size={15} aria-hidden="true" />
              ) : (
                <VolumeX size={15} aria-hidden="true" />
              )}
              {voiceEnabled ? "Giọng nói: Bật" : "Giọng nói: Tắt"}
            </button>
            {(activeRoute || foundVehicle) && (
              <button
                type="button"
                className="button sm secondary"
                onClick={readActiveGuidance}
              >
                <Volume2 size={15} aria-hidden="true" />
                Đọc chỉ dẫn
              </button>
            )}
            <button
              type="button"
              className="button sm secondary"
              onClick={occupancy.refresh}
            >
              <RefreshCw size={15} aria-hidden="true" />
              Làm mới
            </button>
            {admin && (
              <button
                type="button"
                className="button sm primary"
                disabled={slotBusy || capacity >= 24}
                onClick={handleAddSlot}
              >
                <Plus size={15} aria-hidden="true" />
                {slotBusy ? "Đang thêm…" : "Thêm ô đỗ"}
              </button>
            )}
          </div>
        }
      />

      {slotNotice && (
        <div
          className={`notice ${slotNotice.kind === "error" ? "error" : "success"}`}
          role="status"
          style={{ marginBottom: 12 }}
        >
          {slotNotice.text}
        </div>
      )}

      <ErrorBox error={occupancy.error} retry={occupancy.refresh} />

      <section className="panel padded web-finder-card">
        <div className="panel-heading" style={{ padding: 0, marginBottom: 4 }}>
          <div>
            <h2>Tìm xe đã gửi</h2>
            <p>Tra cứu phiên đang mở (OPEN) theo biển số hoặc mã UID thẻ RFID.</p>
          </div>
        </div>
        <form className="web-finder-form" onSubmit={runFinder}>
          <input
            type="search"
            value={finderQuery}
            onChange={(e) => setFinderQuery(e.target.value)}
            placeholder="Nhập biển số (VD: 30F71578) hoặc UID thẻ (VD: 01020304)…"
            aria-label="Biển số hoặc UID thẻ cần tìm"
          />
          <button
            type="submit"
            className="button primary sm"
            disabled={finderBusy || !finderQuery.trim()}
          >
            <Search size={15} aria-hidden="true" />
            {finderBusy ? "Đang tìm…" : "Tìm xe"}
          </button>
          {(finderQuery || finderResults !== null) && (
            <button
              type="button"
              className="button secondary sm"
              onClick={() => {
                setFinderQuery("");
                setFinderError(null);
                setFinderResults(null);
                setFoundVehicle(null);
              }}
            >
              Xóa
            </button>
          )}
        </form>
        {finderError && (
          <div className="notice error" role="alert">
            {finderError}
          </div>
        )}
        {finderResults !== null && (
          <div className="web-finder-results" role="status">
            {finderResults.length === 0 ? (
              <p className="muted">Không tìm thấy xe đang gửi trong bãi khớp từ khóa.</p>
            ) : (
              finderResults.map((row) => (
                <div
                  key={row.id}
                  className={`web-finder-result ${foundVehicle?.id === row.id ? "is-active" : ""}`}
                >
                  <div>
                    <strong className="mono">
                      {row.entryPlate || "Chưa ghi nhận biển số"}
                    </strong>{" "}
                    · <span className="mono">{row.cardUid}</span> · {row.ownerName}
                    <div className="muted" style={{ fontSize: 12.5 }}>
                      Vào lúc {date(row.entryAt)} · Đã gửi{" "}
                      {formatElapsedDuration(String(row.entryAt))} ·{" "}
                      {row.slotCode
                        ? `Vị trí cố định: ${String(row.slotCode)}`
                        : "Đang đỗ trong bãi (chưa cố định ô)"}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <Badge value={row.slotCode ? "FREE" : "UNKNOWN"} />
                    <button
                      type="button"
                      className="button secondary sm"
                      onClick={() => {
                        setFoundVehicle(row);
                        if (row.slotCode) {
                          setSelectedSlotId(String(row.slotCode));
                          setView("map");
                        }
                      }}
                    >
                      {row.slotCode ? `Chỉ đường ô ${String(row.slotCode)}` : "Xem"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </section>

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
             typeof o.suggestedSlot === "string" && /^S[1-9]\d*$/.test(o.suggestedSlot) &&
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
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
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
            className={`button sm ${view === "3d" ? "primary" : "secondary"}`}
            onClick={() => setView("3d")}
          >
            <Box size={15} aria-hidden="true" />
            3D Digital Twin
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
          {activeRoute && view === "map" && <WebRouteBanner route={activeRoute} />}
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
          ) : view === "3d" ? (
            <ParkingDigitalTwin3D
              slots={slots.map((s) => ({
                slotId: String(s.slotId),
                state: occupancy.error ? "UNKNOWN" : String(s.state || "UNKNOWN"),
              }))}
              selectedId={selectedSlot?.slotId ? String(selectedSlot.slotId) : null}
              route={activeRoute}
              stale={Boolean(o?.stale || occupancy.error)}
              onSelect={(id) => setSelectedSlotId(id)}
            />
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
          {selectedSlot &&
            !occupancy.error &&
            selectedSlot.state === "FREE" &&
            isKnownSlotId(String(selectedSlot.slotId), slotIds) && (
              <button
                type="button"
                className="button secondary sm"
                style={{ marginTop: 12 }}
                onClick={() => {
                  setFoundVehicle(null);
                  setManualGuideSlot(String(selectedSlot.slotId));
                  setView("map");
                  if (voiceEnabled) {
                    const route = computeEntryGuidance(String(selectedSlot.slotId), slotIds);
                    if (route)
                      speakVietnamese(route.instructions.join(" "), {
                        interrupt: true,
                      });
                  }
                }}
              >
                <Navigation size={14} aria-hidden="true" />
                Chỉ đường tới {String(selectedSlot.slotId)}
              </button>
            )}
          {admin && selectedSlot && (
            <div style={{ marginTop: 12, paddingTop: 12, borderTop: "1px solid var(--line)" }}>
              {confirmDeleteSlot === String(selectedSlot.slotId) ? (
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                  <span className="fine-print" style={{ margin: 0 }}>
                    Xóa vĩnh viễn ô <strong>{String(selectedSlot.slotId)}</strong>?
                  </span>
                  <button
                    type="button"
                    className="button danger sm"
                    disabled={slotBusy}
                    onClick={() => handleDeleteSlot(String(selectedSlot.slotId))}
                  >
                    Xác nhận xóa
                  </button>
                  <button
                    type="button"
                    className="button secondary sm"
                    disabled={slotBusy}
                    onClick={() => setConfirmDeleteSlot(null)}
                  >
                    Hủy
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="button secondary sm"
                  disabled={slotBusy || slots.length <= 1}
                  onClick={() => setConfirmDeleteSlot(String(selectedSlot.slotId))}
                >
                  <Trash2 size={14} aria-hidden="true" />
                  Xóa vị trí {String(selectedSlot.slotId)}
                </button>
              )}
            </div>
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
