# MediSlot – Clinic Appointment Booking System (`itue301-exam-24dce121-B`)

Full-stack clinic appointment booking system built for the ITUE301 Advanced Web Development Frameworks (Set B) practical examination.

## Lazy-Loading Bundle-Size Comparison

Measured using `npm run build` (`vite build`) before and after applying `React.lazy()` and `<Suspense>` to `DoctorPanel` in `frontend/src/App.jsx`:

| Build Mode | Main JS Bundle | Separate `DoctorPanel` Chunk |
| :--- | :--- | :--- |
| Before lazy loading (static import) | `dist/assets/index-CCRmvoOZ.js` (`183.58 kB`, gzip `58.96 kB`) | None (bundled in main JS) |
| After lazy loading (`React.lazy` + `Suspense`) | `dist/assets/index-B_twMgRf.js` (`183.16 kB`, gzip `59.21 kB`) | `dist/assets/DoctorPanel-kH9usNnz.js` (`1.85 kB`, gzip `0.73 kB`) |

*(Full setup, API documentation, caching benchmarks, and scaling analysis will be completed in the upcoming tasks.)*
