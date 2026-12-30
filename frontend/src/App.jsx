import { useEffect, useState } from 'react'
import { getEvents, loadSession, saveSession } from './api'
import { formatDate } from './format'
import SeatMap from './SeatMap'
import AuthForm from './AuthForm'
import MyBookings from './MyBookings'
import './App.css'
const RETRY_EVERY_MS = 4000
const GIVE_UP_AFTER_MS = 3 * 60 * 1000
export default function App() {
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [waking, setWaking] = useState(false)
  const [error, setError] = useState(null)
  const [current, setCurrent] = useState(null)
  const [session, setSession] = useState(loadSession)
  const [showAuth, setShowAuth] = useState(false)
  const [showBookings, setShowBookings] = useState(false)
  useEffect(() => {
    let cancelled = false
    let timer
    const startedAt = Date.now()
    async function load() {
      try {
        const data = await getEvents()
        if (cancelled) return
        setEvents(data)
        setError(null)
        setWaking(false)
        setLoading(false)
      } catch (e) {
        if (cancelled) return
        const unreachable = e instanceof TypeError
        if (unreachable && Date.now() - startedAt < GIVE_UP_AFTER_MS) {
          setWaking(true)
          timer = setTimeout(load, RETRY_EVERY_MS)
        } else {
          setError(e.message)
          setWaking(false)
          setLoading(false)
        }
      }
    }
    load()
    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [])
  function handleAuthed(newSession) {
    saveSession(newSession)
    setSession(newSession)
    setShowAuth(false)
  }
  function logout() {
    saveSession(null)
    setSession(null)
    setShowBookings(false)
  }
  function goHome() {
    setCurrent(null)
    setShowBookings(false)
  }
  let content
  if (showAuth && !session) {
    content = (
      <AuthForm onAuthed={handleAuthed} onCancel={() => setShowAuth(false)} />
    )
  } else if (showBookings && session) {
    content = <MyBookings session={session} onBack={goHome} />
  } else if (current) {
    content = (
      <SeatMap
        key={current.id}
        event={current}
        session={session}
        onBack={goHome}
        onNeedLogin={() => setShowAuth(true)}
      />
    )
  } else {
    content = (
      <>
        {loading && !waking && <p className="note">Loading events…</p>}
        {waking && (
          <p className="note">
            Waking up the server… it runs on a free tier and sleeps when idle,
            so this can take a minute or two. Retrying automatically.
          </p>
        )}
        {error && <p className="note error">Could not load events: {error}</p>}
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
    )
  }
  return (
    <div className="page">
      <header className="header">
        <div>
          <h1>TicketForge</h1>
          <p>Pick an event, hold your seat, pay, done.</p>
        </div>
        <div className="account">
          {session ? (
            <>
              <button
                className="btn secondary"
                onClick={() => {
                  setCurrent(null)
                  setShowBookings(true)
                }}
              >
                My bookings
              </button>
              <span>{session.email}</span>
              <button className="btn secondary" onClick={logout}>
                Log out
              </button>
            </>
          ) : (
            <button className="btn" onClick={() => setShowAuth(true)}>
              Log in
            </button>
          )}
        </div>
      </header>
      {content}
    </div>
  )
}