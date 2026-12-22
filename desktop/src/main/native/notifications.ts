import type { NativeNotificationRequest, NotificationCategory } from '../../shared/nativeTypes'
import { redactLogText, type ApplicationLogger } from './logger'
import type { NativePreferencesService } from './preferences'

const DEFAULT_COOLDOWN_MS = 60_000

export class NotificationDeduper {
  private readonly lastSent = new Map<string, number>()

  shouldSend(key: string, cooldownMs: number, now = Date.now()): boolean {
    if (cooldownMs <= 0) return true
    const previous = this.lastSent.get(key)
    if (previous !== undefined && now - previous < cooldownMs) {
      return false
    }
    this.lastSent.set(key, now)
    if (this.lastSent.size > 100) {
      const oldestKey = this.lastSent.keys().next().value
      if (oldestKey !== undefined) this.lastSent.delete(oldestKey)
    }
    return true
  }
}

export function isCategoryEnabled(
  prefs: ReturnType<NativePreferencesService['getPreferences']>,
  category: NotificationCategory
): boolean {
  if (!prefs.notificationsEnabled) return false
  switch (category) {
    case 'backend':
      return prefs.notifyBackend
    case 'device':
      return prefs.notifyDevices
    case 'capacity':
      return prefs.notifyCapacity
    case 'rfid':
      return prefs.notifyRfid
    case 'test':
      return true
  }
}

export class NotificationService {
  private readonly prefs: NativePreferencesService
  private readonly logger: ApplicationLogger
  private readonly deduper = new NotificationDeduper()
  private readonly onNavigate: (route: string) => void

  constructor(
    prefs: NativePreferencesService,
    logger: ApplicationLogger,
    onNavigate: (route: string) => void,
    private readonly icon?: string
  ) {
    this.prefs = prefs
    this.logger = logger
    this.onNavigate = onNavigate
  }

  async send(request: NativeNotificationRequest): Promise<boolean> {
    const currentPrefs = this.prefs.getPreferences()
    if (!isCategoryEnabled(currentPrefs, request.category)) {
      return false
    }

    const cooldownMs =
      request.category === 'test' ? 0 : (request.cooldownMs ?? DEFAULT_COOLDOWN_MS)
    const key = request.dedupeKey ?? `${request.category}:${request.title}`
    if (!this.deduper.shouldSend(key, cooldownMs)) {
      return false
    }

    try {
      const { Notification } = await import('electron')
      if (!Notification.isSupported()) {
        this.logger.warn('notifications', 'OS notifications are not supported')
        return false
      }

      const notification = new Notification({
        icon: this.icon,
        title: redactLogText(request.title).slice(0, 120),
        body: redactLogText(request.body).slice(0, 300)
      })
      notification.on('click', () => {
        if (request.route) {
          this.onNavigate(request.route)
        } else {
          this.onNavigate('/dashboard')
        }
      })
      notification.show()
      return true
    } catch (error) {
      this.logger.error('notifications', `Notification failed: ${String(error)}`)
      return false
    }
  }
}
