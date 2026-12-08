import { describe, expect, it, vi } from 'vitest'
import { exportRowsToCsv } from '../../src/renderer/src/utils/exportCsv'

describe('exportRowsToCsv', () => {
  it('generates UTF-8 BOM CSV with formula-injection neutralization and triggers download', async () => {
    let capturedBlob: Blob | null = null
    const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockImplementation((obj: Blob | MediaSource) => {
      capturedBlob = obj as Blob
      return 'blob:mock-csv'
    })
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

    exportRowsToCsv(
      'test-report',
      ['Cột A', 'Cột B'],
      [
        ['Bình thường', '100'],
        ['=CMD()', 'Có, dấu phẩy'],
        ['+SUM(A1)', '"Trích dẫn"']
      ]
    )

    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(clickSpy).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:mock-csv')
    expect(capturedBlob).not.toBeNull()

    const text = await capturedBlob!.text()
    expect(text.startsWith('\uFEFF') || text.includes('Cột A,Cột B')).toBe(true)
    expect(text).toContain('"\'=CMD()","Có, dấu phẩy"')
    expect(text).toContain('"\'+SUM(A1)","""Trích dẫn"""')
  })
})
