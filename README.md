# TicketForge

![Tests](https://github.com/mo5ul/TicketForge/actions/workflows/test.yml/badge.svg)

TicketForge is a ticket-booking system, like the one behind a concert or movie booking site. Users pick a specific seat, hold it for a few minutes, pay online, and the seat is theirs. The backend is built with Java 21, Spring Boot 4 and PostgreSQL, with a React frontend.

**Live demo (API):** https://ticketforge-t4v7.onrender.com/api/events
Hosted on a free tier: the first request after inactivity can take up to ~90 seconds while the app wakes up.

## The Problem

When a popular event opens, thousands of people click at the same moment, often on the same seat. A booking system has to guarantee that **a seat is never sold to two people**, and that guarantee must survive:

- many simultaneous requests for one seat
- a user who double-clicks or retries
- a payment provider that sends the same "payment succeeded" notification more than once
- a seat that someone held but never paid for

A naive "check if the seat is free, then mark it taken" fails here, because two requests can both see "free" before either writes. This project is built around solving that properly.

## How a Booking Works

1. An admin creates an event. The seat grid (rows by seats) is generated in a single transaction.
2. A user **holds** a seat. It is reserved for them for 10 minutes.
3. The user creates a **Razorpay order** for the held seat and pays.
4. Razorpay calls a **webhook**. The server verifies the signature and books the seat, exactly once, even if the webhook is delivered repeatedly.
5. If the user never pays, a scheduled job releases the hold and the seat becomes available again.

## How It Prevents Double Booking

- **Row locking.** Holding, ordering and booking lock the seat's database row (`SELECT ... FOR UPDATE`), so concurrent requests are processed one at a time and the later ones see the seat is taken.
- **Optimistic locking as a backstop.** A `@Version` column makes any stale write fail, even if the row lock were ever bypassed.
- **Idempotent payments.** The webhook locks the payment row, and the provider's payment id is unique in the database, so a retried webhook cannot book twice.
- **Signed webhooks.** Each webhook carries an HMAC-SHA256 signature, verified in constant time, so only Razorpay can trigger a booking.
- **Expiry handled in the data.** A hold whose time has passed is treated as available, so correctness does not depend on the cleanup job running.

## Features

- JWT authentication with USER and ADMIN roles
- Event and seat-grid creation (admin)
- 10-minute seat holds with automatic release of expired holds
- Razorpay order creation for held seats (test mode)
- Signed, idempotent payment webhook
- "My bookings" endpoint listing a user's held and booked seats
- Consistent JSON error responses from a global exception handler
- CORS restricted to configured origins
- Manual booking override (admin only)
- Versioned database schema with Flyway
- Money stored as integer paise, never floats
- React frontend: event list, live seat map (available, held, booked) and login / sign-up

## Proof: Tests

Tests run against a real PostgreSQL instance started by Testcontainers, not an in-memory fake. The key concurrency tests were also run with their locks removed to confirm they fail.

| Scenario | Expected result |
|---|---|
| 200 threads hold the same seat | exactly 1 succeeds |
| 200 duplicate confirmations of one hold | exactly 1 succeeds |
| Confirmations racing holds by other users | no other user gets the seat |
| 200 users compete for a seat whose hold expired | exactly 1 wins, late confirmations fail |
| 50 simultaneous deliveries of the same webhook | the booking is applied exactly once |
| Tampered, unsigned or wrongly signed webhook | rejected |
| My bookings after holds expire or other users hold seats | expired holds and other users' seats are excluded |
| Validation, conflict and unexpected errors | consistent JSON, no internal details leaked |

15 tests, run automatically on every push with GitHub Actions.

## API

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | /api/auth/register | public | Create account, returns JWT |
| POST | /api/auth/login | public | Log in, returns JWT |
| GET | /api/events | public | List events |
| GET | /api/events/{id}/seats | public | Seat map with status |
| POST | /api/events | admin | Create event and seat grid |
| POST | /api/events/{eventId}/seats/{seatId}/hold | user | Hold a seat for 10 minutes |
| GET | /api/me/bookings | user | List my held and booked seats |
| POST | /api/events/{eventId}/seats/{seatId}/order | user | Create a Razorpay order |
| POST | /api/events/{eventId}/seats/{seatId}/confirm | admin | Manual booking override |
| POST | /api/payments/webhook | signature | Razorpay payment callback |

## Tech Stack

**Backend:** Java 21, Spring Boot 4, Spring Security, Spring Data JPA, PostgreSQL 16, Flyway, Razorpay, JUnit 5, Testcontainers.
**Frontend:** React, Vite.
**Delivery:** Docker, GitHub Actions, Render, Neon.

## Run It

Backend:

```powershell
docker compose up -d
# set JWT_SECRET, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
.\mvnw.cmd spring-boot:run
.\mvnw.cmd test
```

Frontend (talks to the live API by default; set `VITE_API_URL` to use a local backend):

```powershell
cd frontend
npm install
npm run dev
```

## Design Decisions and Limitations

- Pessimistic locking is used on the hot path because a popular seat is high contention.
- The Razorpay order call happens while a row lock is held. That is acceptable at this scale; at higher load I would create the order outside the transaction.
- Payments run in Razorpay test mode. The webhook flow has been verified end to end on the live deployment: a test payment on the live site made the server book the seat with no manual confirm.
- Errors use one consistent JSON shape (`status`, `error`, `message`) via a global exception handler.
- CORS is restricted to configured origins (`CORS_ALLOWED_ORIGINS`).
- Not built yet: seat holding and checkout in the frontend, a deployed frontend, rate limiting, email notifications.

## Author

Mohul Roy Chowdhury ([mo5ul](https://github.com/mo5ul)) 
