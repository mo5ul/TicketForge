# TicketForge

[![Tests](https://github.com/mo5ul/TicketForge/actions/workflows/test.yml/badge.svg)](https://github.com/mo5ul/TicketForge/actions/workflows/test.yml)

A seat-booking system, like the one behind a concert or movie booking site. Users pick a specific seat, hold it for ten minutes, pay online, and the seat is theirs. Its core guarantee: **a seat is never sold twice**, even when many people go for it at the same moment.

**Live site:** https://ticketforge-sable.vercel.app
**Live API:** https://ticketforge-t4v7.onrender.com/api/events

> Hosted on free tiers. The first request after a quiet period can take up to about 90 seconds while the API wakes up. Payments run in Razorpay **test mode**, so no real money moves.

## Contents

- [The problem](#the-problem)
- [How a booking works](#how-a-booking-works)
- [How it prevents double booking](#how-it-prevents-double-booking)
- [Features](#features)
- [Architecture](#architecture)
- [Tests](#tests)
- [API](#api)
- [Tech stack](#tech-stack)
- [Run it locally](#run-it-locally)
- [Configuration](#configuration)
- [Deployment](#deployment)
- [Design decisions and limitations](#design-decisions-and-limitations)

## The problem

When a popular event opens, thousands of people click at the same moment, often on the same seat. A booking system has to guarantee that **a seat is never sold to two people**, and that guarantee must survive:

- many simultaneous requests for one seat
- a user who double-clicks or retries
- a payment provider that sends the same "payment succeeded" notification more than once
- a seat that someone held but never paid for

A naive "check if the seat is free, then mark it taken" fails here, because two requests can both see "free" before either writes. This project is built around solving that properly.

## How a booking works

```
Available ──hold──▶ Held (10 min) ──payment confirmed──▶ Booked
                       │
                       └──time runs out──▶ Available
```

1. An admin creates an event. The seat grid (rows by seats) is generated in a single transaction.
2. A user **holds** a seat. It is reserved for them for 10 minutes, and a countdown is shown. The hold is remembered if the page is reloaded.
3. The user creates a **Razorpay order** for the held seat and pays in Razorpay Checkout. The browser only ever sees the public key id.
4. Razorpay calls a **webhook**. The server verifies the signature and books the seat, exactly once, even if the webhook is delivered repeatedly. The browser's own "payment done" callback is not trusted. It only starts polling until the seat shows as Booked.
5. If the user never pays, a scheduled job releases the hold and the seat becomes available again.

## How it prevents double booking

| Mechanism | What it protects against |
|---|---|
| **Row locking.** Holding, ordering and booking lock the seat's database row (`SELECT ... FOR UPDATE`). | Concurrent requests for one seat. They are processed one at a time, and the later ones see the seat is taken. |
| **Optimistic locking as a backstop.** A `@Version` column makes any stale write fail. | A code path that ever bypasses the row lock. |
| **Idempotent payments.** The webhook locks the payment row, and the provider's payment id is unique in the database. | A retried or duplicated webhook booking twice. |
| **Signed webhooks.** HMAC-SHA256 signature, verified in constant time. | Anyone other than Razorpay triggering a booking. |
| **Expiry handled in the data.** A hold whose time has passed counts as available, in the booking logic and in the seat map. | Correctness depending on the cleanup job. Seats never stay stuck as "held". |

## Features

**Backend**
- JWT authentication with `USER` and `ADMIN` roles (BCrypt password hashing)
- Event and seat-grid creation (admin)
- 10-minute seat holds, with a scheduled job (every 60 seconds) that releases expired holds
- Razorpay order creation for held seats (test mode)
- Signed, idempotent payment webhook
- "My bookings" endpoint listing a user's held and booked seats
- Manual booking override (admin only)
- Consistent JSON error responses from a global exception handler
- CORS restricted to configured origins
- Versioned database schema with Flyway
- Money stored as integer paise, never floats

**Frontend (React)**
- Event list and a live seat map (available, held by you, held by someone else, booked)
- Login and sign-up
- Hold a seat with a countdown, remembered across reloads
- Pay with Razorpay Checkout, with the seat marked Booked once the webhook is processed
- My bookings page

## Architecture

```mermaid
flowchart LR
    B["Browser<br/>React + Vite<br/>(Vercel)"] -->|"REST + JWT"| A["Spring Boot API<br/>(Docker on Render)"]
    A -->|"JPA, Flyway"| D[("PostgreSQL<br/>(Neon)")]
    B -->|"Checkout, public key only"| R[Razorpay]
    R -->|"signed webhook"| A
```

The schema is managed only by Flyway migrations (`V1__init.sql`, `V2__payments.sql`), and Hibernate runs with `ddl-auto: validate`, so the database is never changed behind your back.

## Tests

16 tests run against a real PostgreSQL instance started by Testcontainers, not an in-memory fake. The key concurrency tests were also run with their locks removed to confirm they fail.

| Scenario | Expected result |
|---|---|
| 200 threads hold the same seat | exactly 1 succeeds |
| 200 duplicate confirmations of one hold | exactly 1 succeeds |
| Confirmations racing holds by other users | no other user gets the seat |
| 200 users compete for a seat whose hold expired | exactly 1 wins, late confirmations fail |
| 50 simultaneous deliveries of the same webhook | the booking is applied exactly once |
| Tampered, unsigned or wrongly signed webhook | rejected |
| My bookings after holds expire or other users hold seats | expired holds and other users' seats are excluded |
| Seat map with live holds, expired holds, booked and untouched seats | live hold stays held, expired hold shows as available, booked and untouched seats unchanged |
| Validation, conflict and unexpected errors | consistent JSON, no internal details leaked |

They run automatically on every push with GitHub Actions.

## API

| Method | Path | Access | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | public | Create account, returns JWT |
| POST | `/api/auth/login` | public | Log in, returns JWT (`accessToken`) |
| GET | `/api/events` | public | List events |
| GET | `/api/events/{id}/seats` | public | Seat map with status |
| POST | `/api/events` | admin | Create event and seat grid |
| POST | `/api/events/{eventId}/seats/{seatId}/hold` | user | Hold a seat for 10 minutes |
| GET | `/api/me/bookings` | user | List my held and booked seats |
| POST | `/api/events/{eventId}/seats/{seatId}/order` | user | Create a Razorpay order |
| POST | `/api/events/{eventId}/seats/{seatId}/confirm` | admin | Manual booking override |
| POST | `/api/payments/webhook` | signature | Razorpay payment callback |

Seat status is `AVAILABLE`, `HELD` or `BOOKED`. Authenticated requests send `Authorization: Bearer <token>`.

## Tech stack

| | |
|---|---|
| **Backend** | Java 21, Spring Boot 4, Spring Security, Spring Data JPA, PostgreSQL 16, Flyway, Razorpay, JUnit 5, Testcontainers |
| **Frontend** | React, Vite |
| **Delivery** | Docker, GitHub Actions, Render (API), Neon (database), Vercel (frontend) |

## Run it locally

**You need:** Java 21, Docker and Node.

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

The app opens on http://localhost:5173. Use Razorpay **test** keys only. To receive payment webhooks on your own machine, expose the API with a tunnel (for example ngrok) and register `https://<tunnel>/api/payments/webhook` in the Razorpay test dashboard.

## Configuration

Secrets are read from environment variables and are never committed.

| Variable | Purpose | Default |
|---|---|---|
| `JWT_SECRET` | Signing key for tokens (use a long random value) | none |
| `RAZORPAY_KEY_ID` | Razorpay test key id (the public half) | none |
| `RAZORPAY_KEY_SECRET` | Razorpay test key secret | none |
| `RAZORPAY_WEBHOOK_SECRET` | Verifies webhook signatures | none |
| `CORS_ALLOWED_ORIGINS` | Comma-separated browser origins allowed to call the API | `http://localhost:5173` |
| `DB_URL`, `DB_USER`, `DB_PASSWORD` | Database connection (set in production) | local Docker database |
| `PORT` | HTTP port | `8080` |
| `VITE_API_URL` | Frontend only: API address | live API |

## Deployment

- **API:** Docker multi-stage build on Render. Pushing to `main` redeploys it automatically.
- **Database:** Neon PostgreSQL.
- **Frontend:** the `frontend` folder on Vercel. Its address must be listed in the API's `CORS_ALLOWED_ORIGINS`.
- **Payments:** a webhook in the Razorpay test dashboard points at the deployed API.

## Design decisions and limitations

- Pessimistic locking is used on the hot path because a popular seat is high contention.
- The Razorpay order call happens while a row lock is held. That is acceptable at this scale. At higher load I would create the order outside the transaction.
- Payments run in Razorpay test mode. The webhook flow has been verified end to end on the live deployment: a test payment on the live site made the server book the seat with no manual confirm.
- Errors use one consistent JSON shape (`status`, `error`, `message`) via a global exception handler.
- CORS is restricted to configured origins (`CORS_ALLOWED_ORIGINS`).
- Not built yet: rate limiting, email notifications, retries and clearer handling for failed payments.

More notes are in [`DECISIONS.md`](DECISIONS.md).

## Author

Mohul Roy Chowdhury ([mo5ul](https://github.com/mo5ul)) · [LinkedIn](https://www.linkedin.com/in/mohul-roy-chowdhury-374b79326)