package com.mo5ul.ticketforge.payment;
import static org.assertj.core.api.Assertions.assertThat;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.atomic.AtomicInteger;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.HttpStatus;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import com.mo5ul.ticketforge.event.Event;
import com.mo5ul.ticketforge.event.EventRepository;
import com.mo5ul.ticketforge.event.EventSeat;
import com.mo5ul.ticketforge.event.EventSeatRepository;
import com.mo5ul.ticketforge.event.SeatStatus;
import com.mo5ul.ticketforge.user.User;
import com.mo5ul.ticketforge.user.UserRepository;
@SpringBootTest
@Testcontainers
class WebhookIdempotencyTest {
    private static final String WEBHOOK_SECRET = "test-webhook-secret";
    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16");
    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        registry.add("app.jwt.secret", () -> "dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQ=");
        registry.add("app.razorpay.key-id", () -> "rzp_test_dummy");
        registry.add("app.razorpay.key-secret", () -> "dummy_secret");
        registry.add("app.razorpay.webhook-secret", () -> WEBHOOK_SECRET);
    }
    @Autowired WebhookController controller;
    @Autowired WebhookService service;
    @Autowired EventRepository events;
    @Autowired EventSeatRepository seats;
    @Autowired UserRepository users;
    @Autowired PaymentRepository payments;
    private record Fixture(Long seatId, String orderId, String body) {}
    private Fixture fixture() {
        Event event = events.save(new Event("T", "V", Instant.now().plusSeconds(86400)));
        EventSeat seat = seats.save(new EventSeat(event.getId(), "A", 1, 50000));
        User user = users.save(new User(UUID.randomUUID() + "@test.com", "x"));
        EventSeat held = seats.findById(seat.getId()).orElseThrow();
        held.hold(user.getId(), Instant.now().plusSeconds(600));
        seats.save(held);
        String orderId = "order_" + UUID.randomUUID().toString().replace("-", "");
        payments.save(new Payment(seat.getId(), user.getId(), 50000, orderId));
        String body = "{\"event\":\"payment.captured\",\"payload\":{\"payment\":{\"entity\":"
                + "{\"id\":\"pay_" + UUID.randomUUID().toString().replace("-", "")
                + "\",\"order_id\":\"" + orderId + "\"}}}}";
        return new Fixture(seat.getId(), orderId, body);
    }
    private String sign(String body) {
        return WebhookSignatureVerifier.sign(body, WEBHOOK_SECRET);
    }
    @Test
    void validWebhookBooksTheSeatAndMarksPaid() {
        Fixture f = fixture();
        var response = controller.webhook(f.body(), sign(f.body()));
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.OK);
        assertThat(seats.findById(f.seatId()).orElseThrow().getStatus()).isEqualTo(SeatStatus.BOOKED);
        assertThat(payments.findByProviderOrderId(f.orderId()).orElseThrow().isPaid()).isTrue();
    }
    @Test
    void badSignatureIsRejectedAndChangesNothing() {
        Fixture f = fixture();
        var response = controller.webhook(f.body(), "not-a-real-signature");
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.BAD_REQUEST);
        assertThat(seats.findById(f.seatId()).orElseThrow().getStatus()).isEqualTo(SeatStatus.HELD);
        assertThat(payments.findByProviderOrderId(f.orderId()).orElseThrow().isPaid()).isFalse();
    }
    @Test
    void fiftyConcurrentDeliveriesBookExactlyOnce() throws Exception {
        Fixture f = fixture();
        int n = 50;
        ExecutorService pool = Executors.newFixedThreadPool(n);
        CountDownLatch ready = new CountDownLatch(n);
        CountDownLatch go = new CountDownLatch(1);
        AtomicInteger applied = new AtomicInteger();
        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < n; i++) {
            futures.add(pool.submit(() -> {
                ready.countDown();
                go.await();
                if (service.handle(f.body())) {
                    applied.incrementAndGet();
                }
                return null;
            }));
        }
        ready.await();
        go.countDown();
        for (Future<?> fut : futures) fut.get();
        pool.shutdown();
        assertThat(applied.get()).isEqualTo(1);
        assertThat(seats.findById(f.seatId()).orElseThrow().getStatus()).isEqualTo(SeatStatus.BOOKED);
    }
}