import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.util.UUID;
import org.springframework.http.HttpStatus;

// Login uses a normal server-side session, not tokens stored in localStorage.
public class AuthSession {
    // These static helpers can be called directly as AuthSession.doctorId() and AuthSession.create().
    public static int doctorId(HttpServletRequest request) {
        // false asks for an existing session only. A new visitor gets null.
        HttpSession session = request.getSession(false);
        // Java stops at the first true condition, so it never reads an attribute from a null session.
        if (session == null || session.getAttribute("doctorId") == null) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Please sign in.");
        }
        // Session attributes are returned as Object. Cast to Integer so Java can return the numeric
        // ID.
        return (Integer) session.getAttribute("doctorId");
    }

    // Start a clean session for the doctor whose credentials were verified in AuthController.
    public static HttpSession create(HttpServletRequest request, int doctorId) {
        HttpSession old = request.getSession(false);
        if (old != null) {
            old.invalidate(); // A new session ID prevents session fixation.
        }
        // true allows the server to create a new session. The browser receives its ID in a cookie.
        HttpSession session = request.getSession(true);
        session.setAttribute("doctorId", doctorId);
        // Generate a separate random value for requests that change data. AuthInterceptor checks it
        // later.
        session.setAttribute("csrfToken", UUID.randomUUID().toString());
        return session;
    }
}
