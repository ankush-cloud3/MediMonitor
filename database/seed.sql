-- MediMonitor seed data. ALL FAKE / SAMPLE DATA. Do not use real patient information.

USE medimonitor;

INSERT INTO doctors (name, specialization, phone, license_no, password_hash) VALUES
('Dr. Asha Rao',      'General Medicine', '9800000001', 'LIC-1001', SHA2('password123', 256)),
('Dr. Ben Carter',    'Family Medicine',  '9800000002', 'LIC-1002', SHA2('password123', 256)),
('Dr. Mei Lin',       'Pediatrics',       '9800000003', 'LIC-1003', SHA2('password123', 256));

INSERT INTO patients (name, age, gender, phone, blood_group, address) VALUES
('Ravi Kumar',      34, 'Male',   '9700000001', 'B+',  '12 Rose Street'),
('Sita Sharma',     28, 'Female', '9700000002', 'O+',  '45 Park Avenue'),
('John Doe',        52, 'Male',   '9700000003', 'A+',  '8 Lake View Road'),
('Maria Garcia',    45, 'Female', '9700000004', 'AB-', '3 Hill Side Lane'),
('Aarav Patel',      7, 'Male',   '9700000005', 'B-',  '21 Mango Grove'),
('Emily Chen',      31, 'Female', '9700000006', 'O-',  '99 River Bank'),
('Mohammed Ali',    60, 'Male',   '9700000007', 'A-',  '6 City Center'),
('Priya Nair',      26, 'Female', '9700000008', 'B+',  '14 Garden Cross'),
('Tom Becker',      39, 'Male',   '9700000009', 'O+',  '77 Station Road'),
('Lena Fischer',    19, 'Female', '9700000010', 'A+',  '3 College Lane');


-- ------------------------------------------------------------------
-- Checkups + vitals. Dates relative to today so follow-ups are demo-able.
-- ------------------------------------------------------------------

-- Ravi Kumar (1): fever 10 days ago, follow-up 3 days ago (overdue)
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(1, 1, DATE_SUB(NOW(), INTERVAL 10 DAY), 'Fever 38.6 C, body ache, sore throat', 'Viral fever', 'Paracetamol, rest advised.', DATE_SUB(CURDATE(), INTERVAL 3 DAY));
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 38.6, 128, 82, 96, 18, 72.5, 172, 97);

-- Sita Sharma (2): BP check 20 days ago, follow-up tomorrow
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(2, 1, DATE_SUB(NOW(), INTERVAL 20 DAY), 'Routine BP check, mild headache', 'Borderline hypertension', 'Diet advice, recheck BP next week.', DATE_ADD(CURDATE(), INTERVAL 1 DAY));
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.8, 145, 92, 88, 16, 58.0, 160, 98);

-- John Doe (3): diabetes follow-up 15 days ago, follow-up in 5 days
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(3, 1, DATE_SUB(NOW(), INTERVAL 15 DAY), 'Routine sugar check, occasional fatigue', 'Type 2 diabetes - review', 'Continue metformin, walk 30 min daily.', DATE_ADD(CURDATE(), INTERVAL 5 DAY));
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.7, 136, 86, 78, 17, 88.3, 178, 97);

-- Maria Garcia (4): cold 8 days ago, no follow-up
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(4, 2, DATE_SUB(NOW(), INTERVAL 8 DAY), 'Runny nose, sneezing, mild congestion', 'Common cold', 'Supportive care. No antibiotics.', NULL);
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 37.2, 118, 76, 72, 15, 64.2, 165, 99);

-- Aarav Patel (5): vaccination 5 days ago
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(5, 3, DATE_SUB(NOW(), INTERVAL 5 DAY), 'Well visit for vaccination', 'Immunization given', 'DT booster given. Observe 15 min.', DATE_ADD(CURDATE(), INTERVAL 25 DAY));
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.6, 98, 62, 102, 20, 22.4, 122, 99);

-- Emily Chen (6): minor injury 3 days ago, follow-up in 2 days
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(6, 2, DATE_SUB(NOW(), INTERVAL 3 DAY), 'Minor cut on left forearm, local pain', 'Minor injury - dressing', 'Wound cleaned, dressed. Tetanus up to date.', DATE_ADD(CURDATE(), INTERVAL 2 DAY));
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.9, 112, 70, 84, 16, 55.1, 158, 98);

-- Mohammed Ali (7): high BP 2 days ago, follow-up in 6 days (critical reading demo)
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(7, 1, DATE_SUB(NOW(), INTERVAL 2 DAY), 'Dizziness, BP check requested', 'Hypertension - review urgently', 'Started on medication. Strict low-salt diet.', DATE_ADD(CURDATE(), INTERVAL 6 DAY));
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.8, 158, 98, 94, 18, 81.0, 175, 96);

-- Priya Nair (8): fever 1 day ago (latest), follow-up today
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(8, 2, DATE_SUB(NOW(), INTERVAL 1 DAY), 'Fever 39.1 C, cough, body ache', 'Viral fever with cough', 'Fluids, paracetamol. Return if fever > 72 h.', DATE_ADD(CURDATE(), INTERVAL 1 DAY));
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 39.1, 122, 80, 108, 22, 59.8, 162, 95);

-- Tom Becker (9): routine check 4 days ago
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(9, 1, DATE_SUB(NOW(), INTERVAL 4 DAY), 'Routine annual check, mild back pain', 'Musculoskeletal back pain', 'Stretching exercises, ergonomics advice.', NULL);
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.6, 126, 84, 74, 15, 79.5, 180, 98);

-- Lena Fischer (10): low SpO2 demo 6 days ago, follow-up overdue by 1 day
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(10, 3, DATE_SUB(NOW(), INTERVAL 6 DAY), 'Chest tightness after climbing stairs, mild wheeze', 'Mild asthma - review', 'Reliever inhaler issued. Technique demonstrated.', DATE_SUB(CURDATE(), INTERVAL 1 DAY));
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.9, 116, 74, 92, 21, 57.3, 167, 93);

-- Older history for trend charts: Ravi Kumar (1) earlier visits
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(1, 1, DATE_SUB(NOW(), INTERVAL 90 DAY), 'Routine BP check', 'Normotensive', 'No medication.', NULL);
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.6, 124, 80, 76, 15, 75.0, 172, 98);

INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(1, 1, DATE_SUB(NOW(), INTERVAL 45 DAY), 'Follow-up for weight', 'Lifestyle advice', 'Diet plan reviewed.', NULL);
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.7, 126, 81, 80, 16, 73.8, 172, 98);

-- John Doe (3) earlier visits for BP/weight trends
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(3, 1, DATE_SUB(NOW(), INTERVAL 120 DAY), 'Routine diabetes review', 'Type 2 diabetes - stable', 'Continue medication.', NULL);
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.7, 132, 84, 82, 17, 90.1, 178, 98);

INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(3, 1, DATE_SUB(NOW(), INTERVAL 60 DAY), 'Routine diabetes review', 'Type 2 diabetes - improving', 'HbA1c down. Keep walking.', NULL);
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.6, 134, 85, 80, 17, 89.0, 178, 98);

-- A few more varied visits for search demo
INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(2, 2, DATE_SUB(NOW(), INTERVAL 40 DAY), 'Migraine, light sensitivity', 'Migraine', 'Hydration, rest. Review if worse.', NULL);
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.5, 120, 78, 86, 16, 57.5, 160, 99);


INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(4, 2, DATE_SUB(NOW(), INTERVAL 30 DAY), 'Allergic sneezing, itchy eyes', 'Seasonal allergy', 'Antihistamine advised.', NULL);
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.4, 115, 74, 70, 15, 64.5, 165, 99);

INSERT INTO checkups (patient_id, doctor_id, visit_datetime, symptoms, diagnosis, notes, follow_up_date) VALUES
(9, 2, DATE_SUB(NOW(), INTERVAL 70 DAY), 'Ankle sprain after jogging', 'Minor injury - sprain', 'RICE, bandage support.', NULL);
INSERT INTO vitals (checkup_id, temperature, bp_systolic, bp_diastolic, heart_rate, respiratory_rate, weight_kg, height_cm, oxygen_saturation)
VALUES (LAST_INSERT_ID(), 36.7, 130, 85, 88, 17, 80.2, 180, 98);
