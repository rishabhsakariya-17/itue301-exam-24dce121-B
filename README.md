# MediSlot – Clinic Appointment Booking System (`itue301-exam-24dce121-B`)

Full-stack clinic appointment booking system built for the ITUE301 Advanced Web Development Frameworks (Set B) practical examination.

## Lazy-Loading Bundle-Size Comparison

Measured using `npm run build` (`vite build`) before and after applying `React.lazy()` and `<Suspense>` to `DoctorPanel` in `frontend/src/App.jsx`:

| Build Mode | Main JS Bundle | Separate `DoctorPanel` Chunk |
| :--- | :--- | :--- |
| Before lazy loading (static import) | `dist/assets/index-CCRmvoOZ.js` (`183.58 kB`, gzip `58.96 kB`) | None (bundled in main JS) |
| After lazy loading (`React.lazy` + `Suspense`) | `dist/assets/index-B_twMgRf.js` (`183.16 kB`, gzip `59.21 kB`) | `dist/assets/DoctorPanel-kH9usNnz.js` (`1.85 kB`, gzip `0.73 kB`) |

## Richardson Maturity Model (RMM)

**Level Achieved: Level 2 (HTTP Verbs and Status Codes over Resource URIs)**

This API achieves Level 2 because every entity is exposed under distinct resource URIs (`/api/v1/doctors`, `/api/v1/appointments`, `/api/v1/appointments/:id/cancel`, `/api/v1/appointments/:id/status`) manipulated with appropriate HTTP verbs (`GET`, `POST`, `PATCH`).  
Responses use standard HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`, `409`, `500`) with structured JSON payloads rather than hypermedia HATEOAS links (Level 3).

*(Full setup, caching benchmarks, and scaling analysis will be completed in the upcoming tasks.)*
