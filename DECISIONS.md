# Design decisions

Short notes on why TicketForge is built the way it is.

## Locking in the database, not the app
Seat holds and bookings lock the seat row with `SELECT ... FOR UPDATE`. An application-level lock stops working as soon as there is more than one server instance. A row lock in PostgreSQL holds no matter how many instances run. A `@Version` column is kept as a second line of defence.

## Only the webhook books a seat
The browser's "payment successful" callback can be faked or lost, so it is never trusted. The server books the seat only after Razorpay's signed webhook arrives. The webhook handler is idempotent: it locks the payment row, and the provider's payment id is unique in the database.

## Expiry lives in the data
A hold whose time has passed counts as available everywhere, including the seat map. A scheduled job still cleans up every 60 seconds, but correctness does not depend on it.

## Money as integer paise
Prices are stored as whole numbers of paise. Floating point would introduce rounding errors.

## Known limitation: Razorpay call under a lock
The Razorpay order is created while the seat row is locked. That is fine at this scale. At higher load I would create the order outside the transaction.
