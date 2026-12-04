package com.mo5ul.ticketforge.payment;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import jakarta.persistence.LockModeType;
public interface PaymentRepository extends JpaRepository<Payment, Long>{
    Optional<Payment> findByProviderOrderId(String providerOrderId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select p from Payment p where p.providerOrderId = :orderId")
    Optional<Payment> findByOrderIdForUpdate(@Param("orderId") String orderId);
}