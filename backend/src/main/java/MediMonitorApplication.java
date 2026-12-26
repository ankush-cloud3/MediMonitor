import org.springframework.boot.SpringApplication;
import org.springframework.boot.SpringBootConfiguration;
import org.springframework.boot.autoconfigure.EnableAutoConfiguration;
import org.springframework.context.annotation.Import;

// This class starts the application. Spring sets up the web server and database connection.
@SpringBootConfiguration
@EnableAutoConfiguration
// All Java files sit in one folder. List the classes Spring should create at startup.
// Plain data records and static helpers are used directly, so they do not appear here.
@Import({
    Database.class, ApiErrorHandler.class,
    AuthController.class, AuthInterceptor.class, PasswordService.class,
    DashboardController.class, PatientController.class, SearchController.class,
    CheckupController.class, CheckupRepository.class, VitalsController.class,
    AlertController.class, AlertRepository.class
})
public class MediMonitorApplication {
    // Java starts here. Because main is static, Java can call it without creating an object first.
    public static void main(String[] args) {
        // Pass the startup class and command-line arguments, such as --server.port=8082, to Spring.
        SpringApplication.run(MediMonitorApplication.class, args);
    }
}
