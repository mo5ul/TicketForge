package com.mo5ul.ticketforge.event;
import java.time.Instant;
public record BookingResponse(Long eventId, String eventName, Long seatId,String rowLabel, int seatNumber, long pricePaise, SeatStatus status, Instant holdExpiresAt){}