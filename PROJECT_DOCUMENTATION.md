# CampusConnect Project Documentation (Backend-First REST)

## 1) Overview
CampusConnect is a multi-role institute management system (Admin, Faculty, Student, Parent). The project is implemented as a static frontend (HTML + JavaScript) backed by:

1. **Firebase Authentication (client-side sign-in)**.
2. **Firebase Firestore (data storage)**.
3. **Firebase Storage (file uploads, e.g. assignment attachments)**.
4. A local **Node/Express backend** (Firebase Admin SDK) that exposes **REST APIs** for the frontend.

The intent of this architecture is to keep the frontend “thin” and route core data reads/writes through the backend using the Firebase **ID token**.

## 2) Frontend entry points (HTML)
Main UI pages:
- `index.html` (landing + login modal)
- `admin-dashboard.html` (Admin management)
- `faculty-dashboard.html` (Faculty assignment creation/review)
- `student-dashboard.html` (Student assignments + AI/UPI integrations)
- `parent-dashboard.html` (Parent fees/attendance/messages)

> Legacy production prototypes have been removed and the project now centers on the single main frontend.

## 3) Frontend module integration (event bus)
Some feature modules listen for cross-module events (for example `studentLogin` and `parentLogin`).

To support this, the project includes:
- `integration-bus.js` → defines `window.ModuleEventBus`

`main.js` emits role login events (based on `currentUser.role`) once the dashboard loads:
- `adminLogin`
- `studentLogin`
- `parentLogin`

## 4) Data access layer in the frontend
The canonical data API surface for the frontend is `DatabaseHelper`:
- `firebase-config.js` exposes `window.DatabaseHelper`.

After the backend-first migration:
- `DatabaseHelper` methods are adapted to call the Node backend via `fetch`.
- Requests include `Authorization: Bearer <firebase-id-token>`.

## 5) Node/Express backend
Backend location:
- `backend/server.js`

Backend port:
- `http://localhost:8081`

### 5.1 Health
- `GET /api/health`

### 5.2 Core REST endpoints (used by `DatabaseHelper`)
Students/Faulty:
- `GET /api/students`
- `POST /api/students`
- `PUT /api/students/:id`
- `DELETE /api/students/:id`
- `GET /api/students/:id`

- `GET /api/faculty`
- `POST /api/faculty`
- `PUT /api/faculty/:id`
- `DELETE /api/faculty/:id`

Assignments + submissions:
- `GET /api/assignments?class=&subject=&facultyId=&status=`
- `GET /api/assignments/:id`
- `POST /api/assignments`
- `PUT /api/assignments/:id`
- `DELETE /api/assignments/:id`

- `GET /api/assignment-submissions?assignmentId=...`
- `GET /api/assignment-submissions/student/:studentId`
- `POST /api/assignment-submissions`
- `PUT /api/assignment-submissions/:id/grade`

Attendance:
- `GET /api/attendance?studentId=&start=&end=`
- `POST /api/attendance/bulk` (bulk create)
- `PUT /api/attendance/:id`
- `DELETE /api/attendance/:id`

Fees:
- `GET /api/fees?studentId=...` (admin can list all without `studentId`)
- `POST /api/fees`

Announcements:
- `GET /api/announcements?audience=parents|students|faculty`
- `POST /api/announcements`

Messages (REST-only for now):
- `GET /api/messages?recipientId=&recipientType=`
- `POST /api/messages`

### 5.3 Admin endpoints (bank/QR/settings/reports)
- Bank accounts:
  - `GET /api/admin/bank-accounts`
  - `POST /api/admin/bank-accounts`
  - `PUT /api/admin/bank-accounts/:id`
  - `DELETE /api/admin/bank-accounts/:id`

- QR codes:
  - `GET /api/admin/qr-codes`
  - `POST /api/admin/qr-codes`
  - `PUT /api/admin/qr-codes/:id`
  - `DELETE /api/admin/qr-codes/:id`

- Settings:
  - `GET /api/admin/settings`
  - `POST /api/admin/settings` (accepts `school_info`, `fee_config`, `attendance_config`)

- Reports export (CSV data preparation):
  - `GET /api/admin/reports/export?type=students|fees|attendance`

## 6) Firebase collections (expected structure)
The frontend/backend use these collection names (canonical list in `firebase-config.js` and `backend/server.js`):
- `users` (generic user profile container)
- `students`
- `faculty`
- `parents`
- `assignments`
- `assignment_submissions`
- `attendance`
- `fees`
- `announcements`
- `messages`
- `settings` (admin configuration docs: `school_info`, `fee_config`, `attendance_config`)
- `bank_accounts`, `qr_codes` (admin-managed)

Each registered user role is enforced by storing a `role` field in the profile document.

### 6.1 Registration collections (profile document schemas)
At registration time, the backend creates/merges a profile document at the following locations (keyed by `{uid}` from Firebase Auth):

| Collection (document id) | Role | Fields stored at registration (minimum) |
|---|---|---|
| `users/{uid}` | admin | `uid`, `role`, `status` (default `pending`), `fullName`, `email`, `phone`, `address`, `createdAt`, `updatedAt` |
| `students/{uid}` | student | `uid`, `role`, `status` (default `pending`), `firstName`, `lastName`, `email`, `phone`, `dateOfBirth`, `gender`, `class`, `rollNumber`, `address`, `createdAt`, `updatedAt` |
| `faculty/{uid}` | faculty | `uid`, `role`, `status` (default `pending`), `firstName`, `lastName`, `email`, `phone`, `department`, `subject`, `experience`, `address`, `createdAt`, `updatedAt` |
| `parents/{uid}` | parent | `uid`, `role`, `status` (default `pending`), `firstName`, `lastName`, `email`, `phone`, `relationship`, `address`, `createdAt`, `updatedAt` |

Passwords are created only inside Firebase Auth and are **not** stored in Firestore profile documents.

## 7) Local backend setup (development)
1. Install dependencies:
   - `cd backend`
   - `npm install`
2. Copy `.env.example` to `.env` in the project root and provide Firebase Admin credentials:
   - Preferred: set `FIREBASE_SERVICE_ACCOUNT_JSON` env var with your service account JSON
   - Alternative: set `GOOGLE_APPLICATION_CREDENTIALS` to a service-account file path (supports Admin SDK application default credentials).
3. Start backend:
   - `node server.js`
4. Open the frontend in your browser and sign in with a real Firebase Auth user whose profile document exists in Firestore.

## 8) Notes / known limitations
- “Messages” use REST polling rather than Firestore realtime subscriptions.
- Some modules still rely on `localStorage` for session/UI state; however **core data** should come from the backend via `DatabaseHelper`.

