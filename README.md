# TicketForge
![Tests](https://github.com/mo5ul/TicketForge/actions/workflows/test.yml/badge.svg)
A ticket-booking backend (Spring Boot 4, Java 21, PostgreSQL) built around one hard problem: **no seat is ever sold twice, even under concurrent requests.**
## How it works
1. An admin creates an event; the service generates the seat grid in one transaction.
2. A user **holds** a seat for 10 minutes.
3. The user creates a **Razorpay order** for the held seat (test mode).
4. Razorpay calls a **signed webhook**; the seat is booked exactly once, even if the webhook is retried.
5. A scheduled job releases expired holds.
## Concurrency design
- Holds, orders and bookings lock the seat row with `SELECT ... FOR UPDATE`.
- `@Version` optimistic locking is the backstop if the lock is ever bypassed.
- Webhook processing locks the payment row, and `provider_payment_id` is unique in the database.
- Tests run against real PostgreSQL via Testcontainers. Removing a lock makes the matching test fail:
  - 200 threads holding one seat: exactly 1 wins
  - 200 duplicate confirms: exactly 1 wins
  - 50 concurrent webhook deliveries: exactly 1 applies the booking
## Security
- Stateless JWT auth, BCrypt passwords, USER / ADMIN roles
- Webhook authenticated by HMAC-SHA256 signature, compared in constant time
- Secrets only in environment variables, never in the repo
## Run it
```powershell
docker compose up -d
# set JWT_SECRET, RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
.\mvnw.cmd spring-boot:run
.\mvnw.cmd test
```
## Stack
Java 21, Spring Boot 4, Spring Security, Spring Data JPA, PostgreSQL 16, Flyway, Testcontainers, Razorpay, GitHub Actions.