import { useCallback, useEffect, useState } from 'react'
import { createOrder, getMyBookings, getSeats, holdSeat } from './api'
import { formatPrice } from './format'
import { openCheckout } from './razorpay'
import Countdown from './Countdown'
export default function SeatMap({ event, session, onBack, onNeedLogin }) {
  const [seats, setSeats] = useState([])
  const [mine, setMine] = useState([]) 
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selected, setSelected] = useState(null)
  const [holding, setHolding] = useState(false)
  const [holdError, setHoldError] = useState(null)
  const [payingSeat, setPayingSeat] = useState(null) 
  const [confirmingSeat, setConfirmingSeat] = useState(null) 
  const [payError, setPayError] = useState(null)
  const token = session?.token
  const loadSeats = useCallback(async () => {
    try {
      const [seatList, bookings] = await Promise.all([
        getSeats(event.id),
        token ? getMyBookings(token).catch(() => []) : Promise.resolve([]),
      ])
      setSeats(seatList)
      setMine(bookings.filter((b) => b.eventId === event.id))
      setError(null)
    } catch (e) {
      setError(e.message)
    }
  }, [event.id, token])
  useEffect(() => {
    loadSeats().finally(() => setLoading(false))
    const timer = setInterval(loadSeats, 10000)
    return () => clearInterval(timer)
  }, [loadSeats])
  useEffect(() => {
    if (confirmingSeat == null) return
    let tries = 0
    const timer = setInterval(async () => {
      tries += 1
      await loadSeats()
      if (tries >= 15) {
        setConfirmingSeat(null)
        setPayError(
          'Payment received, but confirmation is taking longer than usual. Refresh in a moment.',
        )
      }
    }, 2000)
    return () => clearInterval(timer)
  }, [confirmingSeat, loadSeats])
  useEffect(() => {
    if (
      confirmingSeat != null &&
      mine.some((b) => b.seatId === confirmingSeat && b.status === 'BOOKED')
    ) {
      setConfirmingSeat(null)
    }
  }, [mine, confirmingSeat])
  async function handleHold() {
    if (!token) {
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
      await holdSeat(event.id, selected.id, token)
      setSelected(null)
    } catch (e) {
      setHoldError(e.message)
    } finally {
      setHolding(false)
      loadSeats()
    }
  }
  async function handlePay(booking) {
    setPayError(null)
    setPayingSeat(booking.seatId)
    try {
      const order = await createOrder(event.id, booking.seatId, token)
      await openCheckout({
        order,
        email: session.email,
        description: `${event.name} · seat ${booking.rowLabel}${booking.seatNumber}`,
        onPaid: () => {
          setPayingSeat(null)
          setConfirmingSeat(booking.seatId)
        },
        onDismiss: () => setPayingSeat(null),
        onFailed: (message) => {
          setPayingSeat(null)
          setPayError(message ?? 'Payment failed')
        },
      })
    } catch (e) {
      setPayingSeat(null)
      setPayError(e.message)
    }
  }
  const mineBySeat = new Map(mine.map((b) => [b.seatId, b]))
  const rows = new Map()
  for (const seat of seats) {
    if (!rows.has(seat.rowLabel)) rows.set(seat.rowLabel, [])
    rows.get(seat.rowLabel).push(seat)
  }
  const busy = payingSeat != null || confirmingSeat != null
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
              const booking = mineBySeat.get(seat.id)
              const isMineHeld = booking?.status === 'HELD'
              const status = isMineHeld ? 'mine' : seat.status.toLowerCase()
              const isSelected =
                selected?.rowLabel === seat.rowLabel &&
                selected?.seatNumber === seat.seatNumber
              const who = booking ? ' (yours)' : ''
              return (
                <button
                  key={`${seat.rowLabel}${seat.seatNumber}`}
                  className={`seat ${status} ${isSelected ? 'selected' : ''}`}
                  disabled={seat.status !== 'AVAILABLE'}
                  onClick={() => setSelected(seat)}
                  title={`${seat.rowLabel}${seat.seatNumber} · ${seat.status}${who}`}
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
      {selected && (
        <div className="hold-box">
          <p>
            Selected seat {selected.rowLabel}
            {selected.seatNumber} · {formatPrice(selected.pricePaise)}
          </p>
          <button className="btn" onClick={handleHold} disabled={holding}>
            {holding
              ? 'Holding…'
              : token
                ? 'Hold this seat for 10 minutes'
                : 'Log in to hold this seat'}
          </button>
        </div>
      )}
      {holdError && <p className="note error">{holdError}</p>}
      {mine.length > 0 && (
        <div className="hold-box">
          <h3>Your seats for this event</h3>
          <ul className="my-seats">
            {mine.map((b) => (
              <li key={b.seatId}>
                <span>
                  {b.rowLabel}
                  {b.seatNumber} · {formatPrice(b.pricePaise)}
                </span>
                {b.status === 'HELD' ? (
                  <span className="seat-actions">
                    <Countdown
                      expiresAt={b.holdExpiresAt}
                      onExpire={() => setTimeout(loadSeats, 1500)}
                    />
                    {confirmingSeat === b.seatId ? (
                      <em>Confirming payment…</em>
                    ) : (
                      <button
                        className="btn small"
                        onClick={() => handlePay(b)}
                        disabled={busy}
                      >
                        {payingSeat === b.seatId ? 'Opening…' : 'Pay now'}
                      </button>
                    )}
                  </span>
                ) : (
                  <strong>Booked</strong>
                )}
              </li>
            ))}
          </ul>
          {payError && <p className="note error">{payError}</p>}
        </div>
      )}
    </div>
  )
}