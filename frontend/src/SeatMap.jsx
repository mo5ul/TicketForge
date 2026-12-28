import { useCallback, useEffect, useState } from 'react'
import { getSeats, holdSeat } from './api'
import { formatPrice } from './format'
function useCountdown(expiresAt) {
  const [, setTick] = useState(0)
  useEffect(() => {
    if (!expiresAt) return
    const timer = setInterval(() => setTick((n) => n + 1), 1000)
    return () => clearInterval(timer)
  }, [expiresAt])

  if (!expiresAt) return null
  return Math.max(0, Math.floor((new Date(expiresAt) - Date.now()) / 1000))
}
function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60)
  const s = String(totalSeconds % 60).padStart(2, '0')
  return `${m}:${s}`
}
export default function SeatMap({ event, session, onBack, onNeedLogin }) {
  const [seats, setSeats] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)
  const [hold, setHold] = useState(null)
  const [holding, setHolding] = useState(false)
  const [holdError, setHoldError] = useState(null)
  const loadSeats = useCallback(
    () =>
      getSeats(event.id)
        .then(setSeats)
        .catch((e) => setError(e.message)),
    [event.id],
  )
  useEffect(() => {
    loadSeats().finally(() => setLoading(false))
  }, [loadSeats])
  const remaining = useCountdown(hold?.expiresAt)
  useEffect(() => {
    if (hold && remaining === 0) {
      setHold(null)
      loadSeats()
    }
  }, [hold, remaining, loadSeats])
  async function handleHold() {
    if (!session) {
      onNeedLogin()
      return
    }
    if (selected.id == null) {
      setHoldError('This seat has no id in the data, so it cannot be held.')
      return
    }
    setHolding(true)
    setHoldError(null)
    try {
      const result = await holdSeat(event.id, selected.id, session.token)
      setHold({ seatId: result.seatId, expiresAt: result.holdExpiresAt })
      setSelected(null)
    } catch (e) {
      setHoldError(e.message)
    } finally {
      setHolding(false)
      loadSeats()
    }
  }
  const rows = new Map()
  for (const seat of seats) {
    if (!rows.has(seat.rowLabel)) rows.set(seat.rowLabel, [])
    rows.get(seat.rowLabel).push(seat)
  }
  const heldSeat = hold ? seats.find((s) => s.id === hold.seatId) : null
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
              const isMine = hold && seat.id === hold.seatId
              const status = isMine ? 'mine' : seat.status.toLowerCase()
              const isSelected =
                selected?.rowLabel === seat.rowLabel &&
                selected?.seatNumber === seat.seatNumber
              return (
                <button
                  key={`${seat.rowLabel}${seat.seatNumber}`}
                  className={`seat ${status} ${isSelected ? 'selected' : ''}`}
                  disabled={seat.status !== 'AVAILABLE'}
                  onClick={() => setSelected(seat)}
                  title={`${seat.rowLabel}${seat.seatNumber} · ${isMine ? 'HELD BY YOU' : seat.status}`}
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
        <span><i className="dot mine" /> Held by you</span>
        <span><i className="dot held" /> Held by someone</span>
        <span><i className="dot booked" /> Booked</span>
      </div>
      {hold && (
        <div className="hold-box">
          <p>
            Seat {heldSeat ? `${heldSeat.rowLabel}${heldSeat.seatNumber}` : hold.seatId}{' '}
            is held for you.
          </p>
          <p className="countdown">{formatClock(remaining ?? 0)} left</p>
          <p className="note">Checkout comes in the next step.</p>
        </div>
      )}
      {selected && !hold && (
        <div className="hold-box">
          <p>
            Selected seat {selected.rowLabel}
            {selected.seatNumber} · {formatPrice(selected.pricePaise)}
          </p>
          <button className="btn" onClick={handleHold} disabled={holding}>
            {holding
              ? 'Holding…'
              : session
                ? 'Hold this seat for 10 minutes'
                : 'Log in to hold this seat'}
          </button>
        </div>
      )}
      {holdError && <p className="note error">{holdError}</p>}
    </div>
  )
}