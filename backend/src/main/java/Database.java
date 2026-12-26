import java.sql.PreparedStatement;
import java.sql.Statement;
import java.util.List;
import java.util.Map;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.stereotype.Component;

// A small helper for the three operations used in all repositories.
// Spring shares this helper across features. Each method receives the SQL and its input values.
@Component
public class Database {
    private final JdbcTemplate jdbc;

    // JdbcTemplate handles connections, executes SQL and converts database errors into Java
    // exceptions.
    public Database(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // One Map represents one row. Its keys are column names, and its values can have different Java
    // types.
    public List<Map<String, Object>> list(String sql, Object... values) {
        // Object... accepts any number of values. JDBC binds them to the question marks in order.
        return jdbc.queryForList(sql, values);
    }

    // Use this for a lookup where finding no row is allowed.
    public Map<String, Object> one(String sql, Object... values) {
        List<Map<String, Object>> rows = list(sql, values);
        // If the list is empty return null. Otherwise index 0 gives the first result.
        return rows.isEmpty() ? null : rows.get(0);
    }

    // Use this when the caller needs an existing row to continue.
    public Map<String, Object> require(String sql, String message, Object... values) {
        Map<String, Object> row = one(sql, values);
        if (row == null) {
            // Stop here so the caller never tries to read fields from a missing row.
            throw ApiException.notFound(message);
        }
        return row;
    }

    // For UPDATE or DELETE, the returned count tells the caller how many rows the statement affected.
    public int update(String sql, Object... values) {
        return jdbc.update(sql, values);
    }

    // PreparedStatement safely binds input values. Retrieve the AUTO_INCREMENT ID.
    public int insert(String sql, Object... values) {
        // Spring puts the ID assigned by MySQL into this holder after the insert.
        GeneratedKeyHolder key = new GeneratedKeyHolder();
        // This lambda gives Spring instructions for preparing a statement using its open connection.
        jdbc.update(connection -> {
            // Ask the database to return the generated key along with the insert result.
            PreparedStatement statement = connection.prepareStatement(sql, Statement.RETURN_GENERATED_KEYS);
            // Java array positions start at 0, but JDBC placeholders start at 1. That explains i + 1.
            for (int i = 0; i < values.length; i++) {
                statement.setObject(i + 1, values[i]);
            }
            // Spring now executes the prepared statement and reads the generated key.
            return statement;
        }, key);
        // Without the ID the caller cannot retrieve the newly saved record.
        if (key.getKey() == null) {
            throw new IllegalStateException("Insert returned no ID.");
        }
        // Convert the numeric key to the int type used by patient lookups.
        return key.getKey().intValue();
    }

    // Several features need to check that a patient exists before doing more work.
    // require() turns a missing patient into a 404 automatically.
    public Map<String, Object> patient(int id) {
        return require("SELECT * FROM patients WHERE patient_id=?", "Patient not found.", id);
    }

    // Public profile fields only. The password hash stays in the login method.
    // one() lets each caller decide how to handle a missing doctor, including an expired login.
    public Map<String, Object> doctor(int id) {
        return one("SELECT doctor_id, name, specialization FROM doctors WHERE doctor_id=?", id);
    }
}
