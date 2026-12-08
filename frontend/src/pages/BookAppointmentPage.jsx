import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import {
  ALLOWED_TIME_SLOTS,
  VISIT_TYPES,
  calculatePayableFee
} from '../utils/appointmentUtils';

function getTodayDateString() {
  return new Date().toISOString().split('T')[0];
}

export default function BookAppointmentPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [doctorsError, setDoctorsError] = useState('');

  const [doctorId, setDoctorId] = useState('');
  const [date, setDate] = useState(getTodayDateString());
  const [timeSlot, setTimeSlot] = useState(ALLOWED_TIME_SLOTS[0]);
  const [visitType, setVisitType] = useState('in-person');

  const [submitting, setSubmitting] = useState(false);
  const [bookedAppointmentNo, setBookedAppointmentNo] = useState('');
  const [submitError, setSubmitError] = useState('');

  useEffect(() => {
    let ignore = false;

    async function fetchDoctors() {
      setLoadingDoctors(true);
      setDoctorsError('');

      try {
        const data = await apiRequest('/doctors');
        const list = Array.isArray(data) ? data : data.doctors || data.data || [];
        if (!ignore) {
          setDoctors(list);
          const firstAvailable = list.find((doc) => doc.isAvailable);
          if (firstAvailable) {
            setDoctorId(firstAvailable._id);
          }
        }
      } catch (err) {
        if (!ignore) {
          setDoctorsError(err.message || 'Unable to load doctors. Please check backend connection.');
        }
      } finally {
        if (!ignore) {
          setLoadingDoctors(false);
        }
      }
    }

    fetchDoctors();
    return () => {
      ignore = true;
    };
  }, []);

  // Derive payable fee directly during render (no separate fee state)
  const selectedDoctor = doctors.find((doc) => doc._id === doctorId) || null;
  const payableFee = selectedDoctor
    ? calculatePayableFee(Number(selectedDoctor.consultationFee), visitType)
    : null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    setBookedAppointmentNo('');

    if (!doctorId) {
      setSubmitError('Please select an available doctor.');
      return;
    }

    if (!date) {
      setSubmitError('Please choose an appointment date.');
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiRequest('/appointments', {
        method: 'POST',
        token,
        body: { doctorId, date, timeSlot, visitType }
      });

      const created = data.appointment || data.data || data;
      const appointmentNo = created?.appointmentNo || data.appointmentNo;
      setBookedAppointmentNo(appointmentNo || 'Confirmed');
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setSubmitError(err.message || 'Unable to book appointment. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Book an Appointment</h1>
          <p className="subtitle">
            Choose an available doctor, select your slot, and pick in-person or video consultation.
          </p>
        </div>
      </div>

      <div className="booking-layout">
        <div className="card">
          <h2>Available Doctors</h2>

          {loadingDoctors && <div className="loading-state">Loading doctors…</div>}

          {doctorsError && (
            <div className="alert alert-error" role="alert">
              {doctorsError}
            </div>
          )}

          {!loadingDoctors && !doctorsError && doctors.length === 0 && (
            <p className="empty-state">No doctors found.</p>
          )}

          <div className="doctor-grid">
            {doctors.map((doctor) => {
              const isSelected = doctor._id === doctorId;
              return (
                <button
                  key={doctor._id}
                  type="button"
                  disabled={!doctor.isAvailable}
                  onClick={() => setDoctorId(doctor._id)}
                  className={`doctor-card ${isSelected ? 'selected' : ''} ${
                    !doctor.isAvailable ? 'unavailable' : ''
                  }`}
                >
                  <div className="doctor-card-top">
                    <h3>{doctor.name}</h3>
                    <span
                      className={`availability-pill ${
                        doctor.isAvailable ? 'available' : 'unavailable'
                      }`}
                    >
                      {doctor.isAvailable ? 'Available' : 'Unavailable'}
                    </span>
                  </div>
                  <p className="doctor-spec">{doctor.specialization}</p>
                  <p className="doctor-fee">
                    Consultation Fee: <strong>₹{doctor.consultationFee}</strong>
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="card">
          <h2>Appointment Details</h2>

          {submitError && (
            <div className="alert alert-error" role="alert">
              {submitError}
            </div>
          )}

          {bookedAppointmentNo && (
            <div className="alert alert-success" role="status">
              <div>
                Appointment booked successfully! Appointment No:{' '}
                <strong>{bookedAppointmentNo}</strong>
              </div>
              <div className="inline-links">
                <Link to="/my-appointments" className="btn btn-primary btn-sm">
                  View My Appointments
                </Link>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="form-stack">
            <div className="form-group">
              <label htmlFor="doctor">Doctor</label>
              <select
                id="doctor"
                value={doctorId}
                onChange={(e) => setDoctorId(e.target.value)}
                required
              >
                <option value="">-- Select a Doctor --</option>
                {doctors.map((doc) => (
                  <option key={doc._id} value={doc._id} disabled={!doc.isAvailable}>
                    {doc.name} – {doc.specialization} (₹{doc.consultationFee})
                    {!doc.isAvailable ? ' [Unavailable]' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="date">Date</label>
              <input
                id="date"
                type="date"
                min={getTodayDateString()}
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="timeSlot">Time Slot</label>
              <select
                id="timeSlot"
                value={timeSlot}
                onChange={(e) => setTimeSlot(e.target.value)}
                required
              >
                {ALLOWED_TIME_SLOTS.map((slot) => (
                  <option key={slot} value={slot}>
                    {slot}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Visit Type</label>
              <div className="radio-group">
                {VISIT_TYPES.map((type) => (
                  <label key={type} className="radio-card">
                    <input
                      type="radio"
                      name="visitType"
                      value={type}
                      checked={visitType === type}
                      onChange={(e) => setVisitType(e.target.value)}
                    />
                    <span className="capitalize">
                      {type === 'video' ? 'Video (20% discount)' : 'In-person (Standard)'}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div className="fee-summary" aria-live="polite">
              <span>Payable Consultation Fee</span>
              <strong>{payableFee !== null ? `₹${payableFee}` : 'Select a doctor'}</strong>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-block"
              disabled={!doctorId || submitting}
            >
              {submitting ? 'Booking appointment…' : 'Confirm Booking'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
