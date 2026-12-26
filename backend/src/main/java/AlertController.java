import java.util.*;
import org.springframework.web.bind.annotation.*;

// The dashboard and Clinical Alerts screen both request stored alerts from /api/alerts.
@RestController
@RequestMapping("/api/alerts")
public class AlertController {
    private final AlertRepository alerts;

    // Spring provides an AlertRepository. The controller handles HTTP while the repository handles
    // SQL.
    public AlertController(AlertRepository alerts) {
        this.alerts = alerts;
    }

    // A request without a limit asks for 30 alerts. @RequestParam reads a supplied limit from the URL.
    @GetMapping
    public List<Map<String, Object>> list(@RequestParam(defaultValue = "30") int limit) {
        // Check that the limit is between 1 and 100 before passing it to the database query.
        return alerts.recent(Validation.number(limit, "Limit", 1, 100));
    }

    // The URL identifies an alert. Dismissing it leaves the checkup and its measurements in place.
    @DeleteMapping("/{id}")
    public Map<String, String> delete(@PathVariable int id) {
        alerts.delete(id);
        // Send a JSON confirmation only after the repository has successfully deleted the row.
        return Map.of("message", "Alert dismissed.");
    }
}
