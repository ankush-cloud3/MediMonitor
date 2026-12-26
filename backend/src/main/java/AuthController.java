import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

// Spring turns the return values of these methods into JSON. All routes start with /api/auth.
@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final Database db;
    private final PasswordService passwords;

    // Spring supplies the shared database helper and the password checker when it creates this
    // controller.
    public AuthController(Database db, PasswordService passwords) {
        this.db = db;
        this.passwords = passwords;
    }

    // A record groups the two fields from the login form. Java generates doctorId() and password() for
    // us.
    public record Login(Integer doctorId, String password) {}

    // The login screen needs these names before a session exists. Only select fields shown in the
    // list.
    @GetMapping("/doctors")
    public List<Map<String, Object>> choices() {
        return db.list("SELECT doctor_id, name, specialization FROM doctors ORDER BY name, doctor_id");
    }

    // POST /api/auth/login accepts JSON. @RequestBody converts that JSON into a Login record.
    @PostMapping(value = "/login", consumes = "application/json")
    public Map<String, Object> login(@RequestBody Login input, HttpServletRequest request) {
        // The conditional operator chooses between two results. A missing ID skips the query and gives
        // null.
        Map<String, Object> row = input.doctorId() == null ? null : db.one(
                "SELECT password_hash FROM doctors WHERE doctor_id=?", input.doctorId());
        // A missing row means no doctor matched. Otherwise get the stored hash by its SQL column name.
        String hash = row == null ? null : (String) row.get("password_hash");
        // Use the same error for an unknown doctor and a wrong password so the response reveals no
        // distinction.
        if (!passwords.matches(input.password(), hash)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Incorrect doctor or password.");
        }
        // A successful match lets us upgrade an older sample account to BCrypt using the password just
        // entered.
        if (passwords.isLegacy(hash)) {
            // Only replace the hash if it has not changed since we read it.
            db.update("UPDATE doctors SET password_hash=? WHERE doctor_id=? AND password_hash=?",
                    passwords.hash(input.password()), input.doctorId(), hash);
        }
        // Create a fresh session only after the password check succeeds.
        HttpSession session = AuthSession.create(request, input.doctorId());
        // The browser uses this profile for the sidebar and sends the token back when changing
        // records.
        return Map.of("doctor", db.doctor(input.doctorId()), "csrfToken", session.getAttribute("csrfToken"));
    }

    // On page reload, use the session cookie to restore the signed-in profile and token.
    @GetMapping("/me")
    public Map<String, Object> me(HttpServletRequest request) {
        return Map.of("doctor", db.doctor(AuthSession.doctorId(request)),
                "csrfToken", request.getSession(false).getAttribute("csrfToken"));
    }

    // Invalidating the session removes both the doctor ID and token from this server-side session.
    @PostMapping("/logout")
    public Map<String, String> logout(HttpServletRequest request) {
        request.getSession(false).invalidate();
        return Map.of("message", "Signed out.");
    }
}
