-- MediMonitor schema
-- Educational project. Sample data only. Not certified medical software.

CREATE TABLE IF NOT EXISTS doctors (
    doctor_id     INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    specialization VARCHAR(100) NOT NULL DEFAULT 'General Medicine',
    phone         VARCHAR(20),
    license_no    VARCHAR(50) UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS patients (
    patient_id INT AUTO_INCREMENT PRIMARY KEY,
    name       VARCHAR(100) NOT NULL,
    age        INT NOT NULL CHECK (age >= 0 AND age <= 130),
    gender     ENUM('Male', 'Female', 'Other') NOT NULL,
    phone      VARCHAR(20),
    blood_group VARCHAR(10),
    address    VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_patients_name (name)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS checkups (
    checkup_id    INT AUTO_INCREMENT PRIMARY KEY,
    patient_id    INT NOT NULL,
    doctor_id     INT NOT NULL,
    visit_datetime DATETIME NOT NULL,
    symptoms      TEXT,
    diagnosis     VARCHAR(255),
    notes         TEXT,
    follow_up_date DATE NULL,
    created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_checkups_patient FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
    CONSTRAINT fk_checkups_doctor  FOREIGN KEY (doctor_id)  REFERENCES doctors(doctor_id),
    INDEX idx_checkups_patient (patient_id, visit_datetime DESC),
    INDEX idx_checkups_followup (follow_up_date),
    INDEX idx_checkups_visit (visit_datetime)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS vitals (
    vital_id       INT AUTO_INCREMENT PRIMARY KEY,
    checkup_id     INT NOT NULL UNIQUE,
    temperature    DECIMAL(4,1) COMMENT 'Celsius',
    bp_systolic    INT COMMENT 'mmHg',
    bp_diastolic   INT COMMENT 'mmHg',
    heart_rate     INT COMMENT 'bpm',
    respiratory_rate INT COMMENT 'breaths/min',
    weight_kg      DECIMAL(5,2),
    height_cm      DECIMAL(5,1),
    oxygen_saturation INT COMMENT 'percent',
    CONSTRAINT fk_vitals_checkup FOREIGN KEY (checkup_id) REFERENCES checkups(checkup_id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS alerts (
    alert_id   INT AUTO_INCREMENT PRIMARY KEY,
    checkup_id INT NOT NULL,
    vital_name VARCHAR(30) NOT NULL,
    value_str  VARCHAR(30) NOT NULL,
    message    VARCHAR(255) NOT NULL,
    severity   ENUM('warning', 'critical') NOT NULL DEFAULT 'warning',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_alerts_checkup FOREIGN KEY (checkup_id) REFERENCES checkups(checkup_id) ON DELETE CASCADE,
    INDEX idx_alerts_checkup (checkup_id)
) ENGINE=InnoDB;

-- ------------------------------------------------------------------
-- View: latest vitals snapshot per patient
-- ------------------------------------------------------------------
CREATE OR REPLACE VIEW v_latest_vitals AS
SELECT c.patient_id, p.name AS patient_name, c.checkup_id, c.visit_datetime,
       v.temperature, v.bp_systolic, v.bp_diastolic, v.heart_rate,
       v.respiratory_rate, v.weight_kg, v.height_cm, v.oxygen_saturation
FROM (
    SELECT patient_id, checkup_id, visit_datetime,
           ROW_NUMBER() OVER (PARTITION BY patient_id ORDER BY visit_datetime DESC) AS rn
    FROM checkups
) latest
JOIN checkups c ON c.checkup_id = latest.checkup_id AND latest.rn = 1
JOIN patients p ON p.patient_id = c.patient_id
JOIN vitals v ON v.checkup_id = c.checkup_id;

-- ------------------------------------------------------------------
-- View: follow-ups due today or within the next 7 days (or overdue)
-- ------------------------------------------------------------------
CREATE OR REPLACE VIEW v_follow_up_due AS
SELECT c.checkup_id, c.patient_id, p.name AS patient_name, p.phone,
       c.follow_up_date, c.diagnosis,
       DATEDIFF(c.follow_up_date, CURDATE()) AS days_until,
       CASE
           WHEN c.follow_up_date < CURDATE() THEN 'overdue'
           WHEN c.follow_up_date = CURDATE() THEN 'today'
           ELSE 'upcoming'
       END AS status
FROM checkups c
JOIN patients p ON p.patient_id = c.patient_id
WHERE c.follow_up_date IS NOT NULL
  AND c.follow_up_date <= DATE_ADD(CURDATE(), INTERVAL 7 DAY)
  AND NOT EXISTS (
      SELECT 1 FROM checkups c2
      WHERE c2.patient_id = c.patient_id
        AND c2.visit_datetime > c.visit_datetime
  )
ORDER BY c.follow_up_date;

-- ------------------------------------------------------------------
-- Trigger: flag abnormal vitals on insert
-- ------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_vitals_alert;

DELIMITER $$
CREATE TRIGGER trg_vitals_alert AFTER INSERT ON vitals
FOR EACH ROW
BEGIN
    IF NEW.temperature > 38.0 THEN
        INSERT INTO alerts (checkup_id, vital_name, value_str, message, severity)
        VALUES (NEW.checkup_id, 'temperature', CONCAT(NEW.temperature, ' C'),
                'Fever: temperature above 38.0 C', 'warning');
    ELSEIF NEW.temperature < 35.0 THEN
        INSERT INTO alerts (checkup_id, vital_name, value_str, message, severity)
        VALUES (NEW.checkup_id, 'temperature', CONCAT(NEW.temperature, ' C'),
                'Low temperature below 35.0 C', 'warning');
    END IF;

    IF NEW.bp_systolic > 140 OR NEW.bp_diastolic > 90 THEN
        INSERT INTO alerts (checkup_id, vital_name, value_str, message, severity)
        VALUES (NEW.checkup_id, 'blood_pressure',
                CONCAT(NEW.bp_systolic, '/', NEW.bp_diastolic, ' mmHg'),
                'High blood pressure (normal <= 140/90)',
                IF(NEW.bp_systolic >= 180 OR NEW.bp_diastolic >= 120, 'critical', 'warning'));
    ELSEIF NEW.bp_systolic < 90 OR NEW.bp_diastolic < 60 THEN
        INSERT INTO alerts (checkup_id, vital_name, value_str, message, severity)
        VALUES (NEW.checkup_id, 'blood_pressure',
                CONCAT(NEW.bp_systolic, '/', NEW.bp_diastolic, ' mmHg'),
                'Low blood pressure', 'warning');
    END IF;

    IF NEW.heart_rate > 100 THEN
        INSERT INTO alerts (checkup_id, vital_name, value_str, message, severity)
        VALUES (NEW.checkup_id, 'heart_rate', CONCAT(NEW.heart_rate, ' bpm'),
                'High heart rate (normal 60-100 bpm)', 'warning');
    ELSEIF NEW.heart_rate < 60 THEN
        INSERT INTO alerts (checkup_id, vital_name, value_str, message, severity)
        VALUES (NEW.checkup_id, 'heart_rate', CONCAT(NEW.heart_rate, ' bpm'),
                'Low heart rate (normal 60-100 bpm)', 'warning');
    END IF;

    IF NEW.oxygen_saturation < 94 THEN
        INSERT INTO alerts (checkup_id, vital_name, value_str, message, severity)
        VALUES (NEW.checkup_id, 'oxygen_saturation', CONCAT(NEW.oxygen_saturation, ' %'),
                'Low oxygen saturation (< 94 %)',
                IF(NEW.oxygen_saturation < 90, 'critical', 'warning'));
    END IF;

    IF NEW.respiratory_rate > 20 THEN
        INSERT INTO alerts (checkup_id, vital_name, value_str, message, severity)
        VALUES (NEW.checkup_id, 'respiratory_rate', CONCAT(NEW.respiratory_rate, ' /min'),
                'High respiratory rate (normal 12-20)', 'warning');
    END IF;
END$$
DELIMITER ;

-- ------------------------------------------------------------------
-- Stored procedure: record a checkup + vitals atomically
-- Returns: -1 patient not found, -2 doctor not found, -3 duplicate/no vitals
-- ------------------------------------------------------------------
DROP PROCEDURE IF EXISTS sp_record_checkup;

DELIMITER $$
CREATE PROCEDURE sp_record_checkup(
    IN  p_patient_id    INT,
    IN  p_doctor_id     INT,
    IN  p_visit_datetime DATETIME,
    IN  p_symptoms      TEXT,
    IN  p_diagnosis     VARCHAR(255),
    IN  p_notes         TEXT,
    IN  p_follow_up_date DATE,
    IN  p_temperature   DECIMAL(4,1),
    IN  p_bp_systolic   INT,
    IN  p_bp_diastolic  INT,
    IN  p_heart_rate    INT,
    IN  p_resp_rate     INT,
    IN  p_weight_kg     DECIMAL(5,2),
    IN  p_height_cm     DECIMAL(5,1),
    IN  p_spo2          INT,
    OUT p_checkup_id    INT
)
proc: BEGIN
    DECLARE v_patient INT;
    DECLARE v_doctor  INT;
    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        SET p_checkup_id = -4;
    END;

    START TRANSACTION;

    SELECT patient_id INTO v_patient FROM patients WHERE patient_id = p_patient_id;
    IF v_patient IS NULL THEN
        SET p_checkup_id = -1;
        ROLLBACK;
        LEAVE proc;
    END IF;

    SELECT doctor_id INTO v_doctor FROM doctors WHERE doctor_id = p_doctor_id;
    IF v_doctor IS NULL THEN
        SET p_checkup_id = -2;
        ROLLBACK;
        LEAVE proc;
    END IF;

    INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date)
    VALUES (p_patient_id, p_doctor_id, p_visit_datetime, p_symptoms, p_diagnosis, p_notes, p_follow_up_date);

    SET p_checkup_id = LAST_INSERT_ID();

    INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate,
                        respiratory_rate, weight_kg, height_cm, oxygen_saturation)
    VALUES (p_checkup_id, p_temperature, p_bp_systolic, p_bp_diastolic, p_heart_rate,
            p_resp_rate, p_weight_kg, p_height_cm, p_spo2);

    COMMIT;
END$$
DELIMITER ;
