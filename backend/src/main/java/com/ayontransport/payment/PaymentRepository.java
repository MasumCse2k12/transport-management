package com.ayontransport.payment;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public interface PaymentRepository extends JpaRepository<Payment, Long> {
    List<Payment> findByBookingIdOrderByCreatedAtAsc(Long bookingId);

    List<Payment> findByStatusOrderByCreatedAtAsc(Payment.Status status);

    @Query("""
            select coalesce(sum(p.amount), 0) from Payment p
            where p.status = com.ayontransport.payment.Payment.Status.VERIFIED
              and p.verifiedAt >= :from and p.verifiedAt < :to
            """)
    BigDecimal verifiedRevenue(@Param("from") Instant from, @Param("to") Instant to);
}
