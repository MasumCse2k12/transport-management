package com.ayontransport.vehicle;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface VehicleRepository extends JpaRepository<Vehicle, Long> {
    List<Vehicle> findByStatusOrderByVehicleTypeAsc(Vehicle.Status status);
    List<Vehicle> findAllByOrderByVehicleTypeAscIdAsc();
    boolean existsByRegistrationNo(String registrationNo);
}
