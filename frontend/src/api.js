export const API_URL =
  import.meta.env.VITE_API_URL ?? 'https://ticketforge-t4v7.onrender.com'

export async function getEvents() {
  const res = await fetch(`${API_URL}/api/events`)
  if (!res.ok) throw new Error(`Server returned ${res.status}`)
  return res.json()
}