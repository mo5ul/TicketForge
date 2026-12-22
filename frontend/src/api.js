export const API_URL =
  import.meta.env.VITE_API_URL ?? 'https://ticketforge-t4v7.onrender.com'
async function get(path) {
  const res = await fetch(`${API_URL}${path}`)
  if (!res.ok) throw new Error(`Server returned ${res.status}`)
  return res.json()
}
export const getEvents = () => get('/api/events')
export const getSeats = (eventId) => get(`/api/events/${eventId}/seats`)