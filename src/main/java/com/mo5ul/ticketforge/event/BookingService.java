package com.mo5ul.ticketforge.event;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import com.mo5ul.ticketforge.user.UserRepository;
@Service
public class BookingService {
    private final EventSeatRepository seats;
    private final EventRepository events;
    private final UserRepository users;
    public BookingService(EventSeatRepository seats, EventRepository events, UserRepository users) {
        this.seats = seats;
        this.events = events;
        this.users = users;
    }
    @Transactional(readOnly = true)
    public List<BookingResponse> forUser(String email) {
        Long userId = users.findByEmail(email)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Unknown user"))
                .getId();
        Instant now = Instant.now();
        List<EventSeat> mine = seats.findForUser(userId, Set.of(SeatStatus.HELD, SeatStatus.BOOKED)).stream()
                .filter(s -> s.getStatus() == SeatStatus.BOOKED
                        || (s.getHoldExpiresAt() != null && s.getHoldExpiresAt().isAfter(now)))
                .toList();
        Map<Long, Event> eventById = events.findAllById(
                        mine.stream().map(EventSeat::getEventId).distinct().toList())
                .stream().collect(Collectors.toMap(Event::getId, Function.identity()));
        return mine.stream()
                .map(s -> new BookingResponse(s.getEventId(), eventById.get(s.getEventId()).getName(),
                        s.getId(), s.getRowLabel(), s.getSeatNumber(), s.getPricePaise(),
                        s.getStatus(), s.getHoldExpiresAt()))
                .toList();
    }
}