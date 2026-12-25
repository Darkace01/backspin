import { useState } from 'react'

export interface Column {
  label: string
  axis?: string
  value: number
  display: string
}

function niceMax(value: number): number {
  if (value <= 0) return 1
  const unit = 10 ** Math.floor(Math.log10(value))
  return [1, 2, 2.5, 5, 10].map((n) => n * unit).find((n) => n >= value) ?? value
}

export function ColumnChart({ columns, heading }: { columns: Column[]; heading: string }) {
  const [active, setActive] = useState<number | null>(null)
  const max = niceMax(Math.max(...columns.map((c) => c.value)))
  const shown = active === null ? null : columns[active]
  return (
    <figure className="chart">
      <div className="plot" onMouseLeave={() => setActive(null)}>
        {[1, 0.5].map((f) => (
          <span key={f} className="grid-line" style={{ bottom: `${f * 100}%` }}>
            {(max * f).toLocaleString('en')}
          </span>
        ))}
        <div className="columns">
          {columns.map((c, i) => (
            <div
              key={c.label}
              className={active === i ? 'column is-active' : 'column'}
              tabIndex={0}
              role="img"
              aria-label={`${c.label}: ${c.display}`}
              onMouseEnter={() => setActive(i)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            >
              <span style={{ height: `${(c.value / max) * 100}%` }} />
            </div>
          ))}
        </div>
        {shown && active !== null && (
          <span className="tooltip" style={{ left: `${Math.min(88, Math.max(12, ((active + 0.5) / columns.length) * 100))}%` }}>
            <strong>{shown.display}</strong> {shown.label}
          </span>
        )}
      </div>
      <div className="axis">
        {columns.map((c) => (
          <span key={c.label}>{c.axis}</span>
        ))}
      </div>
      <TableView heading={heading} rows={columns.map((c) => [c.label, c.display])} />
    </figure>
  )
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? 'am' : 'pm'}`

export function ListeningClock({ grid }: { grid: number[][] }) {
  const [active, setActive] = useState<[number, number] | null>(null)
  const max = Math.max(1, ...grid.flat())
  return (
    <figure className="chart">
      <div className="clock" onMouseLeave={() => setActive(null)}>
        {grid.map((row, d) => (
          <div className="clock-row" key={DAYS[d]}>
            <span className="clock-day">{DAYS[d]}</span>
            {row.map((value, h) => (
              <span
                key={h}
                className="clock-cell"
                style={{ background: value ? `color-mix(in oklab, var(--series) ${12 + (value / max) * 88}%, var(--surface))` : undefined }}
                onMouseEnter={() => setActive([d, h])}
              />
            ))}
          </div>
        ))}
        <div className="clock-row clock-hours">
          <span className="clock-day" />
          {Array.from({ length: 24 }, (_, h) => (
            <span key={h}>{h % 6 === 0 ? hourLabel(h) : ''}</span>
          ))}
        </div>
      </div>
      <p className="muted chart-read" aria-live="polite">
        {active
          ? `${DAYS[active[0]]} ${hourLabel(active[1])}: ${grid[active[0]]![active[1]]!.toLocaleString('en')} plays`
          : 'Stronger colour means more plays. Point at a square to see the number.'}
      </p>
      <TableView
        heading="Plays by day and hour"
        rows={grid.flatMap((row, d) => row.map((v, h) => [`${DAYS[d]} ${hourLabel(h)}`, v.toLocaleString('en')] as [string, string]))}
      />
    </figure>
  )
}

function TableView({ heading, rows }: { heading: string; rows: [string, string][] }) {
  return (
    <details className="table-view">
      <summary>See the numbers</summary>
      <table>
        <caption>{heading}</caption>
        <tbody>
          {rows.map(([label, value]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              <td>{value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  )
}
