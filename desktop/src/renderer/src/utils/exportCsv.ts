import type { CsvCell, CsvExportResult } from '../../../shared/nativeTypes'

function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  const sanitized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  const needsQuotes = /[",\r\n]/.test(sanitized)
  if (!needsQuotes && sanitized === str) return str
  return `"${sanitized.replaceAll('"', '""')}"`
}

export async function exportRowsToCsv(
  filename: string,
  headers: string[],
  rows: CsvCell[][]
): Promise<CsvExportResult> {
  const safeFilename = filename.endsWith('.csv') ? filename : `${filename}.csv`
  const nativeExport = window.parkingDesktop?.native?.exportCsv
  if (nativeExport) {
    return nativeExport({
      defaultFilename: safeFilename,
      headers,
      rows
    })
  }

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(','))
  ]
  const csvContent = '\uFEFF' + lines.join('\r\n')
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = safeFilename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
  return { status: 'saved', filePath: safeFilename }
}
