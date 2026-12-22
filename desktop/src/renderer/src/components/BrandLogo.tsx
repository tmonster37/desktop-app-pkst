import { useEffect, useState } from 'react'
import horizontalLight from '../../../../resources/branding/logo-horizontal-light.png'
import horizontalDark from '../../../../resources/branding/logo-horizontal-dark.png'
import logoSymbol from '../../../../resources/branding/logo-symbol.png'
import appIcon from '../../../../resources/branding/app-icon.png'
import monochromeDark from '../../../../resources/branding/logo-monochrome-dark.png'
import monochromeLight from '../../../../resources/branding/logo-monochrome-light.png'
import './brand.css'

const HORIZONTAL_RATIO = 722 / 202
const SYMBOL_RATIO = 326 / 202

const ICON_SIZES = {
  xs: 22,
  sm: 36,
  md: 56,
  lg: 80,
  xl: 112,
  '2xl': 128
} as const

const HORIZONTAL_WIDTHS = {
  xs: 120,
  sm: 156,
  md: 196,
  lg: 228,
  xl: 260,
  '2xl': 296
} as const

const SYMBOL_WIDTHS = {
  xs: 32,
  sm: 48,
  md: 64,
  lg: 80,
  xl: 112,
  '2xl': 128
} as const

export type BrandLogoVariant = 'full' | 'horizontal' | 'symbol' | 'app-icon' | 'monochrome'
export type BrandLogoSize = keyof typeof ICON_SIZES | 'custom'
export type BrandLogoTheme = 'light' | 'dark' | 'auto'

interface BrandLogoProps {
  variant?: BrandLogoVariant
  size?: BrandLogoSize
  theme?: BrandLogoTheme
  showText?: boolean
  width?: number
  height?: number
  className?: string
  alt?: string
}

function readDocumentTheme(): 'light' | 'dark' {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'
}

function useResolvedBrandTheme(theme: BrandLogoTheme): 'light' | 'dark' {
  const [docTheme, setDocTheme] = useState<'light' | 'dark'>(readDocumentTheme)

  useEffect(() => {
    if (theme !== 'auto' || typeof document === 'undefined') return
    const sync = (): void => setDocTheme(readDocumentTheme())
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme']
    })
    return () => observer.disconnect()
  }, [theme])

  return theme === 'auto' ? docTheme : theme
}

function computeDimensions(
  variant: BrandLogoVariant,
  size: BrandLogoSize,
  customWidth?: number,
  customHeight?: number
): { width: number; height: number } {
  const isHorizontal = variant === 'horizontal' || variant === 'monochrome'
  const isSymbol = variant === 'symbol'
  const ratio = isHorizontal ? HORIZONTAL_RATIO : isSymbol ? SYMBOL_RATIO : 1

  if (size === 'custom') {
    if (customWidth !== undefined && customHeight !== undefined) {
      return { width: customWidth, height: customHeight }
    }
    if (customWidth !== undefined) {
      return { width: customWidth, height: Math.round(customWidth / ratio) }
    }
    if (customHeight !== undefined) {
      return { width: Math.round(customHeight * ratio), height: customHeight }
    }
  }

  const presetKey = size === 'custom' ? 'sm' : size
  if (isHorizontal) {
    const w = HORIZONTAL_WIDTHS[presetKey]
    return { width: w, height: Math.round(w / HORIZONTAL_RATIO) }
  }
  if (isSymbol) {
    const w = SYMBOL_WIDTHS[presetKey]
    return { width: w, height: Math.round(w / SYMBOL_RATIO) }
  }
  const side = ICON_SIZES[presetKey]
  return { width: side, height: side }
}

export function BrandLogo({
  variant = 'full',
  size = 'sm',
  theme = 'auto',
  showText,
  width,
  height,
  className = '',
  alt = 'MAIN Smart Parking'
}: BrandLogoProps): React.JSX.Element {
  const resolvedTheme = useResolvedBrandTheme(theme)
  const imageContainsWordmark = variant === 'horizontal' || variant === 'monochrome'
  const defaultShowText = variant === 'full'
  const renderText = !imageContainsWordmark && (showText ?? defaultShowText)

  let src: string
  if (variant === 'horizontal') {
    src = resolvedTheme === 'dark' ? horizontalDark : horizontalLight
  } else if (variant === 'monochrome') {
    src = resolvedTheme === 'dark' ? monochromeLight : monochromeDark
  } else if (variant === 'symbol') {
    src = logoSymbol
  } else {
    src = appIcon
  }

  const dims = computeDimensions(variant, size, width, height)
  const imgAlt = renderText ? '' : alt

  return (
    <span
      className={`brand-logo ${className}`.trim()}
      data-variant={variant}
      data-tone={resolvedTheme}
      data-size={size}
      data-has-text={renderText ? 'true' : 'false'}
    >
      <img
        src={src}
        width={dims.width}
        height={dims.height}
        alt={imgAlt}
        aria-hidden={renderText ? true : undefined}
        draggable={false}
      />
      {renderText && (
        <span className="brand-wordmark">
          <strong>MAIN</strong>
          <small>Smart Parking</small>
        </span>
      )}
    </span>
  )
}
