import type { CSSProperties } from 'react'
import type { BackendData } from '../../../shared/apiContracts'

const percent = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })

export function OccupancyChart({
  data,
  total,
  rate
}: {
  data: BackendData['occupancy']
  total: number
  rate: number | null
}): React.JSX.Element {
  const end = (count: number): string => `${total > 0 ? (count / total) * 100 : 0}%`
  const segments = {
    '--occupied-end': end(data.occupiedCount),
    '--free-end': end(data.occupiedCount + data.freeCount)
  } as CSSProperties

  return (
    <figure className="dashboard-chart" aria-label="Phân bố vị trí đỗ">
      <div className="dashboard-donut" data-empty={total === 0} style={segments}>
        <div className="dashboard-rate">
          <strong>{rate === null ? '—' : `${percent.format(rate)}%`}</strong>
          <span>Tỷ lệ sử dụng</span>
        </div>
      </div>
      <figcaption>
        <ul className="dashboard-chart-legend">
          <li data-kind="occupied">
            Đã đỗ <strong>{data.occupiedCount}</strong>
          </li>
          <li data-kind="free">
            Còn trống <strong>{data.freeCount}</strong>
          </li>
          <li data-kind="unknown">
            Chưa xác định <strong>{data.unknownCount}</strong>
          </li>
        </ul>
      </figcaption>
    </figure>
  )
}
