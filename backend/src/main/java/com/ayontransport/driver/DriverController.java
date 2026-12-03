package com.ayontransport.driver;

import com.ayontransport.common.AppException;
import com.ayontransport.common.Validation;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Small CRUD module — controller talks to the repository directly; no extra service layer needed. */
@RestController
@RequestMapping("/api/admin/drivers")
public class DriverController {

    public record DriverRequest(@NotBlank @Size(max = 120) String fullName,
                                @NotBlank @Pattern(regexp = Validation.BD_PHONE, message = Validation.BD_PHONE_MSG) String phone,
                                @NotBlank @Size(max = 40) String licenseNo,
                                @Size(max = 20) String nidNo) {}

    public record DriverResponse(Long id, String fullName, String phone, String licenseNo, String nidNo, boolean active) {
        static DriverResponse from(Driver d) {
            return new DriverResponse(d.getId(), d.getFullName(), d.getPhone(), d.getLicenseNo(), d.getNidNo(), d.isActive());
        }
    }

    public record ActiveRequest(boolean active) {}

    private final DriverRepository repo;

    public DriverController(DriverRepository repo) {
        this.repo = repo;
    }

    @GetMapping
    public List<DriverResponse> all() {
        return repo.findAllByOrderByActiveDescFullNameAsc().stream().map(DriverResponse::from).toList();
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DriverResponse create(@Valid @RequestBody DriverRequest r) {
        return DriverResponse.from(repo.save(new Driver(r.fullName(), r.phone(), r.licenseNo(), r.nidNo())));
    }

    @PutMapping("/{id}")
    @Transactional
    public DriverResponse update(@PathVariable Long id, @Valid @RequestBody DriverRequest r) {
        var d = repo.findById(id).orElseThrow(() -> new AppException.NotFound("Driver", id));
        d.apply(r.fullName(), r.phone(), r.licenseNo(), r.nidNo());
        return DriverResponse.from(d);
    }

    @PatchMapping("/{id}/active")
    @Transactional
    public DriverResponse setActive(@PathVariable Long id, @RequestBody ActiveRequest r) {
        var d = repo.findById(id).orElseThrow(() -> new AppException.NotFound("Driver", id));
        d.setActive(r.active());
        return DriverResponse.from(d);
    }
}
