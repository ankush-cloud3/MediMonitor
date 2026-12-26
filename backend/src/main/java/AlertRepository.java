import java.math.BigDecimal;
import java.util.*;
import org.springframework.stereotype.Repository;

// This class reads and dismisses stored alerts and recalculates the demo flags after a visit is
// corrected.
@Repository
public class AlertRepository {
    private final Database db;

    // Spring provides the helper that runs queries and binds their parameters.
    public AlertRepository(Database db) {
        this.db = db;
    }

    // Join each alert to its visit and patient. Show the newest alerts first and limit how many rows
    // come back.
    public List<Map<String, Object>> recent(int limit) {
        return db.list("""
            SELECT a.*, p.name AS patient_name, c.visit_datetime FROM alerts a
            JOIN checkups c USING(checkup_id) JOIN patients p USING(patient_id)
            ORDER BY a.created_at DESC, a.alert_id DESC LIMIT ?
            """, limit);
    }

    // FIELD gives critical entries the first position and warnings the second. The ID breaks ties.
    public List<Map<String, Object>> forCheckup(int id) {
        return db.list("SELECT * FROM alerts WHERE checkup_id=? ORDER BY FIELD(severity,'critical','warning'),alert_id", id);
    }

    // Dismiss one alert by its own ID. A zero row count means that alert could not be found.
    public void delete(int id) {
        Validation.changed(db.update("DELETE FROM alerts WHERE alert_id=?", id), "Alert not found.");
    }

    // This uses a checkup ID, so it clears every old alert for that visit before recalculation.
    private void clearForCheckup(int checkupId) {
        db.update("DELETE FROM alerts WHERE checkup_id=?", checkupId);
    }

    // Store one flag with its measurement label, formatted value, explanation and severity.
    private void add(int id, String vital, String value, String message, String severity) {
        db.update("INSERT INTO alerts(checkup_id,vital_name,value_str,message,severity) VALUES(?,?,?,?,?)",
                id, vital, value, message, severity);
    }

    // MySQL generates alerts on insert. Only regenerate them on edits to relevant measurements.
    // before holds the saved database row. v contains the corrected readings from the form.
    public void refresh(int id, Map<String, Object> before, Vitals v) {
        // An early return preserves previous dismissals when only notes, weight or height changed.
        if (!alertValuesChanged(before, v)) {
            return;
        }
        // A relevant value changed. Rebuild all flags for this visit using the same demo rules as the
        // insert trigger.
        clearForCheckup(id);
        // Convert the decimal temperature to a number for comparison. Use the original value for
        // display.
        double t = v.temperature().doubleValue();
        if (t > 38.0) add(id, "temperature",v.temperature()+" C", "Fever: temperature above 38.0 C", "warning");
        else if (t < 35.0) add(id, "temperature",v.temperature()+" C", "Low temperature below 35.0 C", "warning");

        // Keep the two pressure readings separate for the tests, then combine them into one display
        // string.
        int s = v.bpSystolic(), d = v.bpDiastolic();
        String pressure = s + "/" + d + " mmHg";
        // Either reading can trigger the first branch. The conditional expression inside add chooses
        // its severity.
        if (s > 140 || d > 90) {
            add(id, "blood_pressure",pressure, "High blood pressure (normal <= 140/90)",
                    s >= 180 || d >= 120 ? "critical" : "warning");
        } else if (s < 90 || d < 60) add(id, "blood_pressure",pressure, "Low blood pressure", "warning");

        // The two branches produce different messages for a high or low pulse.
        int hr = v.heartRate();
        if (hr > 100) add(id, "heart_rate",hr+" bpm", "High heart rate (normal 60-100 bpm)", "warning");
        else if (hr < 60) add(id, "heart_rate",hr+" bpm", "Low heart rate (normal 60-100 bpm)", "warning");
        // First decide if a flag is needed. The second comparison picks critical or warning.
        int oxygen = v.oxygenSaturation();
        if (oxygen < 94) add(id, "oxygen_saturation",oxygen+" %", "Low oxygen saturation (< 94 %)",
                oxygen < 90 ? "critical" : "warning");
        // The respiratory rule in this project checks only the upper threshold.
        int rr = v.respiratoryRate();
        if (rr > 20) add(id, "respiratory_rate",rr+" /min", "High respiratory rate (normal 12-20)", "warning");
    }

    // Compare only fields used by these rules. The OR chain stops as soon as one difference is found.
    private boolean alertValuesChanged(Map<String, Object> before, Vitals v) {
        return different(before.get("temperature"), v.temperature()) ||
                different(before.get("bp_systolic"), v.bpSystolic()) ||
                different(before.get("bp_diastolic"), v.bpDiastolic()) ||
                different(before.get("heart_rate"), v.heartRate()) ||
                different(before.get("respiratory_rate"), v.respiratoryRate()) ||
                different(before.get("oxygen_saturation"), v.oxygenSaturation());
    }

    // Use decimal comparison so equal readings such as 37 and 37.0 count as unchanged. A missing old
    // value counts as changed.
    private boolean different(Object previous, Number next) {
        return previous == null || new BigDecimal(previous.toString()).compareTo(new BigDecimal(next.toString())) != 0;
    }
}
