import java.math.BigDecimal;
import java.util.Set;

// Common checks keep the same validation on every endpoint, including direct API requests.
public class Validation {
    // First clean the input and check its length. Then reject an empty or whitespace-only result.
    public static String required(String value, String field, int maxLength) {
        String result = text(value, field, maxLength);
        if (result.isBlank()) {
            throw ApiException.badRequest(field + " is required.");
        }
        return result;
    }

    // Convert missing text to an empty string and trim spaces from both ends of supplied text.
    public static String text(String value, String field, int maxLength) {
        String result = value == null ? "" : value.trim();
        // The caller provides the field label and length limit so the same method works for several
        // forms.
        if (result.length() > maxLength) {
            throw ApiException.badRequest(field + " is too long.");
        }
        return result;
    }

    // An empty optional field becomes null, which JDBC can store as SQL NULL.
    public static String optional(String value, String field, int maxLength) {
        String result = text(value, field, maxLength);
        return result.isBlank() ? null : result;
    }

    // Integer can hold null when the field is missing. A valid result is returned as a primitive int.
    public static int number(Integer value, String field, int min, int max) {
        // | value.compareTo|compareTo returns a negative number for smaller, zero for equal and a
        // positive number for larger.
        if (value == null || value < min || value > max) {
            throw ApiException.badRequest(field + " must be between " + min + " and " + max + ".");
        }
        return value;
    }

    // Decimal limits come from strings so Java can represent the exact digits supplied.
    public static BigDecimal decimal(BigDecimal value, String field, String min, String max) {
        if (value == null || value.compareTo(new BigDecimal(min)) < 0 ||
                value.compareTo(new BigDecimal(max)) > 0) {
            throw ApiException.badRequest(field + " must be between " + min + " and " + max + ".");
        }
        return value;
    }

    // The supplied Set contains the accepted options. An exact match is required.
    public static String choice(String value, String field, Set<String> choices) {
        if (value == null || !choices.contains(value)) {
            throw ApiException.badRequest("Invalid " + field + ".");
        }
        return value;
    }

    // Reuse the integer check to reject missing, zero and negative IDs. The database lookup comes
    // later.
    public static int id(Integer value, String field) {
        return number(value, field, 1, Integer.MAX_VALUE);
    }

    // After a delete, zero affected rows means there was no matching record to delete.
    public static void changed(int rows, String message) {
        if (rows == 0) {
            throw ApiException.notFound(message);
        }
    }
}
