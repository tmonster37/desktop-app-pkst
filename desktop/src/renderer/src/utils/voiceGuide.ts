const VOICE_STORAGE_KEY = 'main-parking:voice-guide-enabled'
const DEFAULT_COOLDOWN_MS = 4000
const lastSpokenByKey = new Map<string, number>()

export function formatPlateForSpeech(plate: string | null | undefined): string {
  if (!plate) return ''
  const cleaned = plate.trim().toUpperCase().replace(/[.\s-]/g, '')
  const match = cleaned.match(/^([0-9]{2})([A-Z][A-Z0-9]??)([0-9]{4,5})$/)
  if (!match) return cleaned.split('').join(' ')
  const [, area, series, digits] = match
  return `${area} ${series.split('').join(' ')}, ${digits.split('').join(' ')}`
}

export function isVoiceSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.SpeechSynthesisUtterance === 'function'
  )
}

export function readVoiceEnabled(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(VOICE_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function writeVoiceEnabled(enabled: boolean): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(VOICE_STORAGE_KEY, enabled ? '1' : '0')
    }
  } catch {
    // Ignore storage quota or private mode errors.
  }
}

export function stopVoice(): void {
  if (!isVoiceSupported()) return
  try {
    window.speechSynthesis.cancel()
  } catch {
    // Ignore cancellation errors on headless environments.
  }
}

export function resetVoiceDeduplication(): void {
  lastSpokenByKey.clear()
}

export function speakVietnamese(
  text: string,
  options?: { dedupeKey?: string; cooldownMs?: number; interrupt?: boolean; nowMs?: number }
): boolean {
  const message = text.trim()
  if (!message || !isVoiceSupported()) return false

  const now = options?.nowMs ?? Date.now()
  const cooldown = options?.cooldownMs ?? DEFAULT_COOLDOWN_MS
  if (options?.dedupeKey) {
    const prev = lastSpokenByKey.get(options.dedupeKey)
    if (prev !== undefined && now - prev < cooldown) return false
    lastSpokenByKey.set(options.dedupeKey, now)
  }

  try {
    const synth = window.speechSynthesis
    if (options?.interrupt !== false) synth.cancel()
    const utterance = new window.SpeechSynthesisUtterance(message)
    utterance.lang = 'vi-VN'
    utterance.rate = 0.98
    const voices = synth.getVoices()
    const viVoice =
      voices.find((v) => v.lang.toLowerCase() === 'vi-vn') ??
      voices.find((v) => v.lang.toLowerCase().startsWith('vi'))
    if (viVoice) utterance.voice = viVoice
    synth.speak(utterance)
    return true
  } catch {
    return false
  }
}
