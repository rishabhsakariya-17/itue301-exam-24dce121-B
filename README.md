# MediSlot – Clinic Appointment Booking System

**Course:** ITUE301 – Advanced Web Development Frameworks (CHARUSAT)  
**Examination:** Open-Book Practical Examination – Set B  
**Student:** Rishabh Sakariya (`24dce121`, Batch `B`)  
**Repository:** https://github.com/rishabhsakariya-17/itue301-exam-24dce121-B

MediSlot is a full-stack clinic appointment booking web application where patients can register, sign in, browse available doctors, book in-person or discounted video consultations, filter their appointments, and cancel booked slots, while doctors can manage doctor availability and advance consultation statuses.

---

## Technology Stack

- **Frontend:** React 18, Vite 6, React Router DOM 6, CSS3 (`React.lazy` + `Suspense`, Context API)
- **Backend:** Node.js, Express.js, Mongoose, MongoDB
- **Authentication & Security:** `bcrypt` password hashing, `jsonwebtoken` (1-hour JWT), role-based access control (`authGuard`, `authorize`)
- **Performance & Events:** `node-cache` (60-second TTL + cache invalidation), Node.js `EventEmitter` (non-blocking 2-second SMS reminder listener)

---

## Folder Structure

```text
MediSlot/
  frontend/
    src/
      components/
        AppointmentCard.jsx
        NavBar.jsx
        ProtectedRoute.jsx
      context/
        AuthContext.jsx
      pages/
        BookAppointmentPage.jsx
        DoctorPanel.jsx
        LoginPage.jsx
        MyAppointmentsPage.jsx
      services/
        api.js
      utils/
        appointmentUtils.js
      App.jsx
      index.css
      main.jsx
    tests/
      appointmentUtils.test.mjs
    .env.example
    index.html
    package.json
    vite.config.js
  backend/
    config/
      cache.js
      db.js
      seed.js
    controllers/
      appointmentController.js
      authController.js
      doctorController.js
    events/
      appointmentEvents.js
    listeners/
      reminderListener.js
    middleware/
      authGuard.js
      authorize.js
      errorHandler.js
      requestLogger.js
      validateAppointment.js
    models/
      Appointment.js
      Doctor.js
      User.js
    routes/
      appointmentRoutes.js
      authRoutes.js
      doctorRoutes.js
    tests/
      task3.test.js
      task4.test.js
      task5.test.js
    .env.example
    package.json
    server.js
  .gitignore
  README.md
  24dce121_SetB_Report.pdf
```

---

## Prerequisites

- **Node.js** (v18+ recommended; verified on `v26.4.0`)
- **npm** (verified on `11.5.2`)
- **MongoDB Server** running locally on `127.0.0.1:27017` (database name: `medislot`)

---

## MongoDB Setup & Environment Configuration

1. Ensure the local MongoDB service is running on `mongodb://127.0.0.1:27017/medislot`.
2. On startup, `backend/server.js` runs `seedDatabase()` (`backend/config/seed.js`) idempotently, seeding **4 doctors** (including 1 unavailable doctor: `Dr. Kavita Nair`, `isAvailable: false`) and a default doctor account (`doctor@medislot.com` / `Doctor@123`).
3. Create `.env` files from the provided `.env.example` templates (**never commit `.env`**):

**`backend/.env`:**
```env
MONGO_URI=mongodb://127.0.0.1:27017/medislot
JWT_SECRET=your_secure_local_secret
PORT=5000
```

**`frontend/.env`:**
```env
VITE_API_URL=http://localhost:5000/api/v1
```

---

## Installation & Run Commands

### Backend Setup & Start
```bash
cd backend
npm install
npm start
# or: node server.js
```
Backend runs at `http://localhost:5000`.

### Frontend Setup & Start
```bash
cd frontend
npm install
npm run dev
```
Frontend runs at `http://localhost:5173`.

To create a production build:
```bash
cd frontend
npm run build
```

---

## REST API Endpoints (`/api/v1`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/register` | Public | Register a new user (always assigns `patient` role, hashes password with `bcrypt`, returns 1h JWT) |
| `POST` | `/api/v1/auth/login` | Public | Authenticate user with email & password, verify `bcrypt` hash, return 1h JWT `{ id, role }` |
| `GET` | `/api/v1/doctors` | Public | List all doctors (cached for 60s via `node-cache`; sets `X-Cache: MISS` or `HIT`) |
| `PATCH` | `/api/v1/doctors/:id` | Doctor (`doctor`) | Toggle doctor `isAvailable` and invalidate `doctors:all` cache |
| `POST` | `/api/v1/appointments` | Patient (`patient`) | Validate input, prevent double booking, compute fee server-side, save, emit `appointment-booked` |
| `GET` | `/api/v1/appointments/my` | Patient (`patient`) | Fetch logged-in patient's appointments sorted newest date first with doctor populated |
| `PATCH` | `/api/v1/appointments/:id/cancel` | Patient Owner | Verify ownership (`403` if another patient), cancel `booked` slot (`400` otherwise), allow slot reuse |
| `PATCH` | `/api/v1/appointments/:id/status` | Doctor (`doctor`) | Enforce forward-only transition: `booked` → `checked-in` → `in-consultation` → `completed` |

---

## Authentication Flow

- Registration (`POST /api/v1/auth/register`) hashes passwords using `bcrypt` (10 salt rounds), ignores any client-supplied role, and forces `role: 'patient'`.
- Login (`POST /api/v1/auth/login`) retrieves the hidden password hash via `.select('+password')`, compares with `bcrypt.compare`, and signs a 1-hour JWT containing `{ id, role }`.
- Protected routes run `authGuard` (validates `Authorization: Bearer <token>` and attaches `req.user = { id, role }`, returning `401` on missing/invalid/expired tokens) followed by `authorize(...roles)` (returns `403` for unauthorized roles).

---

## Richardson Maturity Model (RMM)

**Level Achieved: Level 2 (HTTP Verbs and Status Codes over Resource URIs)**

This API achieves Level 2 because every entity is exposed under distinct resource URIs (`/api/v1/doctors`, `/api/v1/appointments`, `/api/v1/appointments/:id/cancel`, `/api/v1/appointments/:id/status`) manipulated with appropriate HTTP verbs (`GET`, `POST`, `PATCH`).  
Responses use standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`) with structured JSON payloads rather than hypermedia HATEOAS links (Level 3).

---

## Lazy-Loading Bundle-Size Comparison

Measured using `npm run build` (`vite build`) before and after applying `React.lazy()` and `<Suspense>` to `DoctorPanel` in `frontend/src/App.jsx`:

| Build Mode | Main JS Bundle | Separate `DoctorPanel` Chunk |
| :--- | :--- | :--- |
| Before lazy loading (static import) | `dist/assets/index-CCRmvoOZ.js` (`183.58 kB`, gzip `58.96 kB`) | None (bundled in main JS) |
| After lazy loading (`React.lazy` + `Suspense`) | `dist/assets/index-B5YZ7_th.js` (`183.18 kB`, gzip `59.22 kB`) | `dist/assets/DoctorPanel-6FvZxytU.js` (`4.12 kB`, gzip `1.51 kB`) |

---

## Cache MISS / HIT Performance (`node-cache`, 60s TTL)

Measured directly against `GET http://127.0.0.1:5000/api/v1/doctors` (with `PATCH /api/v1/doctors/:id` cache invalidation between MISS trials):

| Trial | `X-Cache: MISS` (ms) | `X-Cache: HIT` (ms) |
| :---: | :---: | :---: |
| Run 1 | `6.12` | `2.46` |
| Run 2 | `14.74` | `1.65` |
| Run 3 | `15.31` | `1.18` |
| **Average** | **`12.06 ms`** | **`1.76 ms`** |

*(Cache HIT responses were ~6.85× faster than MongoDB-backed MISS responses on average.)*

---

## EventEmitter & Asynchronous SMS Reminder

- `backend/events/appointmentEvents.js` defines `AppointmentEventEmitter extends EventEmitter` and exports a single shared instance.
- `backend/listeners/reminderListener.js` registers a listener for `appointment-booked` once at server startup (`server.js`).
- When `POST /api/v1/appointments` saves a booking, it emits `{ appointmentNo, doctorName, date, timeSlot }` and immediately returns HTTP `201` without awaiting the 2-second simulated SMS delay.
- Errors inside the listener are caught and logged so background reminder failures never crash the Express server.

---

## Concurrency Protection Strategy

- Before inserting an appointment, the controller checks `Appointment.findOne({ doctorId, date, timeSlot, status: { $ne: 'cancelled' } })`.
- Because a `findOne` check alone has a time-of-check-to-time-of-use race window under simultaneous requests, `Appointment.js` also defines a **partial unique index** (`unique_active_slot_per_doctor`) on `{ doctorId: 1, date: 1, timeSlot: 1 }` filtered to active statuses (`booked`, `checked-in`, `in-consultation`, `completed`). MongoDB atomically rejects a competing simultaneous insert with duplicate key `11000` (mapped to `409 Conflict`), while cancelled slots remain outside the filter and can be rebooked.

---

## Scaling Analysis (3 Backend Instances Behind a Load Balancer)

When running three backend instances behind a load balancer, in-memory `node-cache` becomes inconsistent across nodes because each instance maintains isolated RAM—invalidating `doctors:all` on Instance A leaves stale data cached on Instances B and C—so a shared distributed cache like **Redis** is required. Similarly, an in-process Node.js `EventEmitter` only notifies listeners within the emitting instance's memory and cannot coordinate background workers or retry across servers, making a durable message broker such as **RabbitMQ** necessary. Finally, preventing simultaneous double bookings requires database-level atomic reservation (such as MongoDB's partial unique index) rather than application memory locks, keeping every backend instance completely **stateless** and horizontally scalable.

---

## Running Tests

### Frontend Utility Tests
```bash
cd frontend
node --test tests/appointmentUtils.test.mjs
```

### Backend Integration Tests (Requires MongoDB on `127.0.0.1:27017`)
```bash
cd backend
node --test tests/task3.test.js tests/task4.test.js tests/task5.test.js
```
