package com.mo5ul.ticketforge.payment;
import java.time.Instant;
import org.json.JSONObject;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.mo5ul.ticketforge.event.EventSeat;
import com.mo5ul.ticketforge.event.EventSeatRepository;
@Service
public class WebhookService {
    private final PaymentRepository payments;
    private final EventSeatRepository seats;
    public WebhookService(PaymentRepository payments, EventSeatRepository seats) {
        this.payments = payments;
        this.seats = seats;
    }
    @Transactional
    public boolean handle(String body) {
        JSONObject json = new JSONObject(body);
        if (!"payment.captured".equals(json.optString("event"))) {
            return false;
        }
        JSONObject entity = json.getJSONObject("payload")
                .getJSONObject("payment").getJSONObject("entity");
        String orderId = entity.getString("order_id");
        String paymentId = entity.getString("id");
        Payment payment = payments.findByOrderIdForUpdate(orderId).orElse(null);
        if (payment == null || payment.isPaid()) {
            return false;
        }
        EventSeat seat = seats.findByIdForUpdate(payment.getSeatId()).orElseThrow();
        payment.markPaid(paymentId, Instant.now());
        seat.book();
        return true;
    }
}