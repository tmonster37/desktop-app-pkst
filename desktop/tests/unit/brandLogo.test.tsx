import { describe, expect, it, afterEach } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { BrandLogo } from '../../src/renderer/src/components/BrandLogo'
import { StartupScreen } from '../../src/renderer/src/components/StartupScreen'

describe('BrandLogo', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-theme')
  })

  it('renders all 5 variants with expected wordmark duplication rules', () => {
    const { rerender, container } = render(<BrandLogo variant="horizontal" size="md" />)
    let img = container.querySelector('img')!
    expect(img).toBeTruthy()
    expect(img.getAttribute('alt')).toBe('MAIN Smart Parking')
    expect(container.querySelector('.brand-wordmark')).toBeNull()

    rerender(<BrandLogo variant="monochrome" size="md" />)
    img = container.querySelector('img')!
    expect(img.getAttribute('alt')).toBe('MAIN Smart Parking')
    expect(container.querySelector('.brand-wordmark')).toBeNull()

    rerender(<BrandLogo variant="symbol" size="lg" showText />)
    img = container.querySelector('img')!
    expect(img.getAttribute('alt')).toBe('')
    expect(img.getAttribute('aria-hidden')).toBe('true')
    expect(container.querySelector('.brand-wordmark strong')?.textContent).toBe('MAIN')
    expect(container.querySelector('.brand-wordmark small')?.textContent).toBe('Smart Parking')

    rerender(<BrandLogo variant="app-icon" size="sm" showText={false} />)
    img = container.querySelector('img')!
    expect(img.getAttribute('alt')).toBe('MAIN Smart Parking')
    expect(container.querySelector('.brand-wordmark')).toBeNull()

    rerender(<BrandLogo variant="full" size="sm" />)
    img = container.querySelector('img')!
    expect(img.getAttribute('alt')).toBe('')
    expect(container.querySelector('.brand-wordmark')).not.toBeNull()
  })

  it('switches asset variant automatically when document data-theme changes', async () => {
    document.documentElement.setAttribute('data-theme', 'light')
    const { container } = render(<BrandLogo variant="horizontal" theme="auto" size="md" />)
    const img = container.querySelector('img')!
    const lightSrc = img.getAttribute('src')
    expect(container.querySelector('.brand-logo')?.getAttribute('data-tone')).toBe('light')

    await act(async () => {
      document.documentElement.setAttribute('data-theme', 'dark')
      await Promise.resolve()
    })
    const darkSrc = img.getAttribute('src')
    expect(container.querySelector('.brand-logo')?.getAttribute('data-tone')).toBe('dark')
    expect(darkSrc).not.toBe(lightSrc)
  })

  it('renders custom width preserving horizontal aspect ratio', () => {
    const { container } = render(<BrandLogo variant="horizontal" size="custom" width={172} />)
    const img = container.querySelector('img')!
    expect(Number(img.getAttribute('width'))).toBe(172)
    expect(Number(img.getAttribute('height'))).toBe(Math.round((172 * 202) / 722))
  })
})

describe('StartupScreen', () => {
  it('displays app icon, brand name, and loading status', () => {
    render(<StartupScreen />)
    expect(screen.getByRole('status')).toBeInTheDocument()
    expect(screen.getByText('MAIN')).toBeInTheDocument()
    expect(screen.getByText('Smart Parking')).toBeInTheDocument()
    expect(screen.getByText(/Đang kiểm tra phiên đăng nhập/i)).toBeInTheDocument()
  })
})
