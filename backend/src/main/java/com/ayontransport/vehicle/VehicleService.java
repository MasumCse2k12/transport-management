package com.ayontransport.vehicle;

import com.ayontransport.common.AppException;
import com.ayontransport.config.AsyncCacheConfig;
import com.ayontransport.vehicle.VehicleDtos.*;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.List;

@Service
public class VehicleService {

    private final VehicleRepository repo;

    public VehicleService(VehicleRepository repo) {
        this.repo = repo;
    }

    /** Public fleet list — hot path for the landing page, cached in Redis. */
    @Cacheable(AsyncCacheConfig.VEHICLES_CACHE)
    @Transactional(readOnly = true)
    public List<VehicleResponse> publicFleet() {
        return new ArrayList<>(repo.findByStatusOrderByVehicleTypeAsc(Vehicle.Status.AVAILABLE)
                .stream().map(VehicleResponse::from).toList());
    }

    @Transactional(readOnly = true)
    public List<VehicleResponse> all() {
        return repo.findAllByOrderByVehicleTypeAscIdAsc().stream().map(VehicleResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public Vehicle get(Long id) {
        return repo.findById(id).orElseThrow(() -> new AppException.NotFound("Vehicle", id));
    }

    @CacheEvict(value = AsyncCacheConfig.VEHICLES_CACHE, allEntries = true)
    @Transactional
    public VehicleResponse create(VehicleRequest r) {
        String reg = r.registrationNo().trim().toUpperCase();
        if (repo.existsByRegistrationNo(reg)) throw new AppException.Conflict("Registration number already exists");
        var v = repo.save(new Vehicle(reg, r.vehicleType(), r.model(), r.capacityKg(), r.bedLengthFt(), r.covered(), r.imageUrl()));
        return VehicleResponse.from(v);
    }

    @CacheEvict(value = AsyncCacheConfig.VEHICLES_CACHE, allEntries = true)
    @Transactional
    public VehicleResponse update(Long id, VehicleRequest r) {
        var v = get(id);
        v.apply(r.vehicleType(), r.model(), r.capacityKg(), r.bedLengthFt(), r.covered(), r.imageUrl());
        return VehicleResponse.from(v);
    }

    @CacheEvict(value = AsyncCacheConfig.VEHICLES_CACHE, allEntries = true)
    @Transactional
    public VehicleResponse changeStatus(Long id, Vehicle.Status status) {
        var v = get(id);
        v.changeStatus(status);
        return VehicleResponse.from(v);
    }
}
