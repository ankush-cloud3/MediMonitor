import java.util.Map;
import org.springframework.dao.DataAccessException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

// Spring looks here when a controller throws an exception. This keeps error handling consistent.
@RestControllerAdvice
public class ApiErrorHandler {
    // Every failed request has the same simple JSON shape: {"message":"..."}.
    // Keep the HTTP status and message that the application chose when it detected the problem.
    @ExceptionHandler(ApiException.class)
    public ResponseEntity<Map<String, String>> handleApiError(ApiException e) {
        // ResponseEntity lets us set both the HTTP status and the JSON data the browser receives.
        return ResponseEntity.status(e.getStatus()).body(Map.of("message", e.getMessage()));
    }

    // These errors can happen while Spring converts JSON, URL values or missing parameters into Java
    // arguments.
    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class,
            MissingServletRequestParameterException.class})
    public ResponseEntity<Map<String, String>> handleInvalidInput(Exception e) {
        return ResponseEntity.badRequest().body(Map.of("message", "Invalid or missing input. Check dates and numbers."));
    }

    // A database constraint may reject a write, for example if its patient ID no longer exists.
    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>> handleConstraint(DataIntegrityViolationException e) {
        return ResponseEntity.status(409).body(Map.of("message",
                "The record conflicts with existing data or references a missing record."));
    }

    // Use a general 503 response for other database failures. The frontend reads the message field.
    @ExceptionHandler(DataAccessException.class)
    public ResponseEntity<Map<String, String>> handleDatabaseError(DataAccessException e) {
        // Log the cause on the server, but never return SQL or credentials to the user.
        System.err.println("Database operation failed: " + e.getClass().getSimpleName());
        return ResponseEntity.status(503).body(Map.of("message", "Database unavailable or operation failed. Check server configuration."));
    }
}
