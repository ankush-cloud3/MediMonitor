import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;

// Spring supplies this password helper to AuthController.
@Service
public class PasswordService {
    // Reuse one encoder for creating new hashes and checking existing BCrypt hashes.
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();

    // BCrypt uses a byte limit. A single character can occupy several bytes in UTF-8.
    public String hash(String password) {
        if (password == null || password.isBlank() || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw ApiException.badRequest("Password is required and must fit within 72 UTF-8 bytes.");
        }
        // The encoder generates a salt and includes it in the stored hash.
        return encoder.encode(password);
    }

    // The older sample data uses 64 hexadecimal characters. The pattern checks that exact format.
    public boolean isLegacy(String stored) {
        return stored != null && stored.matches("[0-9a-fA-F]{64}");
    }

    // Missing credentials and oversized inputs fail before either comparison runs.
    public boolean matches(String password, String stored) {
        if (password == null || stored == null || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            return false;
        }
        if (isLegacy(stored)) {
            // Original MySQL seed accounts use SHA-256. Keep them usable, then upgrade on login.
            try {
                // Convert the submitted text into the same byte encoding used by the older accounts.
                byte[] digest = MessageDigest.getInstance("SHA-256").digest(password.getBytes(StandardCharsets.UTF_8));
                // Decode the stored hexadecimal text to bytes before comparing the two byte arrays.
                return MessageDigest.isEqual(digest, HexFormat.of().parseHex(stored));
            } catch (NoSuchAlgorithmException e) {
                // A missing algorithm indicates a Java runtime problem, so propagate it as a server
                // error.
                throw new IllegalStateException(e);
            }
        }
        // For an upgraded account, BCrypt reads the salt and work factor from the stored value.
        return encoder.matches(password, stored);
    }
}
