import org.springframework.http.HttpStatus;

// Carry a readable HTTP error rather than exposing a database exception to the browser.
// Extending RuntimeException lets a validation method stop the current operation by throwing this
// error.
public class ApiException extends RuntimeException {
    // Each exception carries one HTTP status. final prevents reassignment after construction.
    private final HttpStatus status;

    public ApiException(HttpStatus status, String message) {
        // Pass the explanation to the parent class so ApiErrorHandler can read it with getMessage().
        super(message);
        this.status = status;
    }

    // The handler uses this method to read the private status field.
    public HttpStatus getStatus() {
        return status;
    }

    // Create a 400 error for input the caller needs to correct.
    public static ApiException badRequest(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, message);
    }

    // Create a 404 error when a requested record does not exist.
    public static ApiException notFound(String message) {
        return new ApiException(HttpStatus.NOT_FOUND, message);
    }

    // Create a 409 error for a request that conflicts with the current data.
    public static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, message);
    }
}
