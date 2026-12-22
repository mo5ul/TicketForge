import { useEffect, useState } from 'react'
import { getEvents } from './api'
import { formatDate } from './format'
import SeatMap from './SeatMap'
import './App.css'
export default function App() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [current, setCurrent] = useState(null)
  useEffect(() => {
    getEvents()
      .then(setEvents)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [])
  return (
    <div className="page">
      <header className="header">
        <h1>TicketForge</h1>
        <p>Pick an event, hold your seat, pay, done.</p>
      </header>
      {current ? (
        <SeatMap
          key={current.id}
          event={current}
          onBack={() => setCurrent(null)}
        />
      ) : (
        <>
          {loading && (
            <p className="note">
              Loading events… the server is on a free tier, so the first load
              can take up to a minute.
            </p>
          )}
          {error && (
            <p className="note error">Could not load events: {error}</p>
          )}
          <ul className="events">
            {events.map((ev) => (
              <li key={ev.id}>
                <button className="card" onClick={() => setCurrent(ev)}>
                  <h2>{ev.name}</h2>
                  <p className="venue">{ev.venue}</p>
                  <p className="date">{formatDate(ev.startsAt)}</p>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}