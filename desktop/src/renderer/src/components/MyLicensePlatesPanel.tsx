import { useState, type FormEvent } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { CarFront, Plus, RotateCcw, Trash2 } from 'lucide-react'
import type { LicensePlateList } from '../../../shared/apiContracts'
import { isLicensePlate, normalizeLicensePlate } from '../../../shared/authContract'
import {
  ApiRequestError,
  managementRead,
  managementWrite,
  unconfirmedWriteMessage
} from '../api/services'
import { Button, Input } from './ui/Controls'
import { Badge, EmptyState } from './ui/Display'

export function MyLicensePlatesPanel({
  onNotify
}: {
  onNotify?: (message: string) => void
}): React.JSX.Element {
  const [search, setSearch] = useState('')
  const [newPlate, setNewPlate] = useState('')
  const [plateError, setPlateError] = useState('')
  const [busy, setBusy] = useState(false)
  const client = useQueryClient()

  const trimmedSearch = search.trim()
  const plates = useQuery({
    queryKey: ['management', 'myLicensePlates', trimmedSearch],
    queryFn: ({ signal }) =>
      managementRead<LicensePlateList>(
        'myLicensePlates',
        trimmedSearch ? { search: trimmedSearch } : {},
        signal
      ),
    retry: false
  })

  const items = plates.data?.items ?? []
  const hasActiveCard = Boolean(plates.data?.hasActiveCard)
  const totalCount = plates.data?.totalCount ?? (trimmedSearch ? items.length + 1 : items.length)
  const cannotDeleteLastPlate = hasActiveCard && totalCount <= 1

  async function handleAdd(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault()
    if (busy) return
    const normalized = normalizeLicensePlate(newPlate)
    if (!isLicensePlate(normalized)) {
      setPlateError('Biển số xe phải đúng định dạng ví dụ: 30A-256.34')
      return
    }
    setPlateError('')
    setBusy(true)
    try {
      await managementWrite('addLicensePlate', { plateNumber: normalized })
      setNewPlate('')
      await Promise.all([
        client.invalidateQueries({ queryKey: ['management', 'myLicensePlates'] }),
        client.invalidateQueries({ queryKey: ['api'] })
      ])
      onNotify?.(`Đã thêm biển số xe ${normalized}.`)
    } catch (error) {
      const code = error instanceof ApiRequestError ? error.details.code : undefined
      const msg =
        code === 'LICENSE_PLATE_EXISTS'
          ? 'Biển số xe này đã tồn tại trong tài khoản của bạn.'
          : (unconfirmedWriteMessage(error) ?? 'Không thêm được biển số xe.')
      setPlateError(msg)
      onNotify?.(msg)
    } finally {
      setBusy(false)
    }
  }

  async function handleDelete(id: string, plateNumber: string): Promise<void> {
    if (busy) return
    setBusy(true)
    try {
      await managementWrite('deleteLicensePlate', { id })
      await Promise.all([
        client.invalidateQueries({ queryKey: ['management', 'myLicensePlates'] }),
        client.invalidateQueries({ queryKey: ['api'] })
      ])
      onNotify?.(`Đã xóa biển số xe ${plateNumber}.`)
    } catch (error) {
      const code = error instanceof ApiRequestError ? error.details.code : undefined
      const msg =
        code === 'ACTIVE_CARD_REQUIRES_LICENSE_PLATE'
          ? 'Thẻ vẫn còn thời hạn nên danh sách biển số xe không được để trống (cần ít nhất 1 biển số xe).'
          : (unconfirmedWriteMessage(error) ?? 'Không xóa được biển số xe.')
      onNotify?.(msg)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="ws-panel" aria-label="Biển số xe của tôi">
      <div className="ws-toolbar" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h2 style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: '1rem' }}>
            <CarFront size={17} aria-hidden="true" />
            Biển số xe của tôi
          </h2>
          <p className="ds-hint" style={{ margin: '4px 0 0' }}>
            Tìm kiếm và quản lý các biển số xe gắn với tài khoản của bạn.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <Input
            label="Tìm kiếm biển số xe"
            value={search}
            maxLength={50}
            placeholder="VD: 30A-123.45…"
            onChange={(e) => setSearch(e.target.value)}
          />
          {trimmedSearch && (
            <Button
              variant="ghost"
              size="sm"
              icon={<RotateCcw size={14} />}
              onClick={() => setSearch('')}
            >
              Xóa tìm kiếm
            </Button>
          )}
        </div>
      </div>

      <form
        onSubmit={(e) => void handleAdd(e)}
        style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap', marginTop: 12 }}
      >
        <Input
          label="Thêm biển số xe"
          value={newPlate}
          maxLength={20}
          placeholder="VD: 30A-256.34"
          error={plateError || undefined}
          onChange={(e) => {
            setNewPlate(e.target.value)
            if (plateError) setPlateError('')
          }}
        />
        <Button type="submit" size="sm" variant="outline" loading={busy} icon={<Plus size={14} />}>
          Thêm biển số
        </Button>
      </form>

      <div style={{ marginTop: 14 }}>
        {plates.isPending ? (
          <p className="ds-hint">Đang tải danh sách biển số xe…</p>
        ) : plates.isError ? (
          <div className="ds-banner" data-tone="danger" role="alert">
            <span>Không tải được danh sách biển số xe.</span>
            <Button size="sm" variant="outline" onClick={() => void plates.refetch()}>
              Thử lại
            </Button>
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            title={
              trimmedSearch
                ? `Không tìm thấy biển số xe khớp "${trimmedSearch}"`
                : 'Bạn chưa đăng ký biển số xe nào'
            }
            action={
              trimmedSearch ? (
                <Button variant="outline" size="sm" onClick={() => setSearch('')}>
                  Xóa tìm kiếm
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div style={{ display: 'grid', gap: 10 }}>
            {hasActiveCard && (
              <p className="ds-hint" style={{ margin: 0 }}>
                Thẻ của bạn vẫn còn thời hạn nên danh sách biển số xe phải có ít nhất 1 biển số.
              </p>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {items.map((item) => (
                <Badge key={item.id} tone="info">
                  <span
                    className="ws-mono"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <span>{item.plateNumber}</span>
                    <button
                      type="button"
                      aria-label={`Xóa biển số ${item.plateNumber}`}
                      title={
                        cannotDeleteLastPlate
                          ? 'Thẻ vẫn còn thời hạn nên không thể xóa hết biển số xe'
                          : `Xóa biển số ${item.plateNumber}`
                      }
                      disabled={busy || cannotDeleteLastPlate}
                      onClick={() => void handleDelete(item.id, item.plateNumber)}
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'inherit',
                        cursor: cannotDeleteLastPlate ? 'not-allowed' : 'pointer',
                        opacity: cannotDeleteLastPlate ? 0.4 : 1,
                        padding: 0,
                        display: 'inline-flex'
                      }}
                    >
                      <Trash2 size={12} aria-hidden="true" />
                    </button>
                  </span>
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
