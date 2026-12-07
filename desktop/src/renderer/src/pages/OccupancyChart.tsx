import { Cell, Pie, PieChart, Tooltip } from 'recharts'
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
  const chartData =
    total > 0
      ? [
          { name: 'Đang sử dụng', value: data.occupiedCount, color: 'var(--brand-danger)' },
          { name: 'Còn trống', value: data.freeCount, color: 'var(--brand-success)' },
          { name: 'Chưa xác định', value: data.unknownCount, color: 'var(--brand-secondary)' }
        ].filter((item) => item.value > 0)
      : [{ name: 'Chưa có vị trí', value: 1, color: 'var(--border)' }]

  return (
    <figure className="dashboard-chart" aria-label="Phân bố vị trí đỗ">
      <div className="dashboard-recharts-wrap dashboard-donut" data-empty={total === 0}>
        <PieChart width={144} height={144}>
          <Pie
            data={chartData}
            dataKey="value"
            nameKey="name"
            cx="50%"
            cy="50%"
            innerRadius={48}
            outerRadius={66}
            paddingAngle={total > 0 ? 2 : 0}
            stroke="none"
            isAnimationActive={false}
          >
            {chartData.map((entry) => (
              <Cell key={entry.name} fill={entry.color} />
            ))}
          </Pie>
          {total > 0 && (
            <Tooltip
              formatter={(value) => [`${value} vị trí`, 'Số lượng']}
              contentStyle={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                borderRadius: 'var(--radius-2)',
                color: 'var(--text)',
                fontSize: 'var(--text-xs)'
              }}
              itemStyle={{ color: 'var(--text)' }}
            />
          )}
        </PieChart>
        <div className="dashboard-rate dashboard-rate-center">
          <strong>{rate === null ? '—' : `${percent.format(rate)}%`}</strong>
          <span>Tỷ lệ sử dụng</span>
        </div>
      </div>
      <figcaption>
        <ul className="dashboard-chart-legend">
          <li data-kind="occupied">
            Đang sử dụng <strong>{data.occupiedCount}</strong>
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
