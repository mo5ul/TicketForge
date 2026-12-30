export const API_URL =
  import.meta.env.VITE_API_URL ?? 'https://ticketforge-t4v7.onrender.com'
export const SESSION_EXPIRED_EVENT = 'ticketforge:session-expired'
const SESSION_KEY = 'ticketforge.session'
export function loadSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY))
  } catch {
    return null
  }
}
export function saveSession(session) {
  try {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session))
    else localStorage.removeItem(SESSION_KEY)
  } catch {
  }
}
async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {}
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  })
  if (res.status === 401 && token) {
    saveSession(null)
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT))
    throw new Error('Your login has expired. Please log in again.')
  }
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) {
    throw new Error(data?.message ?? `Server returned ${res.status}`)
  }
  return data
}
export const getEvents = () => request('/api/events')
export const getSeats = (eventId) => request(`/api/events/${eventId}/seats`)
async function authenticate(path, email, password) {
  const data = await request(path, { method: 'POST', body: { email, password } })
  const token = data.token ?? data.accessToken
  if (!token) throw new Error('Login response had no token')
  return { token, email }
}
export const login = (email, password) =>
  authenticate('/api/auth/login', email, password)
export const register = (email, password) =>
  authenticate('/api/auth/register', email, password)
export const holdSeat = (eventId, seatId, token) =>
  request(`/api/events/${eventId}/seats/${seatId}/hold`, {
    method: 'POST',
    token,
  })
export const getMyBookings = (token) => request('/api/me/bookings', { token })
export const createOrder = (eventId, seatId, token) =>
  request(`/api/events/${eventId}/seats/${seatId}/order`, {
    method: 'POST',
    token,
  })