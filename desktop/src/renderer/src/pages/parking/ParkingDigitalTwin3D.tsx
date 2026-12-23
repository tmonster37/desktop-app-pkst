import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { Box, Eye, Layers, LogOut, RotateCcw } from 'lucide-react'
import type { RouteResult } from '../../utils/parkingNavigation'
import type { Slot } from './ParkingMap'
import { buildDigitalTwinSlots } from './digitalTwinModel'
import { Badge } from '../../components/ui/Display'
import { Button } from '../../components/ui/Controls'

function detectWebglAvailable(): boolean {
  try {
    if (typeof document === 'undefined') return false
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

type CameraPreset = 'overview' | 'top' | 'gate' | 'exit'

interface LotLayout {
  slotIds: string[]
  slotX: Record<string, number>
  bayPitch: number
  bayWidth: number
  rowSpan: number
  laneX: number
  boardWidth: number
  boardDepth: number
  presets: Record<
    CameraPreset,
    { pos: [number, number, number]; target: [number, number, number] }
  >
}

function computeLotLayout(rawSlotIds: string[]): LotLayout {
  const slotIds = rawSlotIds.length > 0 ? rawSlotIds : ['S1', 'S2', 'S3']
  const n = slotIds.length
  const bayPitch = n <= 4 ? 2.9 : 2.75
  const bayWidth = 2.45
  const rowSpan = (n - 1) * bayPitch + bayWidth
  const laneX = Math.max(6.6, rowSpan / 2 + 2.55)
  const boardWidth = laneX * 2 + 5.6
  const boardDepth = 14.0
  const slotX: Record<string, number> = {}
  const halfSpan = ((n - 1) * bayPitch) / 2
  for (let i = 0; i < n; i++) {
    slotX[slotIds[i]] = -halfSpan + i * bayPitch
  }
  const camScale = boardWidth / 18.8
  return {
    slotIds,
    slotX,
    bayPitch,
    bayWidth,
    rowSpan,
    laneX,
    boardWidth,
    boardDepth,
    presets: {
      overview: {
        pos: [0, 12.2 * Math.max(1, camScale * 0.94), 16.5 * Math.max(1, camScale * 0.98)],
        target: [0, 0.2, 0.4]
      },
      top: {
        pos: [0, 21.5 * Math.max(1, camScale), 0.01],
        target: [0, 0, -0.2]
      },
      gate: {
        pos: [laneX + 7.2, 4.6, 10.6],
        target: [laneX - 0.8, 1.25, 1.9]
      },
      exit: {
        pos: [-laneX - 7.2, 4.6, 10.6],
        target: [-laneX + 0.8, 1.25, 1.9]
      }
    }
  }
}

const STATE_COLORS: Record<Slot['state'], number> = {
  FREE: 0x16a34a,
  OCCUPIED: 0xdc2626,
  UNKNOWN: 0x64748b
}

const CAR_PALETTE = [
  0x2563eb, // Royal Blue
  0xdc2626, // Crimson Red
  0x059669, // Emerald Teal
  0xd97706, // Amber Gold
  0x4f46e5, // Indigo
  0x64748b // Slate Silver
]

interface LcdDisplayState {
  line1: string
  line2: string
  tone: 'normal' | 'full' | 'unknown'
}

function computeLcdState(slots: Slot[], stale: boolean): LcdDisplayState {
  const total = slots.length
  const hasUnknown = total === 0 || slots.some((s) => s.state === 'UNKNOWN')
  if (stale || hasUnknown) {
    return {
      line1: stale ? 'MAIN  [STALE]' : 'MAIN PARKING',
      line2: 'CHUA XAC DINH',
      tone: 'unknown'
    }
  }
  const free = slots.filter((s) => s.state === 'FREE').length
  if (free === 0) {
    return {
      line1: 'MAIN PARKING',
      line2: `BAI DAY 0/${total}`,
      tone: 'full'
    }
  }
  return {
    line1: 'MAIN PARKING',
    line2: `TRONG: ${free}/${total}`,
    tone: 'normal'
  }
}

function isDarkMode(): boolean {
  if (typeof document === 'undefined') return true
  const root = document.documentElement
  const attr = root.getAttribute('data-theme')
  if (attr === 'dark') return true
  if (attr === 'light') return false
  if (root.classList.contains('dark')) return true
  if (root.classList.contains('light')) return false
  return typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)
}

function drawLcdCanvas(canvas: HTMLCanvasElement, state: LcdDisplayState): void {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const w = canvas.width
  const h = canvas.height

  ctx.fillStyle = '#0f172a'
  ctx.fillRect(0, 0, w, h)

  const pad = 12
  const grad = ctx.createLinearGradient(0, pad, 0, h - pad)
  if (state.tone === 'full') {
    grad.addColorStop(0, '#1e3a8a')
    grad.addColorStop(1, '#1d4ed8')
  } else if (state.tone === 'unknown') {
    grad.addColorStop(0, '#1e3a5f')
    grad.addColorStop(1, '#334155')
  } else {
    grad.addColorStop(0, '#0b5394')
    grad.addColorStop(1, '#1976d2')
  }
  ctx.fillStyle = grad
  ctx.fillRect(pad, pad, w - pad * 2, h - pad * 2)

  ctx.strokeStyle = 'rgba(255,255,255,0.06)'
  ctx.lineWidth = 1
  for (let gx = pad; gx < w - pad; gx += 28) {
    ctx.beginPath()
    ctx.moveTo(gx, pad)
    ctx.lineTo(gx, h - pad)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(pad, h / 2)
  ctx.lineTo(w - pad, h / 2)
  ctx.stroke()

  ctx.fillStyle =
    state.tone === 'full' ? '#fef08a' : state.tone === 'unknown' ? '#fde68a' : '#e0f2fe'
  ctx.font = 'bold 42px "Consolas", "Courier New", monospace'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(state.line1, w / 2, h * 0.34)
  ctx.font = 'bold 44px "Consolas", "Courier New", monospace'
  ctx.fillText(state.line2, w / 2, h * 0.69)
}

function createSignTexture(
  text: string,
  bgColor: string,
  fgColor: string,
  borderColor?: string
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 192
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = bgColor
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    if (borderColor) {
      ctx.strokeStyle = borderColor
      ctx.lineWidth = 10
      ctx.strokeRect(5, 5, canvas.width - 10, canvas.height - 10)
    }
    ctx.fillStyle = fgColor
    ctx.font = 'bold 116px "Be Vietnam Pro", "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 4)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

function createLabelTexture(text: string, colorHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = colorHex
    ctx.font = 'bold 80px "Be Vietnam Pro", "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(text, canvas.width / 2, canvas.height / 2)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

function createArrowTexture(rotationRad: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128)
    ctx.save()
    ctx.translate(64, 64)
    ctx.rotate(rotationRad)
    ctx.fillStyle = 'rgba(248, 250, 252, 0.85)'
    ctx.beginPath()
    ctx.moveTo(0, -44)
    ctx.lineTo(30, -4)
    ctx.lineTo(12, -4)
    ctx.lineTo(12, 44)
    ctx.lineTo(-12, 44)
    ctx.lineTo(-12, -4)
    ctx.lineTo(-30, -4)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

function createRfidPadTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#0f6a63'
    ctx.fillRect(0, 0, 128, 160)
    ctx.strokeStyle = '#99f6e4'
    ctx.lineWidth = 5
    ctx.strokeRect(10, 10, 108, 140)
    for (const r of [14, 26, 38]) {
      ctx.beginPath()
      ctx.arc(64, 62, r, Math.PI * 0.2, Math.PI * 0.8, true)
      ctx.stroke()
    }
    ctx.fillStyle = '#e2e8f0'
    ctx.font = 'bold 22px "Segoe UI", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('RC522', 64, 128)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

function createHubTopTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 160
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#142024'
    ctx.fillRect(0, 0, 256, 160)
    ctx.strokeStyle = '#2dd4bf'
    ctx.lineWidth = 4
    ctx.strokeRect(10, 10, 236, 140)
    ctx.fillStyle = '#2dd4bf'
    ctx.font = 'bold 26px "Consolas", monospace'
    ctx.textAlign = 'center'
    ctx.fillText('ESP32', 128, 66)
    ctx.fillStyle = '#cbd5e1'
    ctx.font = '600 20px "Segoe UI", sans-serif'
    ctx.fillText('IoT CONTROL HUB', 128, 104)
  }
  const texture = new THREE.CanvasTexture(canvas)
  texture.needsUpdate = true
  return texture
}

function createCarMesh(bodyColor: number): THREE.Group {
  const car = new THREE.Group()
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    metalness: 0.45,
    roughness: 0.3
  })
  const cabinMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    metalness: 0.65,
    roughness: 0.18
  })
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x0b1120, roughness: 0.85 })
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfde047,
    emissiveIntensity: 0.85
  })
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: 0xef4444,
    emissiveIntensity: 0.75
  })

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.48, 2.96), bodyMat)
  chassis.position.y = 0.39
  chassis.castShadow = true
  chassis.receiveShadow = true
  car.add(chassis)

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.42, 1.56), cabinMat)
  cabin.position.set(0, 0.81, -0.14)
  cabin.castShadow = true
  car.add(cabin)

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 1.28), bodyMat)
  roof.position.set(0, 1.03, -0.16)
  car.add(roof)

  const hoodTrim = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.7), trimMat)
  hoodTrim.position.set(0, 0.64, 0.98)
  car.add(hoodTrim)

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.16, 16)
  wheelGeo.rotateZ(Math.PI / 2)
  const wheelPositions: Array<[number, number, number]> = [
    [-0.73, 0.24, 0.92],
    [0.73, 0.24, 0.92],
    [-0.73, 0.24, -0.92],
    [0.73, 0.24, -0.92]
  ]
  for (const [wx, wy, wz] of wheelPositions) {
    const wheel = new THREE.Mesh(wheelGeo, wheelMat)
    wheel.position.set(wx, wy, wz)
    car.add(wheel)
  }

  for (const lx of [-0.46, 0.46]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.12, 0.07), headMat)
    head.position.set(lx, 0.44, 1.48)
    car.add(head)
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.07), tailMat)
    tail.position.set(lx, 0.46, -1.48)
    car.add(tail)
  }

  return car
}

function createUltrasonicSensorPod(): { group: THREE.Group; ledMat: THREE.MeshStandardMaterial } {
  const group = new THREE.Group()
  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.34, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.45, metalness: 0.25 })
  )
  pcb.position.y = 0.28
  pcb.castShadow = true
  group.add(pcb)

  const stand = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.14, 0.26),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65 })
  )
  stand.position.y = 0.07
  group.add(stand)

  const cylMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.78, roughness: 0.22 })
  const meshMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 })
  const cylGeo = new THREE.CylinderGeometry(0.14, 0.14, 0.18, 16)
  cylGeo.rotateX(Math.PI / 2)
  const capGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.04, 16)
  capGeo.rotateX(Math.PI / 2)

  for (const cx of [-0.22, 0.22]) {
    const eye = new THREE.Mesh(cylGeo, cylMat)
    eye.position.set(cx, 0.28, -0.1)
    group.add(eye)
    const cap = new THREE.Mesh(capGeo, meshMat)
    cap.position.set(cx, 0.28, -0.19)
    group.add(cap)
  }

  const ledMat = new THREE.MeshStandardMaterial({
    color: STATE_COLORS.UNKNOWN,
    emissive: STATE_COLORS.UNKNOWN,
    emissiveIntensity: 1.0
  })
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), ledMat)
  led.position.set(0, 0.56, 0)
  group.add(led)

  return { group, ledMat }
}

function createPortalArch(options: {
  x: number
  isExit: boolean
  lcdMaterial?: THREE.MeshStandardMaterial
}): { group: THREE.Group; armPivot: THREE.Group } {
  const { x, isExit, lcdMaterial } = options
  const group = new THREE.Group()
  group.position.set(x, 0, 2.6)

  const foamMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.58 })
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 })
  const pillarGeo = new THREE.BoxGeometry(0.28, 3.0, 0.88)

  for (const px of [-1.52, 1.52]) {
    const pillar = new THREE.Mesh(pillarGeo, foamMat)
    pillar.position.set(px, 1.5, 0)
    pillar.castShadow = true
    pillar.receiveShadow = true
    group.add(pillar)

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.0), trimMat)
    plinth.position.set(px, 0.07, 0)
    group.add(plinth)
  }

  const header = new THREE.Mesh(new THREE.BoxGeometry(3.38, 1.15, 0.96), foamMat)
  header.position.set(0, 2.95, 0)
  header.castShadow = true
  header.receiveShadow = true
  group.add(header)

  if (isExit) {
    const exitTex = createSignTexture('EXIT', '#f8fafc', '#0f172a', '#cbd5e1')
    const exitMat = new THREE.MeshBasicMaterial({ map: exitTex })
    const frontSign = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 0.92), exitMat)
    frontSign.position.set(0, 2.95, 0.49)
    group.add(frontSign)
    const backSign = new THREE.Mesh(new THREE.PlaneGeometry(2.96, 0.92), exitMat)
    backSign.rotation.y = Math.PI
    backSign.position.set(0, 2.95, -0.49)
    group.add(backSign)
  } else {
    if (lcdMaterial) {
      const lcdFace = new THREE.Mesh(new THREE.PlaneGeometry(2.68, 0.78), lcdMaterial)
      lcdFace.position.set(0, 2.86, 0.49)
      group.add(lcdFace)
    }
    const entryTagTex = createSignTexture('ENTRY', '#0f766e', '#f0f7f7')
    const entryTagMat = new THREE.MeshBasicMaterial({ map: entryTagTex })
    const topTag = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.34), entryTagMat)
    topTag.position.set(0, 3.4, 0.495)
    group.add(topTag)
    const backSign = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.76), entryTagMat)
    backSign.rotation.y = Math.PI
    backSign.position.set(0, 2.95, -0.49)
    group.add(backSign)
  }

  const innerSign = isExit ? 1 : -1

  const rfidMat = new THREE.MeshStandardMaterial({
    map: createRfidPadTexture(),
    roughness: 0.45,
    metalness: 0.2
  })
  const rfidPad = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.08, 1.15), rfidMat)
  rfidPad.position.set(innerSign * 2.22, 0.05, 0.2)
  rfidPad.castShadow = true
  group.add(rfidPad)

  const rfidLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.06, 10, 10),
    new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.0 })
  )
  rfidLed.position.set(innerSign * 2.52, 0.12, -0.18)
  group.add(rfidLed)

  const irBoard = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.08, 0.56),
    new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.5 })
  )
  irBoard.position.set(innerSign * 1.98, 0.06, -0.68)
  group.add(irBoard)

  const irLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 1.5 })
  )
  irLed.position.set(innerSign * 1.98, 0.18, -0.68)
  group.add(irLed)

  const servoBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.52, 0.36),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.15 })
  )
  servoBody.position.set(innerSign * 1.32, 0.72, -0.18)
  servoBody.castShadow = true
  group.add(servoBody)

  const armPivot = new THREE.Group()
  armPivot.position.set(innerSign * 1.32, 0.92, -0.38)

  const barDir = -innerSign
  const barLen = 2.6
  const bar = new THREE.Mesh(
    new THREE.BoxGeometry(barLen, 0.12, 0.09),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 })
  )
  bar.position.set(barDir * (barLen / 2), 0, 0)
  bar.castShadow = true
  armPivot.add(bar)

  const stripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.13, 0.1),
    new THREE.MeshStandardMaterial({
      color: isExit ? 0xf59e0b : 0x0f766e,
      roughness: 0.35
    })
  )
  stripe.position.set(barDir * 2.05, 0, 0)
  armPivot.add(stripe)

  const hubCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.11, 0.11, 0.12, 12).rotateX(Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
  )
  armPivot.add(hubCap)

  group.add(armPivot)
  return { group, armPivot }
}

function buildRouteCurve(
  route: RouteResult,
  layout: LotLayout
): THREE.CurvePath<THREE.Vector3> | null {
  const targetX = layout.slotX[route.targetSlotId]
  if (targetX === undefined) return null

  const y = 0.14
  const laneX = layout.laneX
  const rawPoints =
    route.mode === 'exit'
      ? [
          new THREE.Vector3(targetX, y, -2.7),
          new THREE.Vector3(targetX, y, -5.45),
          new THREE.Vector3(-laneX, y, -5.45),
          new THREE.Vector3(-laneX, y, 2.6),
          new THREE.Vector3(-laneX, y, 5.1)
        ]
      : [
          new THREE.Vector3(laneX, y, 5.1),
          new THREE.Vector3(laneX, y, 2.6),
          new THREE.Vector3(laneX, y, -5.45),
          new THREE.Vector3(targetX, y, -5.45),
          new THREE.Vector3(targetX, y, -2.7)
        ]

  const radius = 0.85
  const path = new THREE.CurvePath<THREE.Vector3>()
  let cursor = rawPoints[0].clone()

  for (let i = 1; i < rawPoints.length - 1; i++) {
    const prev = rawPoints[i - 1]
    const curr = rawPoints[i]
    const next = rawPoints[i + 1]
    const inVec = curr.clone().sub(prev)
    const outVec = next.clone().sub(curr)
    const inLen = inVec.length()
    const outLen = outVec.length()
    if (inLen < 0.01 || outLen < 0.01) continue
    inVec.normalize()
    outVec.normalize()
    if (inVec.dot(outVec) > 0.99) continue

    const r = Math.min(radius, inLen * 0.4, outLen * 0.4)
    const cornerStart = curr.clone().addScaledVector(inVec, -r)
    const cornerEnd = curr.clone().addScaledVector(outVec, r)
    if (cursor.distanceTo(cornerStart) > 0.02) {
      path.add(new THREE.LineCurve3(cursor.clone(), cornerStart))
    }
    path.add(new THREE.QuadraticBezierCurve3(cornerStart, curr.clone(), cornerEnd))
    cursor = cornerEnd
  }

  const end = rawPoints[rawPoints.length - 1]
  if (cursor.distanceTo(end) > 0.02) {
    path.add(new THREE.LineCurve3(cursor, end))
  }
  return path.curves.length > 0 ? path : null
}

function disposeObject(obj: THREE.Object3D): void {
  obj.traverse((node) => {
    if (node instanceof THREE.Mesh) {
      node.geometry.dispose()
      const mats = Array.isArray(node.material) ? node.material : [node.material]
      for (const mat of mats) {
        if ('map' in mat && mat.map instanceof THREE.Texture) mat.map.dispose()
        if ('emissiveMap' in mat && mat.emissiveMap instanceof THREE.Texture) {
          mat.emissiveMap.dispose()
        }
        mat.dispose()
      }
    }
  })
}

export default function ParkingDigitalTwin3D({
  slots,
  selectedId,
  route,
  stale = false,
  onSelect
}: {
  slots: Slot[]
  selectedId: string | null
  route: RouteResult | null
  stale?: boolean
  onSelect: (slotId: string) => void
}): React.JSX.Element {
  const mountRef = useRef<HTMLDivElement>(null)
  const [preset, setPreset] = useState<CameraPreset>('overview')
  const [demoGateOpen, setDemoGateOpen] = useState(false)
  const [webglError, setWebglError] = useState<string | null>(() =>
    detectWebglAvailable()
      ? null
      : 'Thiết bị hoặc môi trường hiện tại không hỗ trợ WebGL để hiển thị 3D.'
  )

  const models = useMemo(
    () => buildDigitalTwinSlots(slots, selectedId, route),
    [slots, selectedId, route]
  )
  const slotSignature = useMemo(() => slots.map((s) => s.slotId).join(','), [slots])
  const lcdState = useMemo(() => computeLcdState(slots, stale), [slots, stale])
  const slotRangeLabel =
    slots.length > 1
      ? `${slots[0].slotId}–${slots[slots.length - 1].slotId} (${slots.length} ô)`
      : slots[0]?.slotId ?? '0 ô'

  const latestRef = useRef({ models, route, demoGateOpen, stale, lcdState, onSelect })
  useEffect(() => {
    latestRef.current = { models, route, demoGateOpen, stale, lcdState, onSelect }
  }, [models, route, demoGateOpen, stale, lcdState, onSelect])

  const presetRef = useRef<(p: CameraPreset) => void>(() => undefined)
  useEffect(() => {
    presetRef.current(preset)
  }, [preset])

  useEffect(() => {
    const container = mountRef.current
    if (!container || webglError) return

    const layout = computeLotLayout(
      slotSignature ? slotSignature.split(',').filter(Boolean) : []
    )
    const { laneX, boardWidth, boardDepth, bayWidth, rowSpan, presets } = layout

    let renderer: THREE.WebGLRenderer
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'default' })
    } catch {
      queueMicrotask(() =>
        setWebglError('Thiết bị hoặc môi trường hiện tại không hỗ trợ WebGL để hiển thị 3D.')
      )
      return
    }

    const width = Math.max(320, container.clientWidth || 640)
    const height = Math.max(280, container.clientHeight || 400)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    container.innerHTML = ''
    container.appendChild(renderer.domElement)

    const scene = new THREE.Scene()
    const applyTheme = (): void => {
      const dark = isDarkMode()
      scene.background = new THREE.Color(dark ? 0x0c1416 : 0xeef4f4)
      scene.fog = new THREE.Fog(dark ? 0x0c1416 : 0xeef4f4, Math.max(28, boardWidth * 1.5), Math.max(54, boardWidth * 3))
    }
    applyTheme()

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, Math.max(120, boardWidth * 5))
    camera.position.set(...presets.overview.pos)

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minDistance = 6
    controls.maxDistance = Math.max(30, boardWidth * 1.9)
    controls.maxPolarAngle = Math.PI / 2 - 0.06
    controls.target.set(...presets.overview.target)
    controls.update()

    let targetCamPos: THREE.Vector3 | null = null
    let targetLookAt: THREE.Vector3 | null = null
    presetRef.current = (p: CameraPreset) => {
      targetCamPos = new THREE.Vector3(...presets[p].pos)
      targetLookAt = new THREE.Vector3(...presets[p].target)
    }

    // Studio Lighting
    scene.add(new THREE.HemisphereLight(0xf8fafc, 0x334155, 1.2))
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.45)
    keyLight.position.set(boardWidth * 0.58, 20, 14)
    keyLight.castShadow = true
    keyLight.shadow.mapSize.set(1024, 1024)
    keyLight.shadow.camera.near = 2
    keyLight.shadow.camera.far = Math.max(50, boardWidth * 2.8)
    keyLight.shadow.camera.left = -boardWidth * 0.65
    keyLight.shadow.camera.right = boardWidth * 0.65
    keyLight.shadow.camera.top = 12
    keyLight.shadow.camera.bottom = -12
    scene.add(keyLight)

    const rimLight = new THREE.DirectionalLight(0x99f6e4, 0.35)
    rimLight.position.set(-boardWidth * 0.6, 8, -10)
    scene.add(rimLight)

    // Auto-sized Physical Foamboard Base
    const foamBaseMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.72 })
    const board = new THREE.Mesh(new THREE.BoxGeometry(boardWidth, 0.36, boardDepth), foamBaseMat)
    board.position.y = -0.18
    board.receiveShadow = true
    scene.add(board)

    const courtyardWidth = boardWidth - 0.5
    const courtyard = new THREE.Mesh(
      new THREE.PlaneGeometry(courtyardWidth, boardDepth - 0.5),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85 })
    )
    courtyard.rotation.x = -Math.PI / 2
    courtyard.position.y = 0.005
    courtyard.receiveShadow = true
    scene.add(courtyard)

    // U-Shaped Teal Asphalt Road Loop (#0F5A57)
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x0f5a57, roughness: 0.82 })
    const frontStreet = new THREE.Mesh(new THREE.PlaneGeometry(courtyardWidth, 3.2), roadMat)
    frontStreet.rotation.x = -Math.PI / 2
    frontStreet.position.set(0, 0.015, 5.1)
    frontStreet.receiveShadow = true
    scene.add(frontStreet)

    const rightLane = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 10.1), roadMat)
    rightLane.rotation.x = -Math.PI / 2
    rightLane.position.set(laneX, 0.015, -1.55)
    rightLane.receiveShadow = true
    scene.add(rightLane)

    const leftLane = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 10.1), roadMat)
    leftLane.rotation.x = -Math.PI / 2
    leftLane.position.set(-laneX, 0.015, -1.55)
    leftLane.receiveShadow = true
    scene.add(leftLane)

    const topLaneWidth = Math.max(2.9, (laneX - 1.45) * 2)
    const topLane = new THREE.Mesh(new THREE.PlaneGeometry(topLaneWidth, 2.3), roadMat)
    topLane.rotation.x = -Math.PI / 2
    topLane.position.set(0, 0.015, -5.45)
    topLane.receiveShadow = true
    scene.add(topLane)

    // White dashed centerline on front two-way street
    const whiteLineMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc })
    const dashSpan = courtyardWidth / 2 - 1.1
    for (let dx = -dashSpan; dx <= dashSpan; dx += 1.55) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.12), whiteLineMat)
      dash.rotation.x = -Math.PI / 2
      dash.position.set(dx, 0.025, 5.1)
      scene.add(dash)
    }

    // Yellow lane edge guide lines (#EAB308) tracing the U-loop
    const yellowMat = new THREE.MeshBasicMaterial({ color: 0xeab308 })
    const addYellowLine = (x: number, z: number, w: number, d: number): void => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(w, d), yellowMat)
      strip.rotation.x = -Math.PI / 2
      strip.position.set(x, 0.025, z)
      scene.add(strip)
    }
    const outerHalfX = laneX + 1.25
    const innerHalfX = laneX - 1.25
    addYellowLine(outerHalfX, -1.55, 0.1, 10.0)
    addYellowLine(-outerHalfX, -1.55, 0.1, 10.0)
    addYellowLine(0, -6.45, outerHalfX * 2 + 0.1, 0.1)
    addYellowLine(innerHalfX, -0.45, 0.1, 7.9)
    addYellowLine(-innerHalfX, -0.45, 0.1, 7.9)
    addYellowLine(0, -4.4, innerHalfX * 2 + 0.1, 0.1)

    // Outer white curbs
    const curbMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 })
    const addCurb = (x: number, z: number, w: number, d: number): void => {
      const curb = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, d), curbMat)
      curb.position.set(x, 0.035, z)
      curb.receiveShadow = true
      scene.add(curb)
    }
    addCurb(0, -6.82, boardWidth - 0.1, 0.24)
    addCurb(boardWidth / 2 - 0.2, 0, 0.24, boardDepth - 0.1)
    addCurb(-boardWidth / 2 + 0.2, 0, 0.24, boardDepth - 0.1)

    // Directional road arrows
    const addRoadArrow = (x: number, z: number, rotZ: number): void => {
      const arrow = new THREE.Mesh(
        new THREE.PlaneGeometry(1.05, 1.05),
        new THREE.MeshBasicMaterial({
          map: createArrowTexture(rotZ),
          transparent: true,
          depthWrite: false
        })
      )
      arrow.rotation.x = -Math.PI / 2
      arrow.position.set(x, 0.028, z)
      scene.add(arrow)
    }
    addRoadArrow(laneX, -0.8, 0)
    addRoadArrow(Math.max(2.5, laneX - 2.1), -5.45, Math.PI / 2)
    addRoadArrow(-Math.max(2.5, laneX - 2.1), -5.45, Math.PI / 2)
    addRoadArrow(-laneX, -0.8, Math.PI)

    // Center Courtyard ESP32 IoT Control Hub
    const hubGroup = new THREE.Group()
    hubGroup.position.set(0, 0, 1.55)
    const hubBody = new THREE.Mesh(
      new THREE.BoxGeometry(2.75, 0.48, 1.72),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.35 })
    )
    hubBody.position.y = 0.24
    hubBody.castShadow = true
    hubBody.receiveShadow = true
    hubGroup.add(hubBody)

    const hubTop = new THREE.Mesh(
      new THREE.PlaneGeometry(2.46, 1.48),
      new THREE.MeshBasicMaterial({ map: createHubTopTexture() })
    )
    hubTop.rotation.x = -Math.PI / 2
    hubTop.position.y = 0.49
    hubGroup.add(hubTop)

    const antenna = new THREE.Mesh(
      new THREE.CylinderGeometry(0.04, 0.05, 0.65, 10),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
    )
    antenna.position.set(-1.12, 0.72, -0.55)
    hubGroup.add(antenna)

    const hubLedMat = new THREE.MeshStandardMaterial({
      color: 0x2dd4bf,
      emissive: 0x2dd4bf,
      emissiveIntensity: 1.2
    })
    const hubLed = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.07, 0.1), hubLedMat)
    hubLed.position.set(0, 0.51, 0.72)
    hubGroup.add(hubLed)
    scene.add(hubGroup)

    // Tidy recessed cable channels scaling dynamically to portals & sensor row
    const conduitMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.6 })
    const addConduit = (x: number, z: number, w: number, d: number): void => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, d), conduitMat)
      c.position.set(x, 0.015, z)
      scene.add(c)
    }
    const sideConduitSpan = Math.max(2.0, laneX - 2.22 - 1.35)
    addConduit(1.35 + sideConduitSpan / 2, 2.1, sideConduitSpan, 0.12)
    addConduit(-1.35 - sideConduitSpan / 2, 2.1, sideConduitSpan, 0.12)
    addConduit(0, 0.45, 0.12, 1.4)
    addConduit(0, -0.22, Math.max(1.2, rowSpan - bayWidth + 0.2), 0.12)

    // Dynamic Backlit 16x2 LCD CanvasTexture
    const lcdCanvas = document.createElement('canvas')
    lcdCanvas.width = 512
    lcdCanvas.height = 160
    drawLcdCanvas(lcdCanvas, latestRef.current.lcdState)
    const lcdTexture = new THREE.CanvasTexture(lcdCanvas)
    lcdTexture.needsUpdate = true
    const lcdMaterial = new THREE.MeshStandardMaterial({
      map: lcdTexture,
      emissiveMap: lcdTexture,
      emissive: new THREE.Color(0xffffff),
      emissiveIntensity: 0.78,
      roughness: 0.25
    })
    let lastLcdKey = `${latestRef.current.lcdState.line1}|${latestRef.current.lcdState.line2}|${latestRef.current.lcdState.tone}`

    // ENTRY (Right, +laneX) & EXIT (Left, -laneX) Portal Arches
    const entryPortal = createPortalArch({ x: laneX, isExit: false, lcdMaterial })
    const exitPortal = createPortalArch({ x: -laneX, isExit: true })
    scene.add(entryPortal.group, exitPortal.group)

    // Dynamic Parking Bays from API slot list
    interface SlotVisual {
      slotId: string
      hitPlane: THREE.Mesh
      stripMat: THREE.MeshStandardMaterial
      borderMat: THREE.MeshStandardMaterial
      sensorLedMat: THREE.MeshStandardMaterial
      car: THREE.Group
      carScale: number
    }
    const slotVisuals = new Map<string, SlotVisual>()
    const hitTargets: THREE.Object3D[] = []

    for (let i = 0; i < layout.slotIds.length; i++) {
      const code = layout.slotIds[i]
      const sx = layout.slotX[code]
      const bayGroup = new THREE.Group()
      bayGroup.position.set(sx, 0, -2.25)

      const hitPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(bayWidth, 3.95),
        new THREE.MeshStandardMaterial({ color: 0x164e4c, roughness: 0.88 })
      )
      hitPlane.rotation.x = -Math.PI / 2
      hitPlane.position.y = 0.015
      hitPlane.receiveShadow = true
      hitPlane.userData.slotId = code
      bayGroup.add(hitPlane)
      hitTargets.push(hitPlane)

      const borderMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: 0x000000,
        emissiveIntensity: 0.45
      })
      for (const side of [-bayWidth / 2, bayWidth / 2]) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.04, 3.95), borderMat)
        line.position.set(side, 0.025, 0)
        bayGroup.add(line)
      }
      const southCurb = new THREE.Mesh(new THREE.BoxGeometry(bayWidth + 0.1, 0.05, 0.12), borderMat)
      southCurb.position.set(0, 0.025, 1.98)
      bayGroup.add(southCurb)

      const stripMat = new THREE.MeshStandardMaterial({
        color: STATE_COLORS.UNKNOWN,
        emissive: STATE_COLORS.UNKNOWN,
        emissiveIntensity: 0.55
      })
      const northStrip = new THREE.Mesh(new THREE.BoxGeometry(bayWidth - 0.19, 0.04, 0.18), stripMat)
      northStrip.position.set(0, 0.03, -1.9)
      bayGroup.add(northStrip)

      const labelPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(1.4, 0.7),
        new THREE.MeshBasicMaterial({
          map: createLabelTexture(code, '#f0f7f7'),
          transparent: true,
          depthWrite: false
        })
      )
      labelPlane.rotation.x = -Math.PI / 2
      labelPlane.position.set(0, 0.032, -0.9)
      bayGroup.add(labelPlane)

      const sensorPod = createUltrasonicSensorPod()
      sensorPod.group.position.set(0, 0.02, 2.02)
      bayGroup.add(sensorPod.group)

      const car = createCarMesh(CAR_PALETTE[i % CAR_PALETTE.length])
      car.position.set(0, 0.02, -0.1)
      car.scale.set(0.001, 0.001, 0.001)
      car.visible = false
      bayGroup.add(car)

      scene.add(bayGroup)
      slotVisuals.set(code, {
        slotId: code,
        hitPlane,
        stripMat,
        borderMat,
        sensorLedMat: sensorPod.ledMat,
        car,
        carScale: 0
      })
    }

    // Active Dijkstra U-loop route ribbon
    const routeGroup = new THREE.Group()
    scene.add(routeGroup)
    let activeRouteKey = ''
    let routeCurve: THREE.CurvePath<THREE.Vector3> | null = null
    const beacons: THREE.Mesh[] = []

    const rebuildRoute = (nextRoute: RouteResult | null): void => {
      const nextKey = nextRoute ? `${nextRoute.mode}:${nextRoute.targetSlotId}` : ''
      if (nextKey === activeRouteKey) return
      activeRouteKey = nextKey
      while (routeGroup.children.length > 0) {
        const child = routeGroup.children[0]
        routeGroup.remove(child)
        disposeObject(child)
      }
      beacons.length = 0
      routeCurve = null
      if (!nextRoute) return

      const path = buildRouteCurve(nextRoute, layout)
      if (!path) return
      routeCurve = path

      const color = nextRoute.mode === 'exit' ? 0xf59e0b : 0x2dd4bf
      const tubeGeo = new THREE.TubeGeometry(path, 64, 0.13, 8, false)
      const tubeMat = new THREE.MeshStandardMaterial({
        color,
        emissive: color,
        emissiveIntensity: 0.8,
        transparent: true,
        opacity: 0.92
      })
      routeGroup.add(new THREE.Mesh(tubeGeo, tubeMat))

      const beaconGeo = new THREE.SphereGeometry(0.22, 12, 12)
      const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
      for (let i = 0; i < 3; i++) {
        const dot = new THREE.Mesh(beaconGeo, beaconMat)
        routeGroup.add(dot)
        beacons.push(dot)
      }
    }

    // Click-to-select slot raycasting
    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    let downPos: [number, number] = [0, 0]
    const onPointerDown = (e: PointerEvent): void => {
      downPos = [e.clientX, e.clientY]
    }
    const onPointerUp = (e: PointerEvent): void => {
      if (Math.hypot(e.clientX - downPos[0], e.clientY - downPos[1]) > 6) return
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const hits = raycaster.intersectObjects(hitTargets, false)
      const hitSlotId = hits[0]?.object?.userData?.slotId
      if (typeof hitSlotId === 'string') latestRef.current.onSelect(hitSlotId)
    }
    renderer.domElement.addEventListener('pointerdown', onPointerDown)
    renderer.domElement.addEventListener('pointerup', onPointerUp)

    const resizeObserver = new ResizeObserver(() => {
      const nextW = Math.max(320, container.clientWidth)
      const nextH = Math.max(280, container.clientHeight)
      camera.aspect = nextW / nextH
      camera.updateProjectionMatrix()
      renderer.setSize(nextW, nextH)
    })
    resizeObserver.observe(container)

    const themeObserver = new MutationObserver(applyTheme)
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme', 'class']
    })

    let rafId = 0
    let disposed = false
    let progress = 0
    let gateAngle = 0
    const clock = new THREE.Clock()

    const animate = (): void => {
      if (disposed) return
      if (document.hidden) {
        rafId = window.requestAnimationFrame(animate)
        return
      }
      const dt = Math.min(0.05, clock.getDelta())
      const cur = latestRef.current

      if (targetCamPos && targetLookAt) {
        camera.position.lerp(targetCamPos, 0.12)
        controls.target.lerp(targetLookAt, 0.12)
        if (
          camera.position.distanceTo(targetCamPos) < 0.05 &&
          controls.target.distanceTo(targetLookAt) < 0.05
        ) {
          targetCamPos = null
          targetLookAt = null
        }
      }

      const hubHex = cur.stale ? 0xf59e0b : 0x2dd4bf
      hubLedMat.color.setHex(hubHex)
      hubLedMat.emissive.setHex(hubHex)

      const lcdKey = `${cur.lcdState.line1}|${cur.lcdState.line2}|${cur.lcdState.tone}`
      if (lcdKey !== lastLcdKey) {
        lastLcdKey = lcdKey
        drawLcdCanvas(lcdCanvas, cur.lcdState)
        lcdTexture.needsUpdate = true
      }

      for (const model of cur.models) {
        const visual = slotVisuals.get(model.slotId)
        if (!visual) continue
        const colorHex = STATE_COLORS[model.state]
        visual.stripMat.color.setHex(colorHex)
        visual.stripMat.emissive.setHex(colorHex)
        visual.sensorLedMat.color.setHex(colorHex)
        visual.sensorLedMat.emissive.setHex(colorHex)
        if (model.selected || model.guided) {
          const highlight = model.guided && cur.route?.mode === 'exit' ? 0xf59e0b : 0x2dd4bf
          visual.borderMat.color.setHex(highlight)
          visual.borderMat.emissive.setHex(highlight)
        } else {
          visual.borderMat.color.setHex(0xffffff)
          visual.borderMat.emissive.setHex(0x000000)
        }
        const targetScale = model.carVisible ? 1 : 0
        visual.carScale += (targetScale - visual.carScale) * Math.min(1, dt * 8)
        if (visual.carScale > 0.02) {
          visual.car.visible = true
          visual.car.scale.setScalar(visual.carScale)
        } else {
          visual.car.visible = false
        }
      }

      rebuildRoute(cur.route)
      if (routeCurve && beacons.length > 0) {
        progress = (progress + dt * 0.28) % 1
        for (let i = 0; i < beacons.length; i++) {
          const t = (progress + i / beacons.length) % 1
          beacons[i].position.copy(routeCurve.getPointAt(t))
          beacons[i].position.y += 0.16
        }
      }

      const desiredAngle = cur.demoGateOpen ? 1.38 : 0
      gateAngle += (desiredAngle - gateAngle) * Math.min(1, dt * 6)
      entryPortal.armPivot.rotation.z = gateAngle
      exitPortal.armPivot.rotation.z = -gateAngle

      controls.update()
      renderer.render(scene, camera)
      rafId = window.requestAnimationFrame(animate)
    }

    rafId = window.requestAnimationFrame(animate)

    return () => {
      disposed = true
      window.cancelAnimationFrame(rafId)
      resizeObserver.disconnect()
      themeObserver.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      renderer.domElement.removeEventListener('pointerup', onPointerUp)
      controls.dispose()
      lcdTexture.dispose()
      disposeObject(scene)
      renderer.dispose()
    }
  }, [webglError, slotSignature])

  return (
    <div className="parking-3d-shell">
      <div className="parking-3d-toolbar">
        <div className="parking-3d-presets" role="group" aria-label="Góc nhìn camera 3D">
          <Button
            size="sm"
            variant={preset === 'overview' ? 'secondary' : 'outline'}
            icon={<Box size={14} />}
            onClick={() => setPreset('overview')}
          >
            Tổng thể
          </Button>
          <Button
            size="sm"
            variant={preset === 'top' ? 'secondary' : 'outline'}
            icon={<Layers size={14} />}
            onClick={() => setPreset('top')}
          >
            Từ trên
          </Button>
          <Button
            size="sm"
            variant={preset === 'gate' ? 'secondary' : 'outline'}
            icon={<Eye size={14} />}
            onClick={() => setPreset('gate')}
          >
            Cổng vào
          </Button>
          <Button
            size="sm"
            variant={preset === 'exit' ? 'secondary' : 'outline'}
            icon={<LogOut size={14} />}
            onClick={() => setPreset('exit')}
          >
            Cổng ra
          </Button>
        </div>
        <Button
          size="sm"
          variant={demoGateOpen ? 'secondary' : 'outline'}
          icon={<RotateCcw size={14} />}
          aria-pressed={demoGateOpen}
          onClick={() => setDemoGateOpen((prev) => !prev)}
        >
          {demoGateOpen ? 'Đóng barie (Demo)' : 'Thử mở barie (Demo)'}
        </Button>
      </div>

      {webglError ? (
        <div className="parking-3d-fallback" role="status">
          <strong>Chế độ 3D tạm không khả dụng</strong>
          <p>{webglError}</p>
          <div className="parking-3d-legend">
            {models.map((m) => (
              <Badge
                key={m.slotId}
                tone={m.state === 'FREE' ? 'success' : m.state === 'OCCUPIED' ? 'danger' : 'neutral'}
              >
                {m.slotId}: {m.state}
              </Badge>
            ))}
          </div>
        </div>
      ) : (
        <div className="parking-3d-stage">
          <div ref={mountRef} className="parking-3d-canvas" />
          <div className="parking-3d-hud">
            <Badge tone={stale ? 'warning' : 'success'}>
              {stale ? 'Dữ liệu cũ (Stale)' : 'Đồng bộ trực tiếp'}
            </Badge>
            {route && (
              <Badge tone={route.mode === 'exit' ? 'warning' : 'neutral'}>
                {route.summary}
              </Badge>
            )}
          </div>
        </div>
      )}

      <p className="parking-meta">
        Mô hình chữ U tự co giãn theo số chỗ đỗ hiện có ({slotRangeLabel}), đồng bộ sa bàn thực tế
        (cổng vào LCD bên phải, cổng ra EXIT bên trái, cảm biến HC-SR04 &amp; đầu đọc RC522). Kéo
        chuột để xoay, cuộn để phóng to/thu nhỏ, nhấp vào ô đỗ để xem chi tiết. Nút barie chỉ mô
        phỏng trình diễn cục bộ, không điều khiển phần cứng thật.
      </p>
    </div>
  )
}
