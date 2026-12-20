package com.mo5ul.ticketforge.common;
import java.time.Instant;
public record ApiError(Instant timestamp, int status, String error, String message){}