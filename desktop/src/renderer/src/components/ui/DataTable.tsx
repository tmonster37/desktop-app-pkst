import type { Key, ReactNode } from 'react'
import { Skeleton } from './Extras'
import { EmptyState, ErrorState } from './Display'

export type Column<T> = {
  id: string
  header: ReactNode
  cell: (row: T) => ReactNode
  align?: 'start' | 'end'
}

export type TableState =
  { kind: 'ready' } | { kind: 'loading' } | { kind: 'error'; message?: string; retry?: () => void }

const INTERACTIVE_SELECTOR = 'button, a, input, select, textarea, label, [role="button"]'

export function DataTable<T>({
  caption,
  columns,
  rows,
  rowKey,
  state = { kind: 'ready' },
  empty,
  selectedKey,
  onRowSelect
}: {
  caption: string
  columns: readonly Column<T>[]
  rows: readonly T[]
  rowKey: (row: T) => Key
  state?: TableState
  empty?: ReactNode
  selectedKey?: Key | null
  onRowSelect?: (row: T) => void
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
          {state.kind === 'loading' ? (
            [0, 1, 2].map((row) => (
              <tr key={row} aria-hidden="true">
                {columns.map((column) => (
                  <td key={column.id}>
                    <div className="ds-table-skeleton">
                      <Skeleton />
                    </div>
                  </td>
                ))}
              </tr>
            ))
          ) : state.kind === 'error' || rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length}>
                {state.kind === 'error' ? (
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
            rows.map((row) => {
              const key = rowKey(row)
              const isSelected = selectedKey !== undefined && selectedKey !== null && key === selectedKey
              return (
                <tr
                  key={key}
                  data-row-id={String(key)}
                  data-selected={isSelected ? 'true' : undefined}
                  className={onRowSelect ? 'ds-row-selectable' : undefined}
                  tabIndex={onRowSelect ? 0 : undefined}
                  aria-selected={onRowSelect ? isSelected : undefined}
                  onClick={
                    onRowSelect
                      ? (event) => {
                          if ((event.target as HTMLElement | null)?.closest(INTERACTIVE_SELECTOR)) {
                            return
                          }
                          onRowSelect(row)
                        }
                      : undefined
                  }
                  onKeyDown={
                    onRowSelect
                      ? (event) => {
                          if ((event.target as HTMLElement | null) !== event.currentTarget) return
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            onRowSelect(row)
                          }
                        }
                      : undefined
                  }
                >
                  {columns.map((column) => (
                    <td key={column.id} data-align={column.align}>
                      {column.cell(row)}
                    </td>
                  ))}
                </tr>
              )
            })
          )}
        </tbody>
      </table>
    </div>
  )
}
