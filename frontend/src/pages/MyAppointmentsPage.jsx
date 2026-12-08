import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AppointmentCard from '../components/AppointmentCard';
import { useAuth } from '../context/AuthContext';
import { apiRequest } from '../services/api';
import { APPOINTMENT_STATUSES, VISIT_TYPES } from '../utils/appointmentUtils';

export default function MyAppointmentsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [appointments, setAppointments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelError, setCancelError] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [visitTypeFilter, setVisitTypeFilter] = useState('All');

  useEffect(() => {
    let ignore = false;

    async function loadAppointments() {
      setLoading(true);
      setError('');

      try {
        const data = await apiRequest('/appointments/my', { token });
        const list = Array.isArray(data) ? data : data.appointments || data.data || [];
        if (!ignore) {
          setAppointments(list);
        }
      } catch (err) {
        if (ignore) return;
        if (err.status === 401) {
          logout();
          navigate('/', { replace: true });
          return;
        }
        setError('Unable to load your appointments. Please try again.');
      } finally {
        if (!ignore) {
          setLoading(false);
        }
      }
    }

    if (token) {
      loadAppointments();
    } else {
      setLoading(false);
    }

    return () => {
      ignore = true;
    };
  }, [token, logout, navigate]);

  const filteredAppointments = appointments.filter((appt) => {
    const matchesStatus = statusFilter === 'All' || appt.status === statusFilter;
    const matchesVisitType = visitTypeFilter === 'All' || appt.visitType === visitTypeFilter;
    return matchesStatus && matchesVisitType;
  });

  const handleCancel = async (appointmentNo) => {
    setCancelError('');
    const target = appointments.find((item) => item.appointmentNo === appointmentNo);
    const targetId = target?._id || appointmentNo;

    try {
      const data = await apiRequest(`/appointments/${targetId}/cancel`, {
        method: 'PATCH',
        token
      });

      const updated = data.appointment || data.data || data;
      setAppointments((prev) =>
        prev.map((item) =>
          item.appointmentNo === appointmentNo || (target?._id && item._id === target._id)
            ? { ...item, ...updated, status: updated?.status || 'cancelled' }
            : item
        )
      );
    } catch (err) {
      if (err.status === 401) {
        logout();
        navigate('/', { replace: true });
        return;
      }
      setCancelError(err.message || 'Unable to cancel appointment. Please try again.');
    }
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>My Appointments</h1>
          <p className="subtitle">
            View your scheduled clinic and video consultations and filter by status or visit type.
          </p>
        </div>
      </div>

      <div className="filter-bar card">
        <div className="form-group">
          <label htmlFor="statusFilter">Filter by Status</label>
          <select
            id="statusFilter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="All">All</option>
            {APPOINTMENT_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>

        <div className="form-group">
          <label htmlFor="visitTypeFilter">Filter by Visit Type</label>
          <select
            id="visitTypeFilter"
            value={visitTypeFilter}
            onChange={(e) => setVisitTypeFilter(e.target.value)}
          >
            <option value="All">All</option>
            {VISIT_TYPES.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </select>
        </div>
      </div>

      {loading && <div className="loading-state">Loading your appointments…</div>}

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {cancelError && (
        <div className="alert alert-error" role="alert">
          {cancelError}
        </div>
      )}

      {!loading && !error && filteredAppointments.length === 0 && (
        <div className="card empty-state">
          No appointments match the selected filters.
        </div>
      )}

      <div className="appointments-grid">
        {filteredAppointments.map((appt) => (
          <AppointmentCard
            key={appt._id || appt.appointmentNo}
            appointmentNo={appt.appointmentNo}
            doctorName={appt.doctorId?.name || appt.doctorName || 'Doctor'}
            date={appt.date}
            timeSlot={appt.timeSlot}
            visitType={appt.visitType}
            status={appt.status}
            fee={appt.fee}
            onCancel={handleCancel}
          />
        ))}
      </div>
    </section>
  );
}
