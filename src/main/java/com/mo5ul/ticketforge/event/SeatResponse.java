package com.mo5ul.ticketforge.event;
import java.time.Instant;
public record SeatResponse(Long id, String rowLabel, int seatNumber, long pricePaise, SeatStatus status) {
    public static SeatResponse from(EventSeat s) {
        return from(s, Instant.now());
    }
    public static SeatResponse from(EventSeat s, Instant now) {
        boolean expiredHold = s.getStatus() == SeatStatus.HELD
                && s.getHoldExpiresAt() != null
                && s.getHoldExpiresAt().isBefore(now);
        SeatStatus status = expiredHold ? SeatStatus.AVAILABLE : s.getStatus();
        return new SeatResponse(s.getId(), s.getRowLabel(), s.getSeatNumber(), s.getPricePaise(), status);
    }
}