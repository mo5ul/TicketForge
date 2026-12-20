package com.mo5ul.ticketforge.event;
import static org.assertj.core.api.Assertions.assertThat;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.postgresql.PostgreSQLContainer;
import com.mo5ul.ticketforge.user.User;
import com.mo5ul.ticketforge.user.UserRepository;
@SpringBootTest
@Testcontainers
class BookingServiceTest {
    @Container
    @ServiceConnection
    static PostgreSQLContainer postgres = new PostgreSQLContainer("postgres:16");
    @DynamicPropertySource
    static void props(DynamicPropertyRegistry registry) {
        registry.add("app.jwt.secret", () -> "dGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQtdGVzdC1zZWNyZXQ=");
        registry.add("app.razorpay.key-id", () -> "rzp_test_dummy");
        registry.add("app.razorpay.key-secret", () -> "dummy_secret");
        registry.add("app.razorpay.webhook-secret", () -> "test-webhook-secret");
    }
    @Autowired BookingService bookingService;
    @Autowired EventRepository events;
    @Autowired EventSeatRepository seats;
    @Autowired UserRepository users;
    private EventSeat seat(Long eventId, int number) {
        return seats.save(new EventSeat(eventId, "A", number, 50000));
    }
    @Test
    void returnsLiveHoldsAndBookingsButNotExpiredHoldsOrOtherUsers() {
        Event event = events.save(new Event("Test event", "Venue", Instant.now().plusSeconds(86400)));
        String email = UUID.randomUUID() + "@test.com";
        User me = users.save(new User(email, "x"));
        User other = users.save(new User(UUID.randomUUID() + "@test.com", "x"));
        EventSeat live = seat(event.getId(), 1);
        live.hold(me.getId(), Instant.now().plusSeconds(600));
        seats.save(live);
        EventSeat booked = seat(event.getId(), 2);
        booked.hold(me.getId(), Instant.now().plusSeconds(600));
        booked.book();
        seats.save(booked);
        EventSeat expired = seat(event.getId(), 3);
        expired.hold(me.getId(), Instant.now().minusSeconds(60));
        seats.save(expired);
        EventSeat theirs = seat(event.getId(), 4);
        theirs.hold(other.getId(), Instant.now().plusSeconds(600));
        seats.save(theirs);
        List<BookingResponse> result = bookingService.forUser(email);
        assertThat(result).extracting(BookingResponse::seatNumber).containsExactly(1, 2);
        assertThat(result).extracting(BookingResponse::status)
                .containsExactly(SeatStatus.HELD, SeatStatus.BOOKED);
        assertThat(result).allMatch(b -> b.eventName().equals("Test event"));
    }
}