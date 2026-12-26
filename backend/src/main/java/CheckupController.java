import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;

// This controller coordinates the history screen, new visits and edits. Its routes share the /api
// prefix.
@RestController
@RequestMapping("/api")
public class CheckupController {
    private final CheckupRepository checkups;
    private final AlertRepository alerts;
    private final Database db;

    // Spring supplies two repositories for feature-specific SQL and a database helper for shared
    // lookups.
    public CheckupController(CheckupRepository checkups, AlertRepository alerts,
                          Database db) {
        this.checkups = checkups;
        this.alerts = alerts;
        this.db = db;
    }

    // The ID here belongs to one checkup. The browser uses the result for visit details.
    @GetMapping("/checkups/{id}")
    public Map<String, Object> get(@PathVariable int id) {
        // Copy the database row into a map we can extend while keeping its original field order.
        Map<String, Object> result = new LinkedHashMap<>(checkups.get(id));
        // Attach all alert rows under one key so the browser receives the visit and its alerts
        // together.
        result.put("alerts", alerts.forCheckup(id));
        return result;
    }

    // This ID belongs to a patient. A real patient with no visits gets an empty list.
    @GetMapping("/patients/{id}/checkups")
    public List<Map<String, Object>> history(@PathVariable int id) {
        // A missing patient is a different case. The helper raises a 404 before the history query
        // runs.
        db.patient(id);
        return checkups.history(id);
    }

    // Read the submitted JSON as a Checkup and return 201 Created on success.
    @PostMapping("/checkups")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody Checkup input) {
        Checkup checkup = validated(input);
        // Validate both IDs as positive numbers before looking up the actual records.
        int patientId = Validation.id(checkup.patientId(), "Patient");
        int doctorId = Validation.id(checkup.doctorId(), "Doctor");
        // The patient helper raises its own error. The doctor helper returns null, so check that
        // explicitly.
        db.patient(patientId);
        if (db.doctor(doctorId) == null) {
            throw ApiException.notFound("Doctor not found.");
        }
        // A new visit needs a timestamp so history and trend charts can place it correctly.
        if (checkup.visitDatetime() == null) {
            throw ApiException.badRequest("Visit date and time are required.");
        }
        // The stored procedure saves the visit and vitals together.
        // The returned ID lets get() read the saved values and any alerts created by the database
        // trigger.
        int id = checkups.create(checkup);
        return get(id);
    }

    // Spring runs the edits together. A runtime exception rolls back the visit, vitals and alert
    // changes.
    @Transactional
    @PutMapping("/checkups/{id}")
    public Map<String, Object> update(@PathVariable int id, @RequestBody Checkup input) {
        Checkup checkup = validated(input);
        // Lock this visit before reading the old values so two simultaneous edits cannot overwrite the
        // comparison.
        checkups.lock(id);
        // Keep a snapshot of the original measurements for the alert comparison below.
        Map<String, Object> before = checkups.savedVitals(id);
        // Visit notes and measurements live in separate tables, joined by the same checkup ID.
        checkups.update(id, checkup);
        checkups.updateVitals(id, checkup.vitals());
        // Do not revive dismissed alerts when only text or non-alert measurements changed.
        // AlertRepository compares the old and new measurements before deciding whether to rebuild the
        // alerts.
        alerts.refresh(id, before, checkup.vitals());
        return get(id);
    }

    // Remove this visit by ID. The patient stays in the directory.
    @DeleteMapping("/checkups/{id}")
    public Map<String, String> delete(@PathVariable int id) {
        checkups.delete(id);
        return Map.of("message", "Checkup deleted.");
    }

    // Both saving and editing require a measurements object before we can call its methods.
    private Checkup validated(Checkup checkup) {
        if (checkup.vitals() == null) {
            throw ApiException.badRequest("Vital measurements are required.");
        }
        // The Vitals record checks the individual numbers and allowed decimal places.
        checkup.vitals().validate();
        // Records have fixed fields. Create a copy with trimmed text and the original IDs, dates and
        // measurements.
        return new Checkup(checkup.patientId(), checkup.doctorId(), checkup.visitDatetime(),
                Validation.text(checkup.symptoms(), "Symptoms", 16000),
                Validation.text(checkup.diagnosis(), "Diagnosis", 255),
                Validation.text(checkup.notes(), "Notes", 16000), checkup.followUpDate(), checkup.vitals());
    }
}
