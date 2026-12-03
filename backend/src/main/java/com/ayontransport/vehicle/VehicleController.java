package com.ayontransport.vehicle;

import com.ayontransport.vehicle.VehicleDtos.*;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
public class VehicleController {

    private final VehicleService service;

    public VehicleController(VehicleService service) {
        this.service = service;
    }

    @GetMapping("/api/public/vehicles")
    public List<VehicleResponse> fleet() {
        return service.publicFleet();
    }

    @GetMapping("/api/admin/vehicles")
    public List<VehicleResponse> all() {
        return service.all();
    }

    @PostMapping("/api/admin/vehicles")
    @ResponseStatus(HttpStatus.CREATED)
    public VehicleResponse create(@Valid @RequestBody VehicleRequest req) {
        return service.create(req);
    }

    @PutMapping("/api/admin/vehicles/{id}")
    public VehicleResponse update(@PathVariable Long id, @Valid @RequestBody VehicleRequest req) {
        return service.update(id, req);
    }

    @PatchMapping("/api/admin/vehicles/{id}/status")
    public VehicleResponse status(@PathVariable Long id, @Valid @RequestBody StatusRequest req) {
        return service.changeStatus(id, req.status());
    }
}
