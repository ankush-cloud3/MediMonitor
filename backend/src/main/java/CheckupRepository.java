import java.sql.*;
import java.util.*;
import org.springframework.jdbc.core.ConnectionCallback;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

// Spring creates this database component for CheckupController. It holds the SQL for individual
// visits.
@Repository
public class CheckupRepository {
    private final Database db;
    private final JdbcTemplate jdbc;

    // Database handles ordinary queries. JdbcTemplate also lets us call a MySQL stored procedure.
    public CheckupRepository(Database db, JdbcTemplate jdbc) {
        this.db = db; this.jdbc = jdbc;
    }

    // Share this query between detail and history views. LEFT JOIN keeps a visit visible even if its
    // vitals are missing.
    private static final String DETAILS = """
        SELECT c.*, p.name AS patient_name, d.name AS doctor_name, v.temperature, v.bp_systolic, v.bp_diastolic,
        v.heart_rate, v.respiratory_rate, v.weight_kg, v.height_cm, v.oxygen_saturation
        FROM checkups c JOIN patients p USING(patient_id) JOIN doctors d USING(doctor_id)
        LEFT JOIN vitals v USING(checkup_id)
        """;

    // Add one condition to the shared query. require() raises a 404 if the ID has no match.
    public Map<String, Object> get(int id) {
        return db.require(DETAILS+" WHERE c.checkup_id=?", "Checkup not found.", id);
    }

    // Filter by patient ID and sort newest first. The checkup ID breaks ties between identical
    // timestamps.
    public List<Map<String, Object>> history(int patientId) {
        return db.list(DETAILS+" WHERE c.patient_id=? ORDER BY c.visit_datetime DESC,c.checkup_id DESC", patientId);
    }

    // The procedure in database/schema.sql accepts the visit fields and individual measurements in a
    // fixed order.
    public int create(Checkup c) {
        Vitals v = c.vitals();
        // Reuse the original stored procedure: one transaction for checkup + vitals, with rollback on failure.
        // Spring supplies an open connection to this lambda. Its returned integer becomes result
        // below.
        Integer result = jdbc.execute((ConnectionCallback<Integer>) connection -> {
            // A CallableStatement runs a stored procedure. The try block closes the statement
            // automatically.
            try (CallableStatement call = connection.prepareCall("{CALL sp_record_checkup(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)}")) {
                // JDBC numbers parameters from 1. Positions 1 to 3 identify the patient, doctor and
                // visit time.
                call.setInt(1, c.patientId());
                call.setInt(2, c.doctorId());
                call.setObject(3, c.visitDatetime());
                // Positions 4 to 7 hold the findings and optional follow-up date.
                call.setString(4, c.symptoms());
                call.setString(5, c.diagnosis());
                call.setString(6, c.notes());
                call.setObject(7, c.followUpDate());
                // Positions 8 to 15 come from the nested Vitals record. The setters match each value's
                // numeric type.
                call.setBigDecimal(8, v.temperature());
                call.setInt(9, v.bpSystolic());
                call.setInt(10, v.bpDiastolic());
                call.setInt(11, v.heartRate());
                call.setInt(12, v.respiratoryRate());
                call.setBigDecimal(13, v.weightKg());
                call.setBigDecimal(14, v.heightCm());
                call.setInt(15, v.oxygenSaturation());
                // Position 16 carries data back from MySQL. Register it as an integer before executing
                // the procedure.
                call.registerOutParameter(16, Types.INTEGER);
                // Run the procedure now that all inputs and the output slot are ready.
                call.execute();
                // Read the procedure's output. A successful insert returns the new checkup ID.
                return call.getInt(16);
            }
        });
        // The procedure uses -1 for an unknown patient and -2 for an unknown doctor. Other failures
        // get a general error.
        if (result == null || result <= 0) {
            if (result != null && result == -1) {
                throw ApiException.notFound("Patient not found.");
            }
            if (result != null && result == -2) {
                throw ApiException.notFound("Doctor not found.");
            }
            throw ApiException.badRequest("Checkup could not be saved. No partial record was committed.");
        }
        return result;
    }

    // The controller calls this inside its edit transaction. FOR UPDATE makes competing writers wait.
    public void lock(int id) {
        // Lock this record until checkup, vitals and alert updates have all finished.
        db.require("SELECT checkup_id FROM checkups WHERE checkup_id=? FOR UPDATE", "Checkup not found.", id);
    }

    // Only the findings and follow-up date change here. The original patient, doctor and visit time
    // stay fixed.
    public void update(int id, Checkup c) {
        db.update("UPDATE checkups SET symptoms=?,diagnosis=?,notes=?,follow_up_date=? WHERE checkup_id=?",
                c.symptoms(), c.diagnosis(), c.notes(), c.followUpDate(), id);
    }

    // Check the affected row count so deleting an unknown visit returns a useful error.
    public void delete(int id) {
        Validation.changed(db.update("DELETE FROM checkups WHERE checkup_id=?", id), "Checkup not found.");
    }

    // Fetch the values before editing. The controller needs them to decide whether any alerts need
    // refreshing.
    public Map<String, Object> savedVitals(int id) {
        return db.require("SELECT * FROM vitals WHERE checkup_id=?", "Vitals not found.", id);
    }

    // Bind the eight new measurements first. The final parameter identifies which visit's readings to
    // replace.
    public void updateVitals(int checkupId, Vitals v) {
        db.update("""
                UPDATE vitals SET temperature = ?, bp_systolic = ?, bp_diastolic = ?, heart_rate = ?, respiratory_rate = ?,
                weight_kg = ?, height_cm = ?, oxygen_saturation = ? WHERE checkup_id = ?
                """, v.temperature(),v.bpSystolic(),v.bpDiastolic(),v.heartRate(),
                v.respiratoryRate(), v.weightKg(), v.heightCm(), v.oxygenSaturation(), checkupId);
    }
}
