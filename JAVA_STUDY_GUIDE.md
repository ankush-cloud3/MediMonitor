# Learn MediMonitor through one patient visit

Start in backend/src/main/java. The project has 19 Java files. Read the first two examples before studying the supporting classes.

## 1. Register a patient

Open frontend/js/patients.js beside PatientController.java. Find the POST request and the method marked @PostMapping. Spring turns the form JSON into a Patient record. The controller checks the fields, inserts a row and returns the saved patient.

Open Database.java. Match each question mark in the INSERT statement to its argument. The insert method returns the generated ID. A Map represents one row with named columns. A List of maps represents multiple rows.

Try tracing how a blank search and a name search produce different SQL queries.

## 2. Record a checkup

Checkup.java contains the visit details and a Vitals object. This is composition. CheckupController.create checks the patient, doctor and measurements. CheckupRepository.create calls sp_record_checkup to save the visit and measurements together. The MySQL trigger creates the initial alert rows.

Trace CheckupController.update next. A transaction keeps changes together. AlertRepository.refresh compares readings so that changing notes alone does not revive dismissed alerts.

## 3. Find each feature

| Feature | What to read |
|---|---|
| patient | PatientController handles registration, editing, search and deletion. |
| checkup | Checkup holds data, CheckupController handles requests and CheckupRepository runs the longer SQL operations. |
| vitals | Vitals validates measurements. VitalsController returns snapshots and trend data. |
| dashboard | DashboardController reads counts, charts and due dates. |
| search | SearchController adds one parameter for each search filter. |
| alert | AlertController lists and dismisses flags. AlertRepository manages stored flags and corrections. |
| auth | AuthController handles sign-in. AuthSession stores the doctor ID and token. AuthInterceptor checks requests. PasswordService verifies password hashes. |
| config | Database runs parameterized SQL. Validation checks fields. ApiException and ApiErrorHandler return readable errors. |

MediMonitorApplication.java starts Spring Boot. Its @Import list shows which classes Spring creates. All 19 Java files are directly inside backend/src/main/java/. JavaScript handles interactions and CSS handles layout and motion.

## 4. Rehearse a demo

Sign in, add a fictional patient, save a visit with a follow-up date and open History. Edit the follow-up date, review the dashboard and use Ctrl+K to find the visit. Explain which values came from MySQL and which elements the browser drew.
