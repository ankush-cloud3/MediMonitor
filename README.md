<div align="center">

# MediMonitor

**A clinic visit, from registration to follow-up.**

A Java and MySQL classroom project with a browser-based workspace for patient records, checkups, vital trends and follow-up dates.

![Java 21](https://img.shields.io/badge/Java-21-ED8B00?style=flat-square)
![Spring Boot 3.5.0](https://img.shields.io/badge/Spring_Boot-3.5.0-6DB33F?style=flat-square)
![MySQL 8](https://img.shields.io/badge/MySQL-8-00758F?style=flat-square)
![JavaScript](https://img.shields.io/badge/JavaScript-ES_Modules-F7DF1E?style=flat-square&logoColor=black)

[Quick start](#quick-start) · [Demo walkthrough](#demo-walkthrough) · [Architecture](#architecture) · [API](#api) · [Study guide](JAVA_STUDY_GUIDE.md)

<img src="frontend/assets/doctor-workstation.png" alt="Doctor working at a computer, from the MediMonitor sign-in screen" width="640">

</div>

> [!IMPORTANT]
> **Educational demo only.** Use fictional records on a local machine. The sample accounts have a public password and share access to clinic records. The alert rules illustrate programming concepts and are unsuitable for clinical decisions.

## What you can do

| Workspace | Features |
| --- | --- |
| Home and dashboard | See today's visits, a 14-day activity chart, common diagnoses, recent alerts and follow-ups due. |
| Patients | Register, edit and preview patients. Filter by name, phone or blood group and export the list to CSV. |
| New checkup | Record symptoms, diagnosis, notes, a follow-up date and eight measurements. Review the animated visit slip after saving. |
| History | Open a visit on the timeline, compare measurements over time, correct a record or clear a follow-up date. |
| Search | Combine patient names, keywords and date ranges. Press **Ctrl+K** or **⌘K** for quick search. |
| Clinical alerts | Filter stored flags, inspect the related visit and dismiss an alert while keeping the checkup. |

## Quick start

Install **JDK 21**, **Maven 3.9+** and **MySQL 8**. Start MySQL and open a terminal in the project root. Spring Boot serves the frontend and API together. No separate frontend build is required.

### 1. Prepare MySQL

For a fresh demo, run the following in MySQL Workbench using a local account that can create tables, views, triggers and stored procedures.

```sql
CREATE DATABASE medimonitor CHARACTER SET utf8mb4;
USE medimonitor;
```

With that database selected, execute [schema.sql](database/schema.sql) in full, then [seed.sql](database/seed.sql) **once**. The seed script explicitly selects `medimonitor`. It adds 3 demo doctors, 10 fictional patients and 17 checkups.

Already have a working MediMonitor database? Skip the import. The application does not initialize or reset the database at startup.

### 2. Configure your local connection

Copy [.env.example](.env.example) to `.env` in the project root.

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

**macOS or Linux**

```sh
cp .env.example .env
```

If you already have a local `.env`, keep it. Edit the file locally using plain, unquoted values. The launchers read it as Java properties, so double any literal backslashes.

| Setting | Example | Purpose |
| --- | --- | --- |
| `DB_HOST` | `localhost` | MySQL host |
| `DB_PORT` | `3306` | MySQL port |
| `DB_NAME` | `medimonitor` | Database containing the project tables |
| `DB_USER` | `medimonitor_app` | An existing local MySQL user with access to the database |
| `DB_PASSWORD` | Leave out of Git | Password for that MySQL user |
| `PORT` | `8082` | Browser and API port |
| `COOKIE_SECURE` | `false` | Allows the session cookie over local HTTP |

### 3. Build and launch

The source distribution excludes generated binaries. Build the JAR on first use and repeat these commands after changing Java or frontend files.

**Windows PowerShell**

```powershell
mvn -f backend/pom.xml clean package
New-Item -ItemType Directory -Force run
Copy-Item backend/target/medimonitor-1.0.0.jar run/medimonitor.jar -Force
.\run.bat
```

**macOS or Linux**

```sh
mvn -f backend/pom.xml clean package
mkdir -p run
cp backend/target/medimonitor-1.0.0.jar run/medimonitor.jar
sh run.sh
```

Open **[localhost:8082](http://localhost:8082)**, or use the port in your `.env`. For later launches, run `run.bat` or `sh run.sh`. Stop the server with **Ctrl+C**.

## Demo walkthrough

Sign in as **Dr. Asha Rao** with **`password123`** on the seeded database. This public demo password is separate from your private MySQL password.

1. Open **Patients** and register a fictional patient.
2. Select **New Checkup**. Enter the findings, measurements and a follow-up date within seven days. Save the visit.
3. Return to **Dashboard** and select the patient under **Follow-ups due**. The link opens the relevant visit in **History**.
4. Edit the visit to clear its follow-up date. The dashboard updates while the visit remains in the timeline.
5. Use **Ctrl+K** to find the same record again. Open **Clinical Alerts** to explore flags from the sample data.

> [!CAUTION]
> Deleting a patient also deletes their checkups, vitals and alerts through MySQL foreign keys. Use disposable demo records when testing deletion. CSV exports contain record details and should stay out of the repository.

## Architecture

```mermaid
flowchart LR
    UI["Browser · HTML, CSS and JavaScript"] -->|JSON over HTTP| API["Spring Boot controllers"]
    API --> DB["Database helper and repositories"]
    DB -->|JDBC| SQL[("MySQL")]
    SQL -->|Rows| DB
    DB --> API
    API -->|JSON| UI
```

The [startup class](backend/src/main/java/MediMonitorApplication.java) explicitly registers Spring components. All 19 Java files sit directly in [backend/src/main/java](backend/src/main/java/). Start with [PatientController](backend/src/main/java/PatientController.java) to follow a form submission from JSON to SQL.

| Location | Responsibility |
| --- | --- |
| [backend/src/main/java](backend/src/main/java/) | Controllers, data records, validation, authentication and database operations |
| [backend/src/main/resources](backend/src/main/resources/) | Spring Boot settings and environment variable defaults |
| [backend/pom.xml](backend/pom.xml) | Dependencies and packaging of the frontend into the JAR |
| [frontend/js](frontend/js/) | Page modules, API requests, charts, dialogs and search |
| [frontend/css](frontend/css/) · [assets](frontend/assets/) | Responsive layout, motion, illustrations and locally bundled Inter fonts |
| [database](database/) | Schema, views, trigger, stored procedure and fictional seed data |

### How a visit is saved

```mermaid
erDiagram
    DOCTORS ||--o{ CHECKUPS : records
    PATIENTS ||--o{ CHECKUPS : has
    CHECKUPS ||--o| VITALS : includes
    CHECKUPS ||--o{ ALERTS : generates
```

- **Create** — [CheckupController](backend/src/main/java/CheckupController.java) validates the request. [CheckupRepository](backend/src/main/java/CheckupRepository.java) calls `sp_record_checkup` to save the visit and measurements together. The `trg_vitals_alert` trigger creates initial flags.
- **Edit** — A transaction groups the visit, vitals and alert updates. [AlertRepository](backend/src/main/java/AlertRepository.java) compares old and new readings. Editing notes alone leaves dismissed alerts dismissed.
- **Read** — The `v_latest_vitals` view supplies the patient snapshot. The `v_follow_up_due` view finds outstanding follow-ups through the next seven days.

### Authentication and validation

The server keeps the doctor ID in an HTTP session. The frontend sends an `X-CSRF-Token` header with authenticated changes. Sessions expire after 30 minutes of inactivity. Successful sign-in upgrades legacy sample hashes to BCrypt. The backend validates form values and binds SQL parameters with JDBC.

## API

All routes below start with `/api`. The doctor picker and login are public. Other routes require a signed-in session.

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/auth/doctors`, `/auth/me` | List sign-in choices or restore the current profile |
| POST | `/auth/login`, `/auth/logout` | Start or end a session |
| GET | `/dashboard` | Load statistics, charts and follow-ups |
| GET, POST | `/patients` | List, filter or register patients |
| GET, PUT, DELETE | `/patients/{id}` | Read, update or delete a patient |
| GET | `/patients/{id}/checkups` | Read a patient's visit history |
| POST | `/checkups` | Record a visit with vitals |
| GET, PUT, DELETE | `/checkups/{id}` | Read, correct or delete a visit |
| GET | `/patients/{id}/vitals/latest`, `/patients/{id}/vitals/trend?vital=heart_rate` | Retrieve a snapshot or a time series |
| GET | `/search?keyword=demo&patient=Lee&from=2026-01-01&to=2026-01-31` | Search visits with optional filters |
| GET, DELETE | `/alerts?limit=30` (GET), `/alerts/{id}` (DELETE) | List or dismiss alerts |

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| Doctor list fails to load | Confirm MySQL is running, verify the local `.env` credentials and check that the schema and seed data were imported. |
| Port already in use | Change `PORT` in `.env`, restart the launcher and use that port in the browser. |
| Unable to access JAR | Complete the build and copy steps so `run/medimonitor.jar` exists. |
| Changes do not appear | Rebuild and copy the JAR, restart the server and refresh the browser. |
| Maven reports an unsupported release | Run `mvn -version` and check that Maven uses JDK 21. |

## Further reading

Follow the [Java study guide](JAVA_STUDY_GUIDE.md) for a feature-by-feature code walkthrough. The bundled Inter fonts include their [SIL Open Font License](frontend/assets/OFL.txt).

