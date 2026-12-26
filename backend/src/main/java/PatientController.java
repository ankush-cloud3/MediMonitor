import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// Start here to trace the patient screen. Spring sends requests under /api/patients to this class.
@RestController
@RequestMapping("/api/patients")
public class PatientController {
    // Spring fills this record from the JSON form sent by the browser.
    // A record gives each field an accessor, such as p.name(). Integer lets us detect an omitted age.
    public record Patient(String name, Integer age, String gender, String phone, String bloodGroup, String address) {}

    private final Database db;

    // Spring passes in the Database helper once. Each request uses its own local patient data.
    public PatientController(Database db) {
        this.db = db;
    }

    // GET /api/patients?search=Rao supplies Rao as the search parameter. Omitting it gives an empty
    // string.
    @GetMapping
    public List<Map<String, Object>> list(@RequestParam(defaultValue = "") String search) {
        String keyword = search.trim();
        // When no search was entered, return the full list alphabetically.
        if (keyword.isBlank()) {
            return db.list("SELECT * FROM patients ORDER BY name");
        }
        // In SQL LIKE, % matches any sequence of characters. The same pattern fills all three
        // placeholders.
        String pattern = "%" + keyword + "%";
        return db.list("""
            SELECT * FROM patients
            WHERE name LIKE ? OR phone LIKE ? OR blood_group LIKE ?
            ORDER BY name
            """, pattern, pattern, pattern);
    }

    // In /api/patients/7, @PathVariable puts the number 7 into id.
    @GetMapping("/{id}")
    public Map<String, Object> get(@PathVariable int id) {
        // Read the saved row by ID so the browser receives the database version of the patient.
        return db.patient(id);
    }

    // Spring reads the JSON form into a Patient. A successful insert returns HTTP 201 Created.
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> create(@RequestBody Patient input) {
        Patient patient = validated(input);
        // The six record values below match the six columns in order. MySQL generates the patient ID.
        int id = db.insert("""
            INSERT INTO patients(name, age, gender, phone, blood_group, address)
            VALUES (?, ?, ?, ?, ?, ?)
            """, patient.name(), patient.age(), patient.gender(), patient.phone(),
            patient.bloodGroup(), patient.address());
        return db.patient(id);
    }

    // PUT updates the record chosen by the URL. The request body supplies the replacement field
    // values.
    @PutMapping("/{id}")
    public Map<String, Object> update(@PathVariable int id, @RequestBody Patient input) {
        Patient patient = validated(input);
        // Check that the row exists first. An unchanged name or address can still be a valid edit.
        db.patient(id);
        // The last placeholder belongs to WHERE, which limits the edit to this patient.
        db.update("""
            UPDATE patients SET name = ?, age = ?, gender = ?, phone = ?, blood_group = ?, address = ?
            WHERE patient_id = ?
            """, patient.name(), patient.age(), patient.gender(), patient.phone(),
            patient.bloodGroup(), patient.address(), id);
        return db.patient(id);
    }

    // DELETE uses the patient ID in the URL. The returned message is displayed by the browser.
    @DeleteMapping("/{id}")
    public Map<String, String> delete(@PathVariable int id) {
        // MySQL also deletes the linked records through foreign keys.
        int deleted = db.update("DELETE FROM patients WHERE patient_id=?", id);
        // Report a missing patient if the DELETE statement matched no rows.
        Validation.changed(deleted, "Patient not found.");
        return Map.of("message", "Patient and related records deleted.");
    }

    // Both create and update use this method so the same rules apply to both forms.
    private Patient validated(Patient p) {
        String blood = Validation.optional(p.bloodGroup(), "Blood group", 10);
        // An omitted blood group is allowed. A supplied one must match one of the listed choices.
        if (blood != null) Validation.choice(blood, "blood group", Set.of("A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"));
        // Build a fresh record from the cleaned values. Any failed check stops the save before SQL
        // runs.
        return new Patient(Validation.required(p.name(), "Name", 100),
                Validation.number(p.age(), "Age", 0, 130),
                Validation.choice(p.gender(), "gender", Set.of("Male", "Female", "Other")),
                Validation.optional(p.phone(), "Phone", 20), blood,
                Validation.optional(p.address(), "Address", 255));
    }
}
