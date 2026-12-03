package com.ayontransport.booking;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.data.jpa.repository.*;
import org.springframework.data.repository.query.Param;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface BookingRepository extends JpaRepository<Booking, Long>, JpaSpecificationExecutor<Booking> {

    @EntityGraph(attributePaths = {"customer", "vehicle", "driver"})
    Page<Booking> findAll(Specification<Booking> spec, Pageable pageable);

    @EntityGraph(attributePaths = {"customer", "vehicle", "driver"})
    Optional<Booking> findByBookingCode(String bookingCode);

    @EntityGraph(attributePaths = {"customer", "vehicle", "driver"})
    Optional<Booking> findWithDetailsById(Long id);

    boolean existsByBookingCode(String bookingCode);

    @EntityGraph(attributePaths = {"customer", "vehicle"})
    List<Booking> findTop20ByCustomerPhoneOrderByScheduledAtDesc(String phone);

    /** Fast pre-check; the DB exclusion constraint `no_vehicle_overlap` is the real guarantee. */
    @Query("""
            select count(b) > 0 from Booking b
            where b.vehicle.id = :vehicleId and b.id <> :bookingId
              and b.status in (com.ayontransport.booking.BookingStatus.ASSIGNED,
                               com.ayontransport.booking.BookingStatus.IN_PROGRESS)
              and b.scheduledAt < :end and b.estimatedEndAt > :start
            """)
    boolean vehicleBusy(@Param("vehicleId") Long vehicleId, @Param("bookingId") Long bookingId,
                        @Param("start") Instant start, @Param("end") Instant end);

    long countByScheduledAtBetween(Instant from, Instant to);

    long countByStatus(BookingStatus status);

    long countByStatusAndUpdatedAtBetween(BookingStatus status, Instant from, Instant to);

    @EntityGraph(attributePaths = {"customer", "vehicle"})
    List<Booking> findTop5ByStatusInAndScheduledAtAfterOrderByScheduledAtAsc(List<BookingStatus> statuses, Instant after);
}
