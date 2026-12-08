import { writeFile } from 'node:fs/promises'
import { basename } from 'node:path'
import type { BrowserWindow } from 'electron'
import type { CsvCell, CsvExportRequest, CsvExportResult } from '../../shared/nativeTypes'
import type { ApplicationLogger } from './logger'

export function escapeCsvCell(value: CsvCell): string {
  if (value === null || value === undefined) return ''
  const str = String(value)
  const sanitized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str
  const needsQuotes = /[",\r\n]/.test(sanitized)
  if (!needsQuotes && sanitized === str) return str
  return `"${sanitized.replaceAll('"', '""')}"`
}

export function buildCsvContent(headers: string[], rows: CsvCell[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(','))
  ]
  return '\uFEFF' + lines.join('\r\n')
}

export function sanitizeCsvFilename(name: string): string {
  const noControl = Array.from(basename(name), (ch) => (ch.charCodeAt(0) < 32 ? '-' : ch)).join('')
  const cleanBase = noControl
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/^\.+/, '')
    .trim()
  const safe = cleanBase || 'export'
  return safe.toLowerCase().endsWith('.csv') ? safe : `${safe}.csv`
}

export async function exportCsvWithDialog(
  parentWindow: BrowserWindow | null,
  request: CsvExportRequest,
  logger: ApplicationLogger
): Promise<CsvExportResult> {
  const filename = sanitizeCsvFilename(request.defaultFilename)
  try {
    const { dialog } = await import('electron')
    const saveOptions = {
      title: 'Lưu tập tin CSV',
      defaultPath: filename,
      filters: [{ name: 'CSV (UTF-8)', extensions: ['csv'] }]
    }
    const result = parentWindow
      ? await dialog.showSaveDialog(parentWindow, saveOptions)
      : await dialog.showSaveDialog(saveOptions)

    if (result.canceled || !result.filePath) {
      return { status: 'cancelled' }
    }

    const content = buildCsvContent(request.headers, request.rows)
    await writeFile(result.filePath, content, 'utf8')
    logger.info('export', `Exported ${request.rows.length} CSV rows`)
    return { status: 'saved', filePath: result.filePath }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Không thể ghi tập tin CSV'
    logger.error('export', `CSV export failed: ${message}`)
    return { status: 'error', message: 'Không thể lưu tập tin CSV. Kiểm tra quyền thư mục.' }
  }
}
