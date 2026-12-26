import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.HandlerInterceptor;

// Spring creates this object. Its two interfaces let it register a request check and perform that
// check.
@Component
public class AuthInterceptor implements HandlerInterceptor, WebMvcConfigurer {
    private final Database db;

    // The database helper lets us verify that the signed-in account still exists.
    public AuthInterceptor(Database db) {
        this.db = db;
    }

    @Override
    // Spring calls this before the controller. Throwing an exception stops the request here.
    public boolean preHandle(HttpServletRequest request, HttpServletResponse response, Object handler) {
        // Only the minimal login endpoints are public. Every other API needs a valid doctor.
        // Read the ID saved at login. AuthSession raises a 401 error if the session has expired.
        int doctorId = AuthSession.doctorId(request);
        // A doctor can disappear from the database while an old session is still open.
        if (db.doctor(doctorId) == null) {
            request.getSession(false).invalidate();
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Your doctor account no longer exists.");
        }

        // State-changing requests must include the session's CSRF token.
        // The ! reverses contains(). For example, a POST enters this block while a GET skips it.
        if (!Set.of("GET", "HEAD", "OPTIONS").contains(request.getMethod())) {
            // Compare the token stored at login with the header sent by frontend/js/api.js.
            String expected = (String) request.getSession(false).getAttribute("csrfToken");
            if (expected == null || !expected.equals(request.getHeader("X-CSRF-Token"))) {
                throw new ApiException(HttpStatus.FORBIDDEN, "Security token missing or invalid. Sign in again.");
            }
        }
        // Ask browsers and proxies to avoid storing protected responses.
        response.setHeader("Cache-Control", "no-store");
        // Both checks passed. Spring can now run the requested controller method.
        return true;
    }

    @Override
    // Register this check for all API paths except the two needed to sign in.
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(this).addPathPatterns("/api/**")
                .excludePathPatterns("/api/auth/doctors", "/api/auth/login");
    }
}
