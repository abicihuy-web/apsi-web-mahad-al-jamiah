'use client'
import type { CSSProperties, ReactNode } from 'react'

export function Ring({
  pct,
  color = '#0F6B46',
  size = 112,
  children,
}: {
  pct: number
  color?: string
  size?: number
  children?: ReactNode
}) {
  return (
    <div
      className="donut"
      style={
        {
          '--pct': `${Math.min(100, Math.max(0, pct)) * 3.6}deg`,
          '--donut': color,
          width: size,
          height: size,
          margin: 0,
        } as CSSProperties
      }
    >
      <div style={{ width: size - 28, height: size - 28 }}>
        {children ?? <strong>{pct}%</strong>}
      </div>
    </div>
  )
}

export function ProgressBar({ pct, color = '#0F6B46' }: { pct: number | null; color?: string }) {
  return (
    <div className="pbar" aria-label={pct === null ? 'Belum ada target' : `${pct}%`}>
      <i style={{ width: `${pct ?? 0}%`, background: color }} />
    </div>
  )
}

export function BarChart({
  data,
  max,
  unit = '',
  color = '#0F6B46',
}: {
  data: { label: string; value: number | null }[]
  max?: number
  unit?: string
  color?: string
}) {
  const m = max ?? Math.max(1, ...data.map((d) => d.value ?? 0))
  return (
    <div className="bars" role="img" aria-label="Grafik batang">
      {data.map((d) => (
        <div key={d.label} className="bar-col">
          <span className="bar-val">{d.value === null ? '—' : `${d.value}${unit}`}</span>
          <div className="bar-track">
            <i
              style={{
                height: `${d.value ? Math.max(4, (d.value / m) * 100) : 0}%`,
                background: color,
              }}
            />
          </div>
          <small>{d.label}</small>
        </div>
      ))}
    </div>
  )
}

export function LineChart({
  data,
  max = 100,
  color = '#3B3A78',
}: {
  data: { label: string; value: number | null }[]
  max?: number
  color?: string
}) {
  const W = 600,
    H = 170,
    P = 24
  const step = data.length > 1 ? (W - P * 2) / (data.length - 1) : 0
  const pts = data.map((d, i) =>
    d.value === null
      ? null
      : ([P + i * step, H - P - (d.value / max) * (H - P * 2)] as [number, number]),
  )
  const segs: string[] = []
  let cur: string[] = []
  pts.forEach((p) => {
    if (p) cur.push(`${p[0]},${p[1]}`)
    else if (cur.length) {
      segs.push(cur.join(' '))
      cur = []
    }
  })
  if (cur.length) segs.push(cur.join(' '))
  return (
    <div className="line-wrap">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Grafik garis"
        preserveAspectRatio="none"
      >
        {[0, 0.5, 1].map((t) => (
          <line
            key={t}
            x1={P}
            x2={W - P}
            y1={H - P - t * (H - P * 2)}
            y2={H - P - t * (H - P * 2)}
            stroke="#dce7e1"
            strokeDasharray="4 4"
          />
        ))}
        {segs.map((s, i) => (
          <polyline
            key={i}
            points={s}
            fill="none"
            stroke={color}
            strokeWidth="2.5"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        {pts.map(
          (p, i) =>
            p && (
              <circle
                key={i}
                cx={p[0]}
                cy={p[1]}
                r="4"
                fill="#fff"
                stroke={color}
                strokeWidth="2.5"
              />
            ),
        )}
      </svg>
      <div className="line-labels" style={{ gridTemplateColumns: `repeat(${data.length}, 1fr)` }}>
        {data.map((d) => (
          <small key={d.label}>{d.label}</small>
        ))}
      </div>
    </div>
  )
}
