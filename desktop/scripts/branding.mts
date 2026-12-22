import { createRequire } from 'node:module'
import { mkdir, writeFile } from 'node:fs/promises'

const sharp = createRequire(new URL('../../frontend/package.json', import.meta.url))('sharp')

const clamp = (value: number, min = 0, max = 255): number =>
  value < min ? min : value > max ? max : value

/**
 * Unmatte a logo cropped from a pure-white background using per-hue red-channel
 * foreground estimation. Eliminates white JPEG fringes on Dark Mode surfaces.
 */
function unmatteFromWhite(
  rgb: Buffer,
  width: number,
  height: number,
  channels: number
): Buffer {
  const out = Buffer.alloc(width * height * 4)
  for (let i = 0; i < width * height; i++) {
    const si = i * channels
    const di = i * 4
    const r = rgb[si]
    const g = rgb[si + 1]
    const b = rgb[si + 2]

    // Ignore near-white JPEG background noise and chroma ringing
    const minC = Math.min(r, g, b)
    if (minC >= 238 && Math.max(r, g, b) >= 243) {
      continue
    }

    // Choose representative foreground R for each brand color family
    const grDiff = g - r
    const brDiff = b - r
    let fgR = 30 // Graphite #1E293B
    if (grDiff > 70 && brDiff > 55) {
      fgR = 45 // Turquoise #2DD4BF
    } else if (grDiff > 22) {
      fgR = 15 // Deep Teal #0F766E
    }

    let alpha = (255 - r) / (255 - fgR)
    // Suppress faint JPEG ringing specks and solidify opaque core pixels
    if (alpha < 0.09) {
      continue
    }
    if (alpha > 0.94) {
      alpha = 1
    } else {
      alpha = (alpha - 0.09) / (0.94 - 0.09)
    }
    alpha = Math.min(1, Math.max(0, alpha))

    // Color decontamination against white (255, 255, 255)
    const fr = Math.round(clamp((r - (1 - alpha) * 255) / alpha))
    const fg = Math.round(clamp((g - (1 - alpha) * 255) / alpha))
    const fb = Math.round(clamp((b - (1 - alpha) * 255) / alpha))

    out[di] = fr
    out[di + 1] = fg
    out[di + 2] = fb
    out[di + 3] = Math.round(alpha * 255)
  }
  return out
}

function recolorRgba(
  src: Buffer,
  width: number,
  height: number,
  predicate: (x: number, y: number, r: number, g: number, b: number, a: number) => [number, number, number] | null
): Buffer {
  const out = Buffer.from(src)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const a = out[i + 3]
      if (a === 0) continue
      const mapped = predicate(x, y, out[i], out[i + 1], out[i + 2], a)
      if (mapped) {
        out[i] = mapped[0]
        out[i + 1] = mapped[1]
        out[i + 2] = mapped[2]
      }
    }
  }
  return out
}

await mkdir('resources/branding', { recursive: true })
await mkdir('resources/icons', { recursive: true })
await mkdir('build', { recursive: true })

// 1. Horizontal Logo, Symbol & Monochrome variants from Concept 1 (top-left of approved sheet)
const crop = { left: 156, top: 525, width: 722, height: 202 }
const rawConcept = await sharp('resources/branding/original/logo-concepts-sheet.jpg')
  .extract(crop)
  .raw()
  .toBuffer({ resolveWithObject: true })

const horizontalLightRgba = unmatteFromWhite(
  rawConcept.data,
  rawConcept.info.width,
  rawConcept.info.height,
  rawConcept.info.channels
)

// Wordmark starts cleanly around x=365 inside the 722px crop; symbol ends at x=317
const WORDMARK_SPLIT_X = 340

const horizontalDarkRgba = recolorRgba(
  horizontalLightRgba,
  rawConcept.info.width,
  rawConcept.info.height,
  (x) => (x >= WORDMARK_SPLIT_X ? [0xf0, 0xf7, 0xf7] : null)
)

const monoDarkRgba = recolorRgba(
  horizontalLightRgba,
  rawConcept.info.width,
  rawConcept.info.height,
  () => [0x17, 0x2b, 0x2d]
)

const monoLightRgba = recolorRgba(
  horizontalLightRgba,
  rawConcept.info.width,
  rawConcept.info.height,
  () => [0xf0, 0xf7, 0xf7]
)

const rgbaOpts = {
  raw: {
    width: rawConcept.info.width,
    height: rawConcept.info.height,
    channels: 4 as const
  }
}

await sharp(horizontalLightRgba, rgbaOpts).png().toFile('resources/branding/logo-horizontal-light.png')
await sharp(horizontalDarkRgba, rgbaOpts).png().toFile('resources/branding/logo-horizontal-dark.png')
await sharp(monoDarkRgba, rgbaOpts).png().toFile('resources/branding/logo-monochrome-dark.png')
await sharp(monoLightRgba, rgbaOpts).png().toFile('resources/branding/logo-monochrome-light.png')

// Standalone MP symbol (trimmed with balanced padding from x: 0..326 inside crop)
await sharp(horizontalLightRgba, rgbaOpts)
  .extract({ left: 0, top: 0, width: 326, height: 202 })
  .png()
  .toFile('resources/branding/logo-symbol.png')

// 2. App Icon & Multi-resolution Windows ICO / macOS ICNS from official MP squircle
const rawAppIcon = await sharp('resources/branding/original/app-icon-source.png')
  .extract({ left: 256, top: 267, width: 1488, height: 1488 })
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true })

// Remove stray faint pixels in transparent outer corners
for (let i = 0; i < rawAppIcon.info.width * rawAppIcon.info.height; i++) {
  const di = i * 4
  const r = rawAppIcon.data[di]
  const g = rawAppIcon.data[di + 1]
  const b = rawAppIcon.data[di + 2]
  const a = rawAppIcon.data[di + 3]
  if (a < 24 || (a < 220 && r > 235 && g > 235 && b > 235)) {
    rawAppIcon.data[di] = 0
    rawAppIcon.data[di + 1] = 0
    rawAppIcon.data[di + 2] = 0
    rawAppIcon.data[di + 3] = 0
  }
}

const cleanAppIconBuffer = await sharp(rawAppIcon.data, {
  raw: {
    width: rawAppIcon.info.width,
    height: rawAppIcon.info.height,
    channels: 4
  }
})
  .png()
  .toBuffer()

// Slightly padded version for Splash / Explorer / large icons
const paddedAppIcon = await sharp(cleanAppIconBuffer)
  .resize(976, 976, { kernel: 'lanczos3' })
  .extend({
    top: 24,
    bottom: 24,
    left: 24,
    right: 24,
    background: { r: 0, g: 0, b: 0, alpha: 0 }
  })
  .png()
  .toBuffer()

await writeFile('resources/branding/app-icon.png', paddedAppIcon)

// Tight squircle for crisp small sizes (16..32px + tray)
const tightSizes = new Set([16, 20, 24, 32])
const allSizes = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256, 512, 1024]
const generated = new Map<number, Buffer>()

for (const size of allSizes) {
  const source = tightSizes.has(size) ? cleanAppIconBuffer : paddedAppIcon
  const png = await sharp(source).resize(size, size, { kernel: 'lanczos3' }).png().toBuffer()
  await writeFile(`resources/icons/icon-${size}.png`, png)
  generated.set(size, png)
}

await writeFile('resources/icons/tray-icon.png', generated.get(32)!)
await writeFile('resources/icon.png', generated.get(512)!)
await writeFile('build/icon.png', generated.get(1024)!)

// Multi-resolution ICO (required frames: 16, 24, 32, 48, 64, 128, 256)
const icoSizes = [16, 24, 32, 48, 64, 128, 256]
const icoFrames = icoSizes.map((s) => generated.get(s)!)
const directory = Buffer.alloc(6 + icoFrames.length * 16)
directory.writeUInt16LE(0, 0) // reserved
directory.writeUInt16LE(1, 2) // type: ICO
directory.writeUInt16LE(icoFrames.length, 4)
let offset = directory.length
icoFrames.forEach((frame, i) => {
  const pos = 6 + i * 16
  directory[pos] = icoSizes[i] % 256
  directory[pos + 1] = icoSizes[i] % 256
  directory[pos + 2] = 0
  directory[pos + 3] = 0
  directory.writeUInt16LE(1, pos + 4) // color planes
  directory.writeUInt16LE(32, pos + 6) // bits per pixel
  directory.writeUInt32LE(frame.length, pos + 8)
  directory.writeUInt32LE(offset, pos + 12)
  offset += frame.length
})
const icoBuffer = Buffer.concat([directory, ...icoFrames])
await writeFile('build/icon.ico', icoBuffer)
await writeFile('build/installerIcon.ico', icoBuffer)
await writeFile('build/uninstallerIcon.ico', icoBuffer)

// macOS ICNS
function chunk(type: string, data: Buffer): Buffer {
  const head = Buffer.alloc(8)
  head.write(type)
  head.writeUInt32BE(data.length + 8, 4)
  return Buffer.concat([head, data])
}
const icnsMap: Array<[string, number]> = [
  ['icp4', 16],
  ['icp5', 32],
  ['icp6', 64],
  ['ic07', 128],
  ['ic08', 256],
  ['ic09', 512],
  ['ic10', 1024]
]
await writeFile(
  'build/icon.icns',
  chunk('icns', Buffer.concat(icnsMap.map(([type, size]) => chunk(type, generated.get(size)!))))
)

console.log('Generated brand kit successfully.')
console.log('Horizontal size:', rawConcept.info.width, 'x', rawConcept.info.height)
console.log('ICO frames:', icoSizes.join(', '))
