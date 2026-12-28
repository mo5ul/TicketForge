import { useCallback, useEffect, useState } from 'react'
import { getMyBookings } from './api'
import { formatPrice } from './format'
import Countdown from './Countdown'
export default function MyBookings({ session, onBack }) {
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const load = useCallback(async () => {
    try {
      setItems(await getMyBookings(session.token))
      setError(null)
    } catch (e) {
      setError(e.message)
    }
  }, [session.token])
  useEffect(() => {
    load().finally(() => setLoading(false))
  }, [load])
  return (
    <div>
      <button className="back" onClick={onBack}>
        ← All events
      </button>
      <h2 className="event-title">My bookings</h2>
      {loading && <p className="note">Loading…</p>}
      {error && (
        <p className="note error">
          Could not load your bookings: {error}. Try logging in again.
        </p>
      )}
      {!loading && !error && items.length === 0 && (
        <p className="note">You have no held or booked seats yet.</p>
      )}
      <ul className="events">
        {items.map((b) => (
          <li key={b.seatId} className="card static">
            <h2>{b.eventName}</h2>
            <p className="venue">
              Seat {b.rowLabel}
              {b.seatNumber} · {formatPrice(b.pricePaise)}
            </p>
            <p className="date">
              {b.status === 'HELD' ? (
                <>
                  Held, <Countdown expiresAt={b.holdExpiresAt} onExpire={() => setTimeout(load, 1500)} />{' '}
                  left
                </>
              ) : (
                'Booked'
              )}
            </p>
          </li>
        ))}
      </ul>
    </div>
  )
}