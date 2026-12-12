import { useState, type FormEvent } from 'react'
import { useQuery } from '@tanstack/react-query'
import { managementRead, managementWrite, unconfirmedWriteMessage } from '../api/services'
import { useAuth } from '../auth/authStore'
import { Button } from '../components/ui/Controls'
import { useMonitoringStore } from '../stores/monitoringStore'
import { Card } from '../components/ui/Display'
import { exportRowsToCsv } from '../utils/exportCsv'

type Booking = { id: string; startAt: string; endAt: string; status: string }
type Fee = { amountVnd: string; receiptId: string | null }
type Report = { days: Array<{ date: string; entries: number; exits: number; cashRevenueVnd: string }> }
const labels: Record<string, string> = {
  PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', CHECKED_IN: 'Đã qua cổng vào',
  COMPLETED: 'Đã đóng phiên', CANCELLED: 'Đã hủy', EXPIRED: 'Hết hạn'
}
const date = (value: string): string => new Intl.DateTimeFormat('vi-VN', {
  dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh'
}).format(new Date(value))
const money = (value: string): string => new Intl.NumberFormat('vi-VN').format(BigInt(value)) + ' ₫'

export function BookingConsole(): React.JSX.Element {
  const { session } = useAuth()
  const [enabled, enable] = useState(false)
  const [page, setPage] = useState(0)
  const account = session.status === 'authenticated' ? session.user.id : null
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const records = useQuery({
    refetchInterval: autoRefresh ? 15000 : false,
    queryKey: ['management', 'bookings', account, page],
    enabled: enabled && Boolean(account),
    queryFn: ({ signal }) =>
      managementRead<{ items: Booking[] }>('bookings', { page, size: 20 }, signal)
  })
  return (
    <Card title="Lịch đặt chỗ">
      <Button onClick={() => { if (enabled) void records.refetch(); else enable(true) }}>
        Tải lịch đặt chỗ
      </Button>
      {enabled && records.isFetching && <p role="status">Đang tải lịch đặt chỗ…</p>}
      {records.error && <p role="alert">{records.error.message}</p>}
      {records.data?.items.length === 0 && <p>Không có lịch đặt.</p>}
      {records.data?.items.map((item) => (
        <p key={item.id}>{item.id} · {date(item.startAt)} – {date(item.endAt)} · {labels[item.status]}</p>
      ))}
      {records.data && (
        <div>
          <Button disabled={page === 0} onClick={() => setPage(page - 1)}>Trang trước</Button>
          <Button disabled={records.data.items.length < 20} onClick={() => setPage(page + 1)}>Trang sau</Button>
        </div>
      )}
    </Card>
  )
}

export function CashConsole(): React.JSX.Element {
  const { session } = useAuth()
  const account = session.status === 'authenticated' ? session.user.id : null
  const today = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date())
  const [from, setFrom] = useState(today)
  const [to, setTo] = useState(today)
  const [range, setRange] = useState<{ from: string; to: string } | null>(null)
  const [sessionId, setSessionId] = useState('')
  const [vehicle, setVehicle] = useState<'CAR' | 'MOTORCYCLE'>('CAR')
  const [fee, setFee] = useState<Fee | null>(null)
  const [feeSessionId, setFeeSessionId] = useState('')
  const [reason, setReason] = useState('')
  const [checked, setChecked] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const autoRefresh = useMonitoringStore((state) => state.autoRefresh)
  const report = useQuery({
    refetchInterval: autoRefresh ? 15000 : false,
    queryKey: ['management', 'parkingReport', account, range],
    enabled: range !== null && Boolean(account),
    queryFn: ({ signal }) => managementRead<Report>('parkingReport', range!, signal)
  })
  const days = report.data?.days
  const assess = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setFee(null)
    setChecked(false)
    setReason('')
    setError('')
    try {
      const id = sessionId.trim()
      const result = await managementWrite<Fee>('parkingAssess', { id, vehicleType: vehicle })
      setFee(result)
      setFeeSessionId(id)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Không lấy được phí')
    } finally {
      setBusy(false)
    }
  }
  const cash = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault()
    if (busy || !checked || !fee || fee.receiptId || !reason.trim()) return
    setBusy(true)
    setError('')
    try {
      setFee(await managementWrite<Fee>('parkingCash', { id: feeSessionId, reason: reason.trim() }))
      setChecked(false)
      if (range) void report.refetch()
    } catch (cause) {
      setChecked(false)
      setError(unconfirmedWriteMessage(cause) ?? (cause instanceof Error ? cause.message : 'Chưa xác định kết quả thu tiền'))
    } finally {
      setBusy(false)
    }
  }
  return (
    <Card title="Phí gửi xe và báo cáo tiền mặt">
      <form onSubmit={(event) => {
        event.preventDefault()
        if (range?.from === from && range.to === to) void report.refetch()
        else setRange({ from, to })
      }}>
        <label>Từ ngày <input type="date" required value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label>Đến ngày <input type="date" required value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <Button type="submit" disabled={report.isFetching}>Tải báo cáo tiền mặt</Button>
      </form>
      {report.error && <p role="alert">{report.error.message}</p>}
      {days && !report.error && (
        <>
          <table><thead><tr><th>Ngày</th><th>Vào</th><th>Ra</th><th>Tiền mặt</th></tr></thead>
            <tbody>{days.map((day) => <tr key={day.date}><th scope="row">{day.date}</th>
              <td>{day.entries}</td><td>{day.exits}</td><td>{money(day.cashRevenueVnd)}</td></tr>)}</tbody>
          </table>
          <Button onClick={() => void exportRowsToCsv(
            'bao-cao-tien-mat.csv', ['Ngày', 'Vào', 'Ra', 'Tiền mặt VND'],
            days.map((day) => [day.date, day.entries, day.exits, day.cashRevenueVnd]))}>
            Xuất CSV tiền mặt
          </Button>
        </>
      )}
      <form onSubmit={(event) => void assess(event)}>
        <label>UUID phiên gửi xe <input required maxLength={36} disabled={busy} value={sessionId}
          onChange={(event) => { setSessionId(event.target.value); setFee(null); setChecked(false) }} /></label>
        <label>Loại xe <select disabled={busy} value={vehicle} onChange={(event) => {
          setVehicle(event.target.value === 'CAR' ? 'CAR' : 'MOTORCYCLE')
          setFee(null)
          setChecked(false)
        }}>
          <option value="CAR">Ô tô</option><option value="MOTORCYCLE">Xe máy</option>
        </select></label>
        <Button type="submit" disabled={busy}>Tính hoặc tra cứu phí</Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {fee && <p role="status">Phí: {money(fee.amountVnd)}{fee.receiptId ? ' · Phiếu thu ' + fee.receiptId : ''}</p>}
      {fee && !fee.receiptId && fee.amountVnd !== '0' && (
        <form onSubmit={(event) => void cash(event)}>
          <label>Lý do thu tiền <input required maxLength={255} value={reason} disabled={busy}
            onChange={(event) => setReason(event.target.value)} /></label>
          <label><input type="checkbox" checked={checked} disabled={busy}
            onChange={(event) => setChecked(event.target.checked)} /> Đã nhận đủ tiền mặt</label>
          <Button type="submit" disabled={busy || !checked || !reason.trim()}>Ghi nhận tiền mặt</Button>
        </form>
      )}
    </Card>
  )
}
