import type { CSSProperties } from 'react'

type Point3D = [number, number, number?]

const ORIGIN_X = 304
const ORIGIN_Y = 98
const UX = 26
const UY = 13

function iso(u: number, v: number, z = 0): [number, number] {
  return [ORIGIN_X + (u - v) * UX, ORIGIN_Y + (u + v) * UY - z]
}

function pts(points: Point3D[]): string {
  return points
    .map(([u, v, z = 0]) => {
      const [x, y] = iso(u, v, z)
      return `${x.toFixed(1)},${y.toFixed(1)}`
    })
    .join(' ')
}

function lineAttr(a: Point3D, b: Point3D): { x1: number; y1: number; x2: number; y2: number } {
  const [x1, y1] = iso(a[0], a[1], a[2] ?? 0)
  const [x2, y2] = iso(b[0], b[1], b[2] ?? 0)
  return { x1, y1, x2, y2 }
}

function boxFaces(
  u0: number,
  v0: number,
  u1: number,
  v1: number,
  z0: number,
  z1: number
): { top: string; left: string; right: string } {
  return {
    top: pts([
      [u0, v0, z1],
      [u1, v0, z1],
      [u1, v1, z1],
      [u0, v1, z1]
    ]),
    // Front-left face (constant v1, normal toward +v)
    left: pts([
      [u0, v1, z0],
      [u1, v1, z0],
      [u1, v1, z1],
      [u0, v1, z1]
    ]),
    // Front-right face (constant u1, normal toward +u)
    right: pts([
      [u1, v0, z0],
      [u1, v1, z0],
      [u1, v1, z1],
      [u1, v0, z1]
    ])
  }
}

function IsoBox({
  u0,
  v0,
  u1,
  v1,
  z0 = 0,
  z1,
  topClass,
  leftClass,
  rightClass
}: {
  u0: number
  v0: number
  u1: number
  v1: number
  z0?: number
  z1: number
  topClass: string
  leftClass: string
  rightClass: string
}): React.JSX.Element {
  const f = boxFaces(u0, v0, u1, v1, z0, z1)
  return (
    <g>
      <polygon points={f.left} className={leftClass} />
      <polygon points={f.right} className={rightClass} />
      <polygon points={f.top} className={topClass} />
    </g>
  )
}

/** Stylized 3D isometric car aligned along either 'v' (parked in bay) or 'u' (drive lane). */
function IsoCar({
  u,
  v,
  orientation,
  tone
}: {
  u: number
  v: number
  orientation: 'v' | 'u'
  tone: 'graphite' | 'teal' | 'light'
}): React.JSX.Element {
  const du = orientation === 'v' ? 0.56 : 1.06
  const dv = orientation === 'v' ? 1.06 : 0.56
  const u0 = u - du
  const u1 = u + du
  const v0 = v - dv
  const v1 = v + dv

  // Cabin inset
  const cPadU = orientation === 'v' ? 0.08 : 0.34
  const cPadV = orientation === 'v' ? 0.34 : 0.08
  const cU0 = u0 + cPadU
  const cU1 = u1 - cPadU
  const cV0 = v0 + cPadV
  const cV1 = v1 - cPadV

  const shadowPad = 0.08
  const shadow = pts([
    [u0 - shadowPad + 0.08, v0 - shadowPad + 0.1, 0.5],
    [u1 + shadowPad + 0.08, v0 - shadowPad + 0.1, 0.5],
    [u1 + shadowPad + 0.08, v1 + shadowPad + 0.1, 0.5],
    [u0 - shadowPad + 0.08, v1 + shadowPad + 0.1, 0.5]
  ])

  const bodyTop = `iso-car-${tone}-top`
  const bodyLeft = `iso-car-${tone}-left`
  const bodyRight = `iso-car-${tone}-right`
  const roofTop = `iso-car-${tone}-roof`

  // Windshield / lights coordinates
  const windshield =
    orientation === 'v'
      ? pts([
          [cU0 + 0.04, cV1 - 0.02, 14],
          [cU1 - 0.04, cV1 - 0.02, 14],
          [cU1 - 0.06, cV1 + 0.18, 12],
          [cU0 + 0.06, cV1 + 0.18, 12]
        ])
      : pts([
          [cU1 - 0.02, cV0 + 0.04, 14],
          [cU1 - 0.02, cV1 - 0.04, 14],
          [cU1 + 0.18, cV1 - 0.06, 12],
          [cU1 + 0.18, cV0 + 0.06, 12]
        ])

  const rearGlass =
    orientation === 'v'
      ? pts([
          [cU0 + 0.06, cV0 - 0.16, 12.2],
          [cU1 - 0.06, cV0 - 0.16, 12.2],
          [cU1 - 0.04, cV0 + 0.02, 14.5],
          [cU0 + 0.04, cV0 + 0.02, 14.5]
        ])
      : pts([
          [cU0 - 0.16, cV0 + 0.06, 12.2],
          [cU0 - 0.16, cV1 - 0.06, 12.2],
          [cU0 + 0.02, cV1 - 0.04, 14.5],
          [cU0 + 0.02, cV0 + 0.04, 14.5]
        ])

  const headA = orientation === 'v' ? iso(u0 + 0.18, v1, 6.5) : iso(u1, v0 + 0.18, 6.5)
  const headB = orientation === 'v' ? iso(u1 - 0.18, v1, 6.5) : iso(u1, v1 - 0.18, 6.5)
  const tailA = orientation === 'v' ? iso(u0 + 0.18, v0, 7.5) : iso(u0, v0 + 0.18, 7.5)
  const tailB = orientation === 'v' ? iso(u1 - 0.18, v0, 7.5) : iso(u0, v1 - 0.18, 7.5)

  return (
    <g>
      <polygon points={shadow} className="iso-shadow" />
      <IsoBox
        u0={u0}
        v0={v0}
        u1={u1}
        v1={v1}
        z0={2}
        z1={13}
        topClass={bodyTop}
        leftClass={bodyLeft}
        rightClass={bodyRight}
      />
      {/* Wheels peeking subtly along visible front faces */}
      {orientation === 'v' ? (
        <>
          <circle cx={iso(u1, v0 + 0.42, 3.5)[0]} cy={iso(u1, v0 + 0.42, 3.5)[1]} r="4.2" className="iso-wheel" />
          <circle cx={iso(u1, v1 - 0.42, 3.5)[0]} cy={iso(u1, v1 - 0.42, 3.5)[1]} r="4.2" className="iso-wheel" />
        </>
      ) : (
        <>
          <circle cx={iso(u0 + 0.42, v1, 3.5)[0]} cy={iso(u0 + 0.42, v1, 3.5)[1]} r="4.2" className="iso-wheel" />
          <circle cx={iso(u1 - 0.42, v1, 3.5)[0]} cy={iso(u1 - 0.42, v1, 3.5)[1]} r="4.2" className="iso-wheel" />
        </>
      )}
      <IsoBox
        u0={cU0}
        v0={cV0}
        u1={cU1}
        v1={cV1}
        z0={13}
        z1={23}
        topClass={roofTop}
        leftClass="iso-glass"
        rightClass="iso-glass-dark"
      />
      <polygon points={windshield} className="iso-glass" />
      <polygon points={rearGlass} className="iso-glass-dark" />
      {orientation === 'v' ? (
        <>
          <circle cx={headA[0]} cy={headA[1]} r="2.2" className="iso-headlight" />
          <circle cx={headB[0]} cy={headB[1]} r="2.2" className="iso-headlight" />
        </>
      ) : (
        <>
          <circle cx={headA[0]} cy={headA[1]} r="2.2" className="iso-headlight" />
          <circle cx={headB[0]} cy={headB[1]} r="2.2" className="iso-headlight" />
          <circle cx={tailA[0]} cy={tailA[1]} r="1.8" className="iso-taillight" opacity="0.55" />
          <circle cx={tailB[0]} cy={tailB[1]} r="1.8" className="iso-taillight" opacity="0.55" />
        </>
      )}
    </g>
  )
}

function IsoTree({ u, v, scale = 1 }: { u: number; v: number; scale?: number }): React.JSX.Element {
  const [sx, sy] = iso(u + 0.25, v + 0.25, 1)
  const [tx, ty] = iso(u, v, 0)
  return (
    <g>
      <ellipse cx={sx} cy={sy} rx={17 * scale} ry={8.5 * scale} className="iso-shadow" />
      <line x1={tx} y1={ty} x2={tx} y2={ty - 20 * scale} className="iso-trunk" strokeWidth={4.5 * scale} />
      <ellipse cx={tx} cy={ty - 28 * scale} rx={16 * scale} ry={13 * scale} className="iso-tree-dark" />
      <ellipse cx={tx - 3 * scale} cy={ty - 34 * scale} rx={12.5 * scale} ry={10.5 * scale} className="iso-tree-mid" />
      <ellipse cx={tx - 5 * scale} cy={ty - 39 * scale} rx={7 * scale} ry={5.5 * scale} className="iso-tree-light" />
    </g>
  )
}

function BaySensor({ u, v, status }: { u: number; v: number; status: 'free' | 'busy' }): React.JSX.Element {
  const postBase = iso(u, v, 0)
  const postTop = iso(u, v, 42)
  const armEnd = iso(u, v + 0.9, 42)
  const dotClass = status === 'free' ? 'iso-sensor-free' : 'iso-sensor-busy'
  const haloClass = status === 'free' ? 'iso-sensor-halo-free' : 'iso-sensor-halo-busy'
  return (
    <g>
      <line x1={postBase[0]} y1={postBase[1]} x2={postTop[0]} y2={postTop[1]} className="iso-post" />
      <line x1={postTop[0]} y1={postTop[1]} x2={armEnd[0]} y2={armEnd[1]} className="iso-post-arm" />
      <circle cx={armEnd[0]} cy={armEnd[1]} r="9" className={haloClass} />
      <circle cx={armEnd[0]} cy={armEnd[1]} r="3.8" className={dotClass} />
    </g>
  )
}

function BollardLight({ u, v }: { u: number; v: number }): React.JSX.Element {
  const [x, y] = iso(u, v, 0)
  return (
    <g>
      <line x1={x} y1={y} x2={x} y2={y - 12} className="iso-bollard" />
      <circle cx={x} cy={y - 12.5} r="2.1" className="iso-bollard-glow" />
    </g>
  )
}

export function ParkingIllustration(): React.JSX.Element {
  const entryPivot = iso(2.05, 6.72, 17)
  const entryTip = iso(2.05, 4.92, 17)
  const exitPivot = iso(8.25, 6.72, 17)
  const exitTip = iso(8.25, 4.92, 17)
  const rfidGlowOrigin = iso(1.74, 6.84, 21)

  // Smooth SVG path along drive lane into the highlighted open Bay 2 (u = 3.775, v = 2.95)
  const pathPoints = [
    iso(0.2, 5.75, 1.2),
    iso(2.2, 5.75, 1.2),
    iso(3.25, 5.75, 1.2),
    iso(3.78, 5.15, 1.2),
    iso(3.78, 3.05, 1.2)
  ]
  const guidePathD = `M ${pathPoints[0][0].toFixed(1)} ${pathPoints[0][1].toFixed(1)} L ${pathPoints[1][0].toFixed(1)} ${pathPoints[1][1].toFixed(1)} Q ${pathPoints[2][0].toFixed(1)} ${pathPoints[2][1].toFixed(1)} ${pathPoints[3][0].toFixed(1)} ${pathPoints[3][1].toFixed(1)} L ${pathPoints[4][0].toFixed(1)} ${pathPoints[4][1].toFixed(1)}`

  // Bay divider coordinates
  const bayUs = [1.0, 2.85, 4.7, 6.55, 8.4]

  // Entry & exit directional lane chevron arrows (pointing +u)
  const entryArrow = pts([
    [0.52, 5.42, 0.8],
    [0.86, 5.75, 0.8],
    [0.52, 6.08, 0.8]
  ])
  const exitArrow = pts([
    [9.15, 5.42, 0.8],
    [9.5, 5.75, 0.8],
    [9.15, 6.08, 0.8]
  ])
  const exitArrow2 = pts([
    [9.45, 5.42, 0.8],
    [9.8, 5.75, 0.8],
    [9.45, 6.08, 0.8]
  ])

  const gatePivotStyle = (pivot: [number, number]): CSSProperties => ({
    transformOrigin: `${pivot[0].toFixed(1)}px ${pivot[1].toFixed(1)}px`
  })

  return (
    <svg
      className="landing-illustration"
      viewBox="46 34 548 352"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      {/* Ambient soft floor shadow */}
      <polygon
        points={pts([
          [-0.25, 0.25, -34],
          [10.45, 0.25, -34],
          [10.45, 9.45, -34],
          [-0.25, 9.45, -34]
        ])}
        className="iso-deck-shadow"
      />

      {/* Main elevated parking slab */}
      <IsoBox
        u0={0}
        v0={0}
        u1={10.2}
        v1={9.1}
        z0={-22}
        z1={0}
        topClass="iso-deck-top"
        leftClass="iso-deck-left"
        rightClass="iso-deck-right"
      />

      {/* Recessed asphalt road surface inside deck perimeter */}
      <polygon
        points={pts([
          [0, 1.05, 0.3],
          [10.2, 1.05, 0.3],
          [10.2, 6.85, 0.3],
          [0, 6.85, 0.3]
        ])}
        className="iso-asphalt"
      />

      {/* Back landscaped planter curb */}
      <IsoBox
        u0={0.18}
        v0={0.14}
        u1={10.02}
        v1={0.96}
        z0={0}
        z1={5}
        topClass="iso-planter-top"
        leftClass="iso-curb-left"
        rightClass="iso-curb-right"
      />

      {/* Front-side pedestrian walkway / landscaping apron */}
      <IsoBox
        u0={0.18}
        v0={7.05}
        u1={10.02}
        v1={8.85}
        z0={0}
        z1={4}
        topClass="iso-walkway-top"
        leftClass="iso-curb-left"
        rightClass="iso-curb-right"
      />

      {/* Highlighted open Bay 2 (Deep Teal & Turquoise) */}
      <polygon
        points={pts([
          [2.9, 1.32, 0.5],
          [4.65, 1.32, 0.5],
          [4.65, 4.35, 0.5],
          [2.9, 4.35, 0.5]
        ])}
        className="iso-bay-open"
      />
      <polygon
        points={pts([
          [3.08, 1.54, 0.7],
          [4.47, 1.54, 0.7],
          [4.47, 4.12, 0.7],
          [3.08, 4.12, 0.7]
        ])}
        className="iso-bay-open-inner"
      />

      {/* Bay divider markings */}
      <g className="iso-marking">
        <line {...lineAttr([1.0, 1.28, 0.6], [8.4, 1.28, 0.6])} />
        {bayUs.map((bu) => (
          <line key={bu} {...lineAttr([bu, 1.28, 0.6], [bu, 4.42, 0.6])} />
        ))}
        {/* Wheel stops in each bay */}
        {[1.925, 3.775, 5.625, 7.475].map((cu) => (
          <line
            key={cu}
            {...lineAttr([cu - 0.5, 1.66, 0.8], [cu + 0.5, 1.66, 0.8])}
            className="iso-wheelstop"
          />
        ))}
      </g>

      {/* Main drive lane center dashes */}
      <line {...lineAttr([0.3, 5.75, 0.6], [9.8, 5.75, 0.6])} className="iso-lane-dash" />

      {/* Subtle right-side service apron */}
      <IsoBox
        u0={8.65}
        v0={1.25}
        u1={9.95}
        v1={4.45}
        z0={0}
        z1={4}
        topClass="iso-planter-top"
        leftClass="iso-curb-left"
        rightClass="iso-curb-right"
      />

      {/* Animated vehicle guidance path from Entry Gate to open Bay 2 */}
      <path d={guidePathD} className="iso-guide-path" />
      <polygon
        points={pts([
          [3.61, 3.24, 1.3],
          [3.78, 2.86, 1.3],
          [3.95, 3.24, 1.3]
        ])}
        className="iso-guide-arrow"
      />

      {/* Entry & Exit lane chevrons */}
      <polyline points={entryArrow} className="iso-chevron" />
      <polyline points={exitArrow} className="iso-chevron" />
      <polyline points={exitArrow2} className="iso-chevron" />

      {/* Back landscaped trees & bollards */}
      <IsoTree u={0.82} v={0.55} scale={0.95} />
      <BollardLight u={2.5} v={0.55} />
      <IsoTree u={4.68} v={0.55} scale={0.82} />
      <BollardLight u={6.9} v={0.55} />
      <IsoTree u={9.2} v={0.55} scale={1.0} />

      {/* Bay ultrasonic sensors */}
      <BaySensor u={1.925} v={1.18} status="busy" />
      <BaySensor u={3.775} v={1.18} status="free" />
      <BaySensor u={5.625} v={1.18} status="busy" />
      <BaySensor u={7.475} v={1.18} status="busy" />

      {/* Parked 3D isometric vehicles (Bay 1, Bay 3, Bay 4) */}
      <IsoCar u={1.925} v={2.95} orientation="v" tone="graphite" />
      <IsoCar u={5.625} v={2.95} orientation="v" tone="light" />
      <IsoCar u={7.475} v={2.95} orientation="v" tone="teal" />

      {/* Minimalist tree on right apron */}
      <IsoTree u={9.3} v={2.85} scale={0.9} />

      {/* Arriving vehicle approaching the Entry Barrier */}
      <IsoCar u={0.88} v={5.75} orientation="u" tone="light" />

      {/* Entry Barrier Island & RFID Control Station */}
      <g>
        <IsoBox
          u0={1.45}
          v0={6.65}
          u1={2.45}
          v1={7.45}
          z0={4}
          z1={8}
          topClass="iso-island-top"
          leftClass="iso-island-left"
          rightClass="iso-island-right"
        />
        {/* RFID Kiosk */}
        <IsoBox
          u0={1.58}
          v0={6.82}
          u1={1.9}
          v1={7.16}
          z0={8}
          z1={30}
          topClass="iso-kiosk-top"
          leftClass="iso-kiosk-left"
          rightClass="iso-kiosk-right"
        />
        {/* Glowing RFID tap pad */}
        <polygon
          points={pts([
            [1.62, 6.84, 24],
            [1.86, 6.84, 24],
            [1.86, 6.84, 17],
            [1.62, 6.84, 17]
          ])}
          className="iso-rfid-pad"
        />
        {/* Animated RFID radio arcs */}
        <g transform={`translate(${rfidGlowOrigin[0].toFixed(1)}, ${rfidGlowOrigin[1].toFixed(1)})`}>
          <circle r="7" className="iso-rfid-wave iso-rfid-wave-1" />
          <circle r="13" className="iso-rfid-wave iso-rfid-wave-2" />
        </g>

        {/* Entry Barrier Housing */}
        <IsoBox
          u0={1.98}
          v0={6.72}
          u1={2.32}
          v1={7.12}
          z0={8}
          z1={22}
          topClass="iso-barrier-top"
          leftClass="iso-barrier-left"
          rightClass="iso-barrier-right"
        />
        {/* Entry Barrier Arm (smooth gentle lift animation) */}
        <g className="iso-barrier-arm-group" style={gatePivotStyle(entryPivot)}>
          <line
            x1={entryPivot[0]}
            y1={entryPivot[1]}
            x2={entryTip[0]}
            y2={entryTip[1]}
            className="iso-barrier-arm"
          />
          <line
            x1={entryPivot[0]}
            y1={entryPivot[1]}
            x2={entryTip[0]}
            y2={entryTip[1]}
            className="iso-barrier-arm-stripe"
          />
        </g>
        <circle cx={entryPivot[0]} cy={entryPivot[1]} r="3.4" className="iso-barrier-hub" />
      </g>

      {/* Exit Barrier Island & Terminal */}
      <g>
        <IsoBox
          u0={7.85}
          v0={6.65}
          u1={8.85}
          v1={7.45}
          z0={4}
          z1={8}
          topClass="iso-island-top"
          leftClass="iso-island-left"
          rightClass="iso-island-right"
        />
        <IsoBox
          u0={8.1}
          v0={6.72}
          u1={8.44}
          v1={7.12}
          z0={8}
          z1={22}
          topClass="iso-barrier-top"
          leftClass="iso-barrier-left"
          rightClass="iso-barrier-right"
        />
        <g>
          <line
            x1={exitPivot[0]}
            y1={exitPivot[1]}
            x2={exitTip[0]}
            y2={exitTip[1]}
            className="iso-barrier-arm"
          />
          <line
            x1={exitPivot[0]}
            y1={exitPivot[1]}
            x2={exitTip[0]}
            y2={exitTip[1]}
            className="iso-barrier-arm-stripe"
          />
        </g>
        <circle cx={exitPivot[0]} cy={exitPivot[1]} r="3.4" className="iso-barrier-hub-idle" />
      </g>

      {/* Minimalist front walkway planter trees & bollards */}
      <BollardLight u={4.2} v={7.9} />
      <IsoTree u={5.7} v={8.05} scale={0.78} />
      <BollardLight u={6.9} v={7.9} />
      <IsoTree u={9.2} v={8.0} scale={0.86} />
    </svg>
  )
}
