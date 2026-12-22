import { useEffect, useState } from 'react'
import { getSeats } from './api'
import { formatPrice } from './format'
export default function SeatMap({ event, onBack }) {
  const [seats, setSeats] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)
  useEffect(() => {
    getSeats(event.id)
      .then(setSeats)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [event.id])
  const rows = new Map()
  for (const seat of seats) {
    if (!rows.has(seat.rowLabel)) rows.set(seat.rowLabel, [])
    rows.get(seat.rowLabel).push(seat)
  }
  return (
    <div>
      <button className="back" onClick={onBack}>
        ← All events
      </button>
      <h2 className="event-title">{event.name}</h2>
      <p className="venue">{event.venue}</p>
      {loading && <p className="note">Loading seats…</p>}
      {error && <p className="note error">Could not load seats: {error}</p>}
      <div className="stage">STAGE</div>
      <div className="seat-grid">
        {[...rows.entries()].map(([label, rowSeats]) => (
          <div key={label} className="seat-row">
            <span className="row-label">{label}</span>
            {rowSeats.map((seat) => {
              const status = seat.status.toLowerCase()
              const isSelected = selected?.rowLabel === seat.rowLabel &&
                selected?.seatNumber === seat.seatNumber
              return (
                <button
                  key={`${seat.rowLabel}${seat.seatNumber}`}
                  className={`seat ${status} ${isSelected ? 'selected' : ''}`}
                  disabled={seat.status !== 'AVAILABLE'}
                  onClick={() => setSelected(seat)}
                  title={`${seat.rowLabel}${seat.seatNumber} · ${seat.status}`}
                >
                  {seat.seatNumber}
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <div className="legend">
        <span><i className="dot available" /> Available</span>
        <span><i className="dot held" /> Held</span>
        <span><i className="dot booked" /> Booked</span>
      </div>
      {selected && (
        <p className="summary">
          Selected seat {selected.rowLabel}
          {selected.seatNumber} · {formatPrice(selected.pricePaise)}
        </p>
      )}
    </div>
  )
}