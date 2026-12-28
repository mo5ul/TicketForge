import { useEffect, useRef, useState } from 'react'
function secondsLeft(expiresAt) {
  return Math.max(0, Math.floor((new Date(expiresAt) - Date.now()) / 1000))
}
function formatClock(totalSeconds) {
  const m = Math.floor(totalSeconds / 60)
  const s = String(totalSeconds % 60).padStart(2, '0')
  return `${m}:${s}`
}
export default function Countdown({ expiresAt, onExpire }) {
  const [left, setLeft] = useState(() => secondsLeft(expiresAt))
  const onExpireRef = useRef(onExpire)
  useEffect(() => {
    onExpireRef.current = onExpire
  })
  useEffect(() => {
    const timer = setInterval(() => {
      const s = secondsLeft(expiresAt)
      setLeft(s)
      if (s === 0) {
        clearInterval(timer)
        onExpireRef.current?.()
      }
    }, 1000)
    return () => clearInterval(timer)
  }, [expiresAt])
  return <span className="countdown-small">{formatClock(left)}</span>
}