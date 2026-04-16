## CampusConnect – Institute Management System (Demo)

CampusConnect is a browser‑based demo of an institute ERP with multi‑role dashboards (Admin, Faculty, Student, Parent). It is built as a static front‑end app, but internally simulates a full backend using Firebase (optional), `localStorage`, and an in‑browser SQLite database (`sql.js`) for credentials and core records.

This README focuses on the **core architecture and modules** so you can quickly create a PPT or documentation.

---

## 1. High‑Level Architecture

- **UI / Pages**
  - `index.html` – Landing page + unified login/registration.
  - `admin-dashboard.html` – Admin dashboard.
  - `faculty-dashboard.html` – Faculty dashboard.
  - `student-dashboard.html` – Student dashboard.
  - `parent-dashboard.html` – Parent portal/dashboard.

- **Front‑end only**
  - No dedicated backend server is required.
  - Uses:
    - Firebase (optional) for auth + Firestore when configured.
    - `localStorage` as an offline demo database.
    - **SQLite (via `sql.js`)** as an in‑browser `.sqlite` database that can be exported.

- **Global services / modules**
  - `main.js` – Core app bootstrap, login flows, registration, demo auto‑login, dashboard redirects.
  - `auth.js` – Auth abstraction (session handling, demo user validation).
  - `rbac.js` – Role‑based access control (permissions).
  - `security-manager.js` – Security policies, session timeout, validation, logging.
  - `database-integration.js` – Data access layer (Firebase + localStorage + SQLite bridge).
  - `sqlite-db.js` – SQLite (sql.js) wrapper, schema, and persistence.
  - `notification-manager.js` – Notifications and alerts.
  - `module-loader.js`, `module-integration.js`, `data-sync.js`, `realtime-updates.js` – Wiring and cross‑module coordination.

---

## 2. Roles & Dashboards

### 2.1 Admin

- **Page**: `admin-dashboard.html`
- **Main responsibilities**:
  - Manage students (`student-management.js`).
  - Manage faculty (`faculty-management.js`).
  - Monitor attendance (`attendance-management.js`).
  - Handle fee management (`fee-management.js`).
  - Configure settings and controls (`admin-controls.js`).
- **Key UI areas**:
  - Overview/statistics cards.
  - Student and faculty tables with CRUD.
  - Attendance and fee sections (data pulled via `DatabaseHelper` and mirrored in SQLite).

### 2.2 Faculty

- **Page**: `faculty-dashboard.html`
- **Main responsibilities**:
  - Create and manage assignments (`assignment-management.js`).
  - View submissions and grades.
  - Communicate with students/parents (via notifications/messages modules).
- **Key modules**:
  - `assignment-management.js` (faculty side) – create, list, delete assignments; view submissions.
  - `database-integration.js` – optional Firebase writes + localStorage + SQLite mirroring.

### 2.3 Student

- **Page**: `student-dashboard.html`
- **Main responsibilities**:
  - View assignments and submit work (`assignment-management.js` – student side).
  - Track personal attendance (`student-attendance.js`, `ai-attendance-client.js`).
  - Use UPI scanner module for fee/QR integrations (`upi-scanner.js`).
- **Key modules**:
  - `assignment-management.js` – loads assignments for the student’s class, handles submissions.
  - `student-attendance.js` / `ai-attendance-client.js` – student‑facing attendance views and AI demo.

### 2.4 Parent

- **Page**: `parent-dashboard.html`
- **Main responsibilities**:
  - Track child’s attendance, fees, and messages.
  - Receive announcements and contact faculty/admin.
- **Key module**:
  - `parent-dashboard.js` – builds a rich parent dashboard UI (cards, tabs, charts) and reads:
    - Fees: from `localStorage`/`DatabaseHelper` (and indirectly SQLite).
    - Attendance records: per‑student data to compute percentage and calendars.
    - Messages and announcements: from `localStorage` keys such as `messages_*` and `announcements`.

---

## 3. Authentication & Security

### 3.1 Login & Session Flow (`main.js`, `auth.js`)

- **Roles**: admin, faculty, student, parent.
- **Demo login**:
  - Quick Access cards on `index.html` call `quickLogin(role)`:
    - Instantly creates a **demo user** for the role.
    - Stores it in `localStorage.currentUser`.
    - Redirects to the corresponding dashboard (`admin-dashboard.html`, etc.).
  - The normal login modal is also wired to auto‑login using the selected role.

- **Manual login** (still supported if you want):
  - `handleLogin()`:
    - Reads username + password.
    - Calls `authenticateUser(username, password, currentRole)`.
  - `authenticateUser()`:
    1. Checks **demo credentials** (for offline testing).
    2. If Firebase is configured, attempts `firebase.auth().signInWithEmailAndPassword(...)` and loads user data from Firestore.
    3. Checks **localStorage registered users**.
    4. Checks **SQLite users table** via `SQLiteDB.findUserForLogin(...)`.

- **Session persistence**:
  - `currentUser` stored in `localStorage`.
  - `enforceAuthOnDashboards()` ensures dashboards always have a user (auto demo user fallback if opened directly).

### 3.2 Security Manager (`security-manager.js`)

- Controls:
  - Session timeout and idle detection.
  - Login attempt tracking and account lockout.
  - Role‑based permissions (separate from `rbac.js` but complementary).
  - Input validation:
    - Email format, password strength.
    - XSS checks (script tags, `javascript:` URLs, event handler attributes).
    - Basic SQL injection pattern checks.
  - Security logging:
    - Events like `login_success`, `login_failed`, `session_timeout` are stored in `localStorage.securityLogs`.

### 3.3 RBAC (`rbac.js`)

- Defines high‑level permissions per role:
  - Admin: `['*']` (full access).
  - Faculty: assignment/attendance write, profile edit, etc.
  - Student: read‑only on assignments/attendance/fees, profile edit.
  - Parent: read‑only on child performance and fees.
- Helper:
  - `RBAC.can(role, action)` and `RBAC.guard(role, action, onDeny)` used by UI modules to enable/disable actions.

---

## 4. Data Layer & SQLite Integration

### 4.1 Database Integration (`database-integration.js`)

- **Purpose**: Unified data access layer with 3 tiers:
  1. **Firebase** (if configured and available).
  2. **LocalStorage** (offline fallback and demo dataset).
  3. **SQLite (sql.js)** for persistent `.sqlite` backing.

- **Key entities**:
  - Students:
    - `addStudent(studentData)` – writes to Firebase or localStorage, then mirrors into SQLite `users` table.
    - `getAllStudents()` – merges registered and sample students.
  - Faculty:
    - `addFaculty(facultyData)` – similar pattern to `addStudent`.
    - `getAllFaculty()`.
  - Attendance:
    - `markAttendance(attendanceData)` – writes per‑student and global attendance in localStorage and mirrors each record into SQLite `attendance` table.
    - `getAttendance(studentId, dateRange)`.
  - Fees:
    - `addFeeRecord(feeData)`, `getAllFees()`.
  - User registration:
    - `registerUser(userData, role)` – Firebase Auth + Firestore when enabled, otherwise localStorage.
  - Utility:
    - `checkEmailExists(email)`, `exportData(type)`, `importData(file, type)`, `clearAllData()`.

- **Global helper**:
  - `window.DatabaseHelper` wraps the main methods for use across modules.

### 4.2 SQLite Wrapper (`sqlite-db.js`)

- Uses **sql.js** (SQLite compiled to WebAssembly) to run a real SQLite database **entirely in the browser**.
- **Tables**:
  - `users(id, username, email, password, role, extra JSON)`.
  - `assignments(id, title, subject, class, description, dueDate, maxMarks, facultyId, facultyName, status, createdAt)`.
  - `attendance(id, studentId, studentName, rollNumber, class, section, status, date, timestamp, markedBy)`.
- **Persistence**:
  - Entire DB is exported to a byte array and stored as base64 in `localStorage.campusconnect_sqlite_db`.
  - Can be **exported as `campusconnect.sqlite`** using `SQLiteDB.exportToFile()` (for backup/reporting).
- **Key methods**:
  - `SQLiteDB.init()` – async initialization (auto‑runs on DOMContentLoaded).
  - `SQLiteDB.upsertUser(user)` – insert/update a user row.
  - `SQLiteDB.findUserForLogin(identifier, password, role)` – used by `authenticateUser`.
  - `SQLiteDB.insertAssignment(a)` – used by assignment module.
  - `SQLiteDB.insertAttendance(rec)` – used by attendance module.
  - `SQLiteDB.run(sql, params)`, `SQLiteDB.select(sql, params)` – low‑level helpers if needed.

---

## 5. Core Feature Modules (for PPT slides)

You can structure PPT slides around these modules:

- **Authentication & Access**
  - `main.js` – login, role selection, auto demo login, dashboard redirection.
  - `auth.js` – session abstraction, fallback login checks.
  - `rbac.js` – permission checks per role.
  - `security-manager.js` – session timeout, validation, audit logs.

- **User & Role Management**
  - `student-management.js` – student CRUD, filters, charts, CSV export.
  - `faculty-management.js` – faculty CRUD and listing.
  - `admin-controls.js` – admin‑side configuration and toggles.

- **Academic Features**
  - `attendance-management.js` – bulk marking, analytics, charts.
  - `student-attendance.js` – student view of personal attendance.
  - `ai-attendance-client.js` – AI/face‑recognition attendance demo integration (front‑end only).
  - `assignment-management.js` – full assignment lifecycle (create, view, submit, grade demo).

- **Finance / Fees**
  - `fee-management.js` – admin view of fee records.
  - `payments.js`, `upi-scanner.js` – fee payment and QR/UPI demo.

- **Communication**
  - `notification-manager.js`, `notification-system.js` – toast notifications and messaging helpers.
  - Messaging inside `parent-dashboard.js` – parent ↔ teacher/admin messages.

- **Parent Experience**
  - `parent-dashboard.js` – rich UI for parents:
    - Real‑time‑style cards: fees, attendance, messages.
    - Tabs for Fee Management, Attendance, Messages, Announcements.
    - Local data + `DatabaseHelper` + (indirect) SQLite storage.

---

## 6. Demo / Data Flow (Storyline for PPT)

1. **User lands on `index.html`**:
   - Sees hero section, features, and **Quick Access** cards.
   - Choosing a card (e.g., Parent Portal) triggers `quickLogin('parent')`.

2. **Auto‑login & Session**:
   - `quickLogin`:
     - Creates a demo user object for the role.
     - Saves it to `localStorage.currentUser`.
     - Redirects to the relevant dashboard.
   - Security manager tracks session activity and timeout.

3. **Dashboard Usage**:
   - Admin uses Student / Faculty / Attendance / Fee modules:
     - Operations call `DatabaseHelper` methods.
     - Data is written to Firebase (if configured), `localStorage`, and mirrored into SQLite.
   - Faculty creates assignments, students submit, parents see results/announcements.

4. **Data Persistence & Export**:
   - All key records persist in the browser across refreshes.
   - Admin can export JSON (via `DatabaseIntegration.exportData`) and CSV (via `DashboardUtils.exportToCSV`).
   - A full SQLite database can be **downloaded as `campusconnect.sqlite`** for offline analysis or backup.

---

## 7. Suggested PPT Slide Outline

- **Slide 1** – Title & Overview  
  - CampusConnect: Institute Management System (Demo)

- **Slide 2** – Roles & Dashboards  
  - Admin, Faculty, Student, Parent + screenshots.

- **Slide 3** – Architecture  
  - Front‑end only, Firebase (optional), localStorage, SQLite (sql.js).

- **Slide 4** – Authentication & Security  
  - Login flow, auto‑demo login, RBAC, Security Manager.

- **Slide 5** – Data Layer  
  - `database-integration.js` + `sqlite-db.js`, user/assignment/attendance tables.

- **Slide 6** – Core Academic Modules  
  - Student, Faculty, Attendance, Assignments.

- **Slide 7** – Parent Experience  
  - Parent dashboard cards, tabs, and data sources.

- **Slide 8** – Demo Flow  
  - From Quick Access click → dashboard → data stored in SQLite → export.

# Campus Connect - School Management System

A comprehensive school management system with real-time assignment management, fee tracking, messaging, and result publishing capabilities.

## 🚀 Features

### Assignment Management System
- **Faculty Features:**
  - Create assignments with file attachments (PDF, JPG, PNG)
  - Set due dates, maximum marks, and detailed descriptions
  - View all assignments with filtering options
  - Track student submissions
  - Grade assignments and provide feedback
  - Real-time notifications for new submissions

- **Student Features:**
  - View all assigned assignments
  - Download assignment files
  - Submit assignments with file uploads
  - Track submission status and grades
  - Real-time updates for new assignments

### Real-time Updates
- **Live Notifications:** Instant notifications for new assignments, messages, and results
- **Fee Management:** Real-time fee status updates and payment tracking
- **Message System:** Direct communication between faculty, students, and administration
- **Result Publishing:** Instant result updates with grades and rankings

### File Management
- **Multi-format Support:** PDF, JPG, PNG file uploads and downloads
- **Firebase Storage Integration:** Secure cloud storage for all files
- **File Preview:** Visual file preview before download
- **Size Validation:** Automatic file size and type validation

### User Roles
- **Admin:** Complete system administration and oversight
- **Faculty:** Assignment creation, grading, and student management
- **Student:** Assignment submission, result viewing, fee tracking
- **Parent:** Child progress monitoring and communication

## 🛠️ Technology Stack

- **Frontend:** HTML5, CSS3, JavaScript (ES6+)
- **Backend:** Firebase (Firestore, Storage, Authentication)
- **Real-time:** Firebase Realtime Database
- **Styling:** Custom CSS with responsive design
- **Icons:** Font Awesome 6.0

## 📁 Project Structure

```
CAMPUS CONNECT/
├── index.html                  # Landing page with login
├── faculty-dashboard.html      # Faculty portal
├── student-dashboard.html      # Student portal
├── admin-dashboard.html        # Admin portal
├── parent-dashboard.html       # Parent portal
├── styles.css                  # Main stylesheet
├── dashboard-styles.css        # Dashboard-specific styles
├── main.js                     # Core application logic
├── firebase-config.js          # Firebase configuration
├── assignment-management.js    # Assignment system
├── realtime-updates.js         # Real-time updates
├── demo-data.js               # Sample data initialization
└── module-integration.js      # Module integration system
```

## 🚀 Getting Started

### Prerequisites
- Modern web browser (Chrome, Firefox, Safari, Edge)
- Firebase project setup (optional for demo)

### Installation
1. Clone or download the project files
2. Open `index.html` in your web browser
3. The system will initialize with demo data automatically

### Demo Credentials
- **Admin:** admin / Adm!n#2025
- **Faculty:** faculty / Fac^2025$
- **Student:** student / Stud@2025
- **Parent:** parent / Par3nt2025

## 📱 Usage Guide

### For Faculty
1. **Login** with faculty credentials
2. **Navigate** to Assignments section
3. **Create Assignment:**
   - Click "Create Assignment" button
   - Fill in assignment details
   - Upload files (PDF, JPG, PNG)
   - Set due date and maximum marks
   - Publish assignment
4. **Track Submissions:**
   - View all student submissions
   - Grade assignments
   - Provide feedback

### For Students
1. **Login** with student credentials
2. **View Assignments:**
   - See all assigned work
   - Filter by status (pending, submitted, graded)
   - Download assignment files
3. **Submit Assignments:**
   - Click "Submit" on any pending assignment
   - Upload your work files
   - Add comments if needed
   - Submit before due date
4. **Track Progress:**
   - View submission status
   - Check grades and feedback
   - Monitor fee status
   - Read messages and notifications

###For parents
Improves parent experience
Elevates parent experience through unhindered communication,
 real-time student performance reports, a dedicated parent portal & mobile app, and more.



### Real-time Features
- **Live Updates:** All changes appear instantly across all user interfaces
- **Notifications:** Toast notifications for important updates
- **Status Tracking:** Real-time status updates for assignments, fees, and messages
- **Auto-refresh:** Data refreshes automatically without page reload

## 🎨 UI/UX Features

### Responsive Design
- Mobile-first approach
- Adaptive layouts for all screen sizes
- Touch-friendly interface elements

### Modern Interface
- Clean, professional design
- Intuitive navigation
- Color-coded status indicators
- Smooth animations and transitions

### Accessibility
- Keyboard navigation support
- Screen reader compatibility
- High contrast color schemes
- Clear typography and spacing

## 🔧 Configuration

### Firebase Setup (Optional)
1. Create a Firebase project
2. Enable Firestore Database
3. Enable Firebase Storage
4. Update `firebase-config.js` with your project credentials

### Customization
- Modify user roles in `main.js`
- Update demo data in `demo-data.js`
- Customize styling in CSS files
- Add new features in respective JavaScript files

## 📊 Database Schema

### Collections
- **assignments:** Assignment details and metadata
- **assignment_submissions:** Student submissions and grades
- **fees:** Fee records and payment status
- **messages:** Communication between users
- **notifications:** System notifications
- **results:** Academic results and grades
- **announcements:** School-wide announcements

### File Storage
- **assignments/:** Faculty-uploaded assignment files
- **submissions/:** Student-submitted work files

## 🔒 Security Features

- **Role-based Access:** Different permissions for each user type
- **File Validation:** Type and size validation for uploads
- **Data Validation:** Input sanitization and validation
- **Secure Storage:** Firebase security rules for data protection

## 🚀 Future Enhancements

- **Mobile App:** Native mobile applications
- **Video Support:** Video assignment submissions
- **Advanced Analytics:** Detailed performance metrics
- **Integration:** Third-party tool integrations
- **Offline Support:** Offline functionality with sync

## 🤝 Contributing

1. Fork the project
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License - see the LICENSE file for details.

## 📞 Support

For support and questions:
- Create an issue in the project repository
- Contact the development team
- Check the documentation for common solutions

## 🎯 Key Benefits

- **Seamless Workflow:** Streamlined assignment management process
- **Real-time Communication:** Instant updates and notifications
- **File Management:** Easy upload and download of various file formats
- **User-friendly:** Intuitive interface for all user types
- **Scalable:** Built to handle growing user base
- **Secure:** Robust security measures and data protection

---

**Campus Connect** - Connecting education through technology! 🎓✨


