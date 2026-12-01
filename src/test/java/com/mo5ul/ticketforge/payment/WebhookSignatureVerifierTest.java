package com.mo5ul.ticketforge.payment;
import static org.assertj.core.api.Assertions.assertThat;
import org.junit.jupiter.api.Test;
class WebhookSignatureVerifierTest {
    private static final String SECRET = "test-webhook-secret";
    private static final String BODY = "{\"event\":\"payment.captured\"}";
    private final WebhookSignatureVerifier verifier = new WebhookSignatureVerifier(SECRET);
    @Test
    void acceptsCorrectSignature() {
        String signature = WebhookSignatureVerifier.sign(BODY, SECRET);
        assertThat(verifier.isValid(BODY, signature)).isTrue();
    }
    @Test
    void rejectsTamperedBody() {
        String signature = WebhookSignatureVerifier.sign(BODY, SECRET);
        assertThat(verifier.isValid(BODY + " ", signature)).isFalse();
    }
    @Test
    void rejectsSignatureMadeWithAnotherSecret() {
        String signature = WebhookSignatureVerifier.sign(BODY, "some-other-secret");
        assertThat(verifier.isValid(BODY, signature)).isFalse();
    }
    @Test
    void rejectsMissingSignature() {
        assertThat(verifier.isValid(BODY, null)).isFalse();
    }
}