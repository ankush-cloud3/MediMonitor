import java.time.LocalDate;
import java.time.LocalDateTime;

// A single request carries the visit and its vital measurements together.
// Spring converts a visit form into this record. Java creates the constructor and accessors such as
// patientId().
public record Checkup(Integer patientId, Integer doctorId, LocalDateTime visitDatetime,
                      // These three text fields describe the visit. LocalDateTime above includes both
                      // the day and the time.
                      String symptoms, String diagnosis, String notes,
                      // The optional follow-up needs only a date. The nested Vitals record keeps all
                      // measurements together.
                      LocalDate followUpDate, Vitals vitals) {}
