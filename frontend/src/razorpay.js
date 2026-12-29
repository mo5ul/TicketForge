let scriptPromise = null
function loadScript() {
  if (window.Razorpay) return Promise.resolve()
  if (!scriptPromise) {
    scriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://checkout.razorpay.com/v1/checkout.js'
      s.onload = resolve
      s.onerror = () => {
        scriptPromise = null
        reject(new Error('Could not load Razorpay checkout'))
      }
      document.body.appendChild(s)
    })
  }
  return scriptPromise
}
export async function openCheckout({ order, email, description, onPaid, onDismiss, onFailed }) {
  await loadScript()
  const rzp = new window.Razorpay({
    key: order.keyId,
    amount: order.amountPaise,
    currency: order.currency,
    order_id: order.orderId,
    name: 'TicketForge',
    description,
    prefill: { email },
    theme: { color: '#5b6cff' },
    handler: () => onPaid(),
    modal: { ondismiss: () => onDismiss?.() },
  })
  rzp.on('payment.failed', (response) =>
    onFailed?.(response.error?.description),
  )
  rzp.open()
}