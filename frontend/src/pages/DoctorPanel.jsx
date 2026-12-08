import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';

const STATUS_PROGRESSION = ['checked-in', 'in-consultation', 'completed'];

export default function DoctorPanel() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();

  const [doctors, setDoctors] = useState([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  const [appointmentIdInput, setAppointmentIdInput] = useState('');
  const [targetStatus, setTargetStatus] = useState(STATUS_PROGRESSION[0]);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  useEffect(() => {
    let ignore = false;

    async function loadDoctors() {
      setLoadingDoctors(true);
      setError('');
      try {
        const data = await apiRequest('/doctors');
        if (!ignore) {
          setDoctors(data.doctors || []);
        }
      } catch (err) {
        if (!ignore) {
          setError(err.message || 'Unable to load doctors.');
        }
      } finally {
        if (!ignore) {
          setLoadingDoctors(false);
        }
      }
    }

    loadDoctors();
    return () => {
      ignore = true;
    };
  }, []);

  const handleToggleAvailability = async (doctor) => {
    setError('');
    setStatusMessage('');

    try {
      const data = await apiRequest(`/doctors/${doctor._id}`, {
        method: 'PATCH',
        token,
        body: { isAvailable: !doctor.isAvailable }
      });

      const updated = data.doctor;
      setDoctors((prev) => prev.map((d) => (d._id === doctor._id ? updated : d)));
      setStatusMessage(
        `${updated.name} is now ${updated.isAvailable ? 'Available' : 'Unavailable'} (doctor cache invalidated).`
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Unable to update doctor availability.');
    }
  };

  const handleStatusUpdate = async (e) => {
    e.preventDefault();
    setError('');
    setStatusMessage('');

    if (!appointmentIdInput.trim()) {
      setError('Please enter an appointment ObjectId.');
      return;
    }

    setUpdatingStatus(true);
    try {
      const data = await apiRequest(`/appointments/${appointmentIdInput.trim()}/status`, {
        method: 'PATCH',
        token,
        body: { status: targetStatus }
      });
      const updated = data.appointment;
      setStatusMessage(
        `Appointment ${updated.appointmentNo} updated to '${updated.status}'.`
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setError(err.message || 'Unable to update appointment status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Doctor Panel</h1>
          <p className="subtitle">
            Welcome, {user?.name || 'Doctor'}. Manage doctor availability and advance consultation statuses.
          </p>
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {statusMessage && (
        <div className="alert alert-success" role="status">
          {statusMessage}
        </div>
      )}

      <div className="doctor-panel-grid">
        <div className="card">
          <h2>Doctor Availability Management</h2>
          {loadingDoctors && <div className="loading-state">Loading doctors…</div>}

          <div className="form-stack">
            {doctors.map((doc) => (
              <div key={doc._id} className="doctor-card">
                <div className="doctor-card-top">
                  <div>
                    <h3>{doc.name}</h3>
                    <p className="doctor-spec">
                      {doc.specialization} · ₹{doc.consultationFee}
                    </p>
                  </div>
                  <span
                    className={`availability-pill ${
                      doc.isAvailable ? 'available' : 'unavailable'
                    }`}
                  >
                    {doc.isAvailable ? 'Available' : 'Unavailable'}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn btn-outline-sm"
                  onClick={() => handleToggleAvailability(doc)}
                >
                  {doc.isAvailable ? 'Mark Unavailable' : 'Mark Available'}
                </button>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2>Consultation Status Progression</h2>
          <p className="subtitle">
            Strict forward-only sequence: booked → checked-in → in-consultation → completed.
          </p>

          <div className="workflow-steps">
            <span className="status-badge badge-booked">booked</span>
            <span aria-hidden="true">→</span>
            <span className="status-badge badge-checked-in">checked-in</span>
            <span aria-hidden="true">→</span>
            <span className="status-badge badge-in-consultation">in-consultation</span>
            <span aria-hidden="true">→</span>
            <span className="status-badge badge-completed">completed</span>
          </div>

          <form onSubmit={handleStatusUpdate} className="form-stack" style={{ marginTop: '16px' }}>
            <div className="form-group">
              <label htmlFor="appointmentId">Appointment ID</label>
              <input
                id="appointmentId"
                type="text"
                value={appointmentIdInput}
                onChange={(e) => setAppointmentIdInput(e.target.value)}
                placeholder="Paste MongoDB appointment _id"
                required
              />
            </div>

            <div className="form-group">
              <label htmlFor="nextStatus">Next Status</label>
              <select
                id="nextStatus"
                value={targetStatus}
                onChange={(e) => setTargetStatus(e.target.value)}
              >
                {STATUS_PROGRESSION.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <button type="submit" className="btn btn-primary" disabled={updatingStatus}>
              {updatingStatus ? 'Updating…' : 'Advance Status'}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}
