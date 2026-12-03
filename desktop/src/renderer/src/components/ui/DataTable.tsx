import type { Key, ReactNode } from 'react'
import { LoadingSpinner } from './Controls'
import { EmptyState, ErrorState } from './Display'

export type Column<T> = {
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  align?: 'start' | 'end'
}

export type TableState =
  { kind: 'ready' } | { kind: 'loading' } | { kind: 'error'; message?: string; retry?: () => void }

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  state = { kind: 'ready' },
  empty
}: {
  caption: string
  columns: readonly Column<T>[]
  rows: readonly T[]
  rowKey: (row: T) => Key
  state?: TableState
  empty?: ReactNode
}): React.JSX.Element {
  return (
    <div className="ds-table-wrap" role="region" aria-label={caption} tabIndex={0}>
      <table className="ds-table" aria-busy={state.kind === 'loading' || undefined}>
        <caption className="ds-visually-hidden">{caption}</caption>
        <thead>
          <tr>
            {columns.map((column) => (
              <th key={column.id} scope="col" data-align={column.align}>
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {state.kind !== 'ready' || rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                {state.kind === 'loading' ? (
                  <div className="ds-state ds-table-loading">
                    <LoadingSpinner />
                    Đang tải dữ liệu…
                  </div>
                ) : state.kind === 'error' ? (
                  <ErrorState
                    title="Không tải được dữ liệu"
                    description={state.message}
                    onRetry={state.retry}
                  />
                ) : (
                  (empty ?? <EmptyState title="Chưa có dữ liệu" />)
                )}
              </td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={rowKey(row)}>
                {columns.map((column) => (
                  <td key={column.id} data-align={column.align}>
                    {column.cell(row)}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
