import java.util.*;
import org.springframework.web.bind.annotation.*;

// These read-only routes supply the current patient snapshot and the history chart.
@RestController
@RequestMapping("/api")
public class VitalsController {
    private final Database db;
    // Spring passes in the database helper when it creates the controller.
    public VitalsController(Database db) {
        this.db = db;
    }

    // The path supplies the patient ID. Check that the patient exists before looking for measurements.
    @GetMapping("/patients/{id}/vitals/latest")
    public Map<String, Object> latest(@PathVariable int id) {
        db.patient(id);
        // v_latest_vitals is a MySQL view that selects the latest measurements for each patient.
        Map<String, Object> result = db.one("SELECT * FROM v_latest_vitals WHERE patient_id=?", id);
        // A new patient may have no checkup. Return an explicit empty object.
        // Map.of() with no arguments becomes an empty JSON object, which the browser can use for its
        // empty state.
        return result == null ? Map.of() : result;
    }

    // For example, /api/patients/7/vitals/trend?vital=heart_rate requests one measurement across
    // visits.
    @GetMapping("/patients/{id}/vitals/trend")
    public List<Map<String, Object>> trend(@PathVariable int id, @RequestParam String vital) {
        db.patient(id);
        // A column name cannot be a SQL parameter. Allow only known column names.
        // Only a listed spelling can reach the SQL below. The patient ID is still bound separately
        // with a question mark.
        Validation.choice(vital, "vital", Set.of("temperature", "bp_systolic", "bp_diastolic",
                "heart_rate", "respiratory_rate", "weight_kg", "height_cm", "oxygen_saturation"));
        // Give every selected measurement the same label, value, so one chart can plot different
        // readings in time order.
        return db.list("SELECT c.visit_datetime,v." + vital +
                " AS value FROM vitals v JOIN checkups c USING(checkup_id) WHERE c.patient_id=? ORDER BY c.visit_datetime",
                id);
    }
}
