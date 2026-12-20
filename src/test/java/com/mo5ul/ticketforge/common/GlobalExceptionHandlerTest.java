package com.mo5ul.ticketforge.common;
import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
class GlobalExceptionHandlerTest {
    private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
    @Test
    void keepsStatusAndMessageOfResponseStatusException() {
        var response = handler.handleStatus(
                new ResponseStatusException(HttpStatus.CONFLICT, "Seat is not available"));
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
        assertThat(response.getBody().message()).isEqualTo("Seat is not available");
        assertThat(response.getBody().status()).isEqualTo(409);
    }
    @Test
    void optimisticLockFailureBecomesConflict() {
        var response = handler.handleConflict(new OptimisticLockingFailureException("stale"));
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.CONFLICT);
    }
    @Test
    void unexpectedErrorHidesDetails() {
        var response = handler.handleOther(new RuntimeException("secret internal detail"));
        assertThat(response.getStatusCode()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR);
        assertThat(response.getBody().message()).doesNotContain("secret");
    }
}