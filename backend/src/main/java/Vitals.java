import java.math.BigDecimal;

// These limits are the original educational form's input limits, not medical advice.
// Each checkup contains one of these records. BigDecimal preserves decimal digits, while Integer holds
// whole numbers.
public record Vitals(BigDecimal temperature, Integer bpSystolic, Integer bpDiastolic,
                     // The field names include units where needed. For example, weightKg is the weight
                     // entered in kilograms.
                     Integer heartRate, Integer respiratoryRate, BigDecimal weightKg,
                     BigDecimal heightCm, Integer oxygenSaturation) {
    // CheckupController calls this before saving. A failed check throws an exception and stops the
    // write.
    public void validate() {
        // Check the allowed input range first, then check how many decimal places the database can
        // store.
        Validation.decimal(temperature, "Temperature", "25", "45");
        precision(temperature, "Temperature", 1);
        // The two pressure values, pulse and breathing rate each have their own whole-number input
        // limits.
        Validation.number(bpSystolic, "Systolic BP", 50, 250);
        Validation.number(bpDiastolic, "Diastolic BP", 30, 150);
        Validation.number(heartRate, "Heart rate", 20, 250);
        Validation.number(respiratoryRate, "Respiratory rate", 5, 60);
        // Weight can have two decimal places. Height can have one. Each field is checked separately.
        Validation.decimal(weightKg, "Weight", "1", "300");
        precision(weightKg, "Weight", 2);
        Validation.decimal(heightCm, "Height", "30", "250");
        precision(heightCm, "Height", 1);
        // This final field is entered as a whole percentage.
        Validation.number(oxygenSaturation, "Oxygen saturation", 50, 100);
    }

    // For example, 37.50 becomes 37.5 after removing trailing zeros, so it fits a one-place field.
    private void precision(BigDecimal value, String name, int places) {
        // Prevent values that would silently round on insertion into the DECIMAL columns.
        // scale() counts decimal places here. Reject extra significant digits instead of losing them
        // when saving.
        if (value.stripTrailingZeros().scale() > places) {
            throw ApiException.badRequest(name + " supports " + places + " decimal places.");
        }
    }
}
