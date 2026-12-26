import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

// The dashboard combines several database summaries into one JSON response.
@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {
    private final Database db;

    // Spring supplies the same Database helper used by the other screens.
    public DashboardController(Database db) {
        this.db = db;
    }

    // GET /api/dashboard runs each query below and labels its result for frontend/js/dashboard.js.
    @GetMapping
    public Map<String, Object> dashboard() {
        // The followups entry reads a MySQL view, a saved query that determines which visits are due.
        return Map.of(
                "stats", statistics(),
                "today", today(),
                "daily", daily(),
                "diagnoses", diagnoses(),
                "followups", db.list("SELECT * FROM v_follow_up_due ORDER BY follow_up_date"));
    }

    // Each COUNT produces one number for a dashboard card. AS gives each number its JSON field name.
    private Map<String, Object> statistics() {
        // The four counts form a single row. CURDATE() uses the date on the database server.
        return db.one("""
          SELECT (SELECT COUNT(*) FROM patients) AS patients,
          (SELECT COUNT(*) FROM checkups WHERE DATE(visit_datetime) = CURDATE()) AS today_checkups,
          (SELECT COUNT(*) FROM v_follow_up_due) AS due_followups,
          (SELECT COUNT(*) FROM alerts WHERE DATE(created_at) = CURDATE()) AS alerts_today
          """);
    }

    // JOIN connects each visit to its patient. The browser uses the ID to open a patient preview.
    private List<Map<String, Object>> today() {
        return db.list("""
          SELECT c.checkup_id, c.visit_datetime, c.diagnosis, p.name AS patient_name, p.patient_id
          FROM checkups c JOIN patients p USING(patient_id)
          WHERE DATE(c.visit_datetime) = CURDATE() ORDER BY c.visit_datetime DESC
          """);
    }

    // Today plus the previous 13 days makes 14 days. GROUP BY counts visits separately for each date.
    private List<Map<String, Object>> daily() {
        return db.list("""
          SELECT DATE(visit_datetime) AS visit_date, COUNT(*) AS count FROM checkups
          WHERE visit_datetime>=DATE_SUB(CURDATE(), INTERVAL 13 DAY) AND visit_datetime<DATE_ADD(CURDATE(), INTERVAL 1 DAY)
          GROUP BY DATE(visit_datetime) ORDER BY visit_date
          """);
    }

    // Skip missing or blank diagnoses, then show the seven most frequent labels with alphabetical tie
    // breaks.
    private List<Map<String, Object>> diagnoses() {
        return db.list("""
          SELECT diagnosis, COUNT(*) AS count FROM checkups WHERE diagnosis IS NOT NULL AND TRIM(diagnosis)<>''
          GROUP BY diagnosis ORDER BY count DESC, diagnosis LIMIT 7
          """);
    }
}
