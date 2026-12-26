import java.time.LocalDate;
import java.util.*;
import org.springframework.web.bind.annotation.*;

// This search returns visits with patient and doctor names. The patient directory has its own search.
@RestController
@RequestMapping("/api/search")
public class SearchController {
    private final Database db;

    // Spring provides the helper that will execute the completed query.
    public SearchController(Database db) {
        this.db = db;
    }

    // Missing text filters default to empty strings. Optional dates arrive as null when omitted.
    @GetMapping
    public List<Map<String, Object>> search(@RequestParam(defaultValue = "") String keyword,
            @RequestParam(defaultValue = "") String patient, @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to) {
        // Only compare the dates if both were supplied. A single date is a valid open-ended filter.
        if (from != null && to != null && from.isAfter(to)) {
            throw ApiException.badRequest("From date must not be after to date.");
        }
        // Remove surrounding spaces so a blank search box adds no condition.
        keyword = keyword.trim();
        patient = patient.trim();

        // Add one placeholder and one value for each filter the user selected.
        // Start with the joined tables. WHERE 1 = 1 is always true, so each optional condition can
        // start with AND.
        StringBuilder sql=new StringBuilder("""
            SELECT c.checkup_id, c.visit_datetime, c.symptoms, c.diagnosis, c.notes, c.follow_up_date, p.patient_id,
            p.name AS patient_name, d.name AS doctor_name FROM checkups c
            JOIN patients p USING(patient_id) JOIN doctors d USING(doctor_id) WHERE 1 = 1
            """);
        // Keep parameter values in the same order as the question marks added to the query.
        List<Object> values = new ArrayList<>();
        // The three OR conditions search symptoms, diagnosis and notes. Each needs a copy of the same
        // pattern.
        if (!keyword.isBlank()) {
            sql.append(" AND (c.symptoms LIKE ? OR c.diagnosis LIKE ? OR c.notes LIKE ?)");
            String like = "%" + keyword + "%";
            values.add(like);
            values.add(like);
            values.add(like);
        }
        // This additional AND limits results to patients whose names match the supplied text.
        if (!patient.isBlank()) {
            sql.append(" AND p.name LIKE ?");
            values.add("%"+patient+"%");
        }
        // Include visits from midnight at the beginning of the first selected day.
        if (from != null) {
            sql.append(" AND c.visit_datetime>=?");
            values.add(from.atStartOfDay());
        }
        // Stop just before the following midnight so even late visits on the last day are included.
        if (to != null) {
            sql.append(" AND c.visit_datetime<?");
            values.add(to.plusDays(1).atStartOfDay());
        }
        // Show newest visits first. If two visits share a time, the larger ID comes first.
        sql.append(" ORDER BY c.visit_datetime DESC,c.checkup_id DESC");
        // Convert the query builder to text and the parameter list to the array expected by
        // Database.list().
        return db.list(sql.toString(), values.toArray());
    }
}
