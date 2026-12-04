package com.mo5ul.ticketforge.payment;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
@RestController
@RequestMapping("/api/payments")
public class WebhookController {
    private final WebhookSignatureVerifier verifier;
    private final WebhookService service;
    public WebhookController(WebhookSignatureVerifier verifier, WebhookService service) {
        this.verifier = verifier;
        this.service = service;
    }
    @PostMapping("/webhook")
    public ResponseEntity<Void> webhook(@RequestBody String body,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature) {
        if (!verifier.isValid(body, signature)) {
            return ResponseEntity.badRequest().build();
        }
        service.handle(body);
        return ResponseEntity.ok().build();
    }
}