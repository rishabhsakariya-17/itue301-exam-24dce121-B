import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

export default function DoctorPanel() {
  const { user } = useAuth();
  const [isAvailable, setIsAvailable] = useState(true);
  const [statusMessage, setStatusMessage] = useState('');

  const handleToggleAvailability = () => {
    const nextState = !isAvailable;
    setIsAvailable(nextState);
    setStatusMessage(
      `Availability preview toggled to ${nextState ? 'Available' : 'Unavailable'}. API integration will connect in Tasks 3–5.`
    );
  };

  return (
    <section className="page-container">
      <div className="page-header">
        <div>
          <h1>Doctor Panel</h1>
          <p className="subtitle">
            Welcome, {user?.name || 'Doctor'}. Manage your availability and consultation queue.
          </p>
        </div>
      </div>

      {statusMessage && (
        <div className="alert alert-info" role="status">
          {statusMessage}
        </div>
      )}

      <div className="doctor-panel-grid">
        <div className="card">
          <h2>Availability Control</h2>
          <p className="subtitle">
            Current status:{' '}
            <strong className={isAvailable ? 'text-success' : 'text-muted'}>
              {isAvailable ? 'Available for bookings' : 'Unavailable'}
            </strong>
          </p>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleToggleAvailability}
          >
            {isAvailable ? 'Set Unavailable' : 'Set Available'}
          </button>
        </div>

        <div className="card">
          <h2>Consultation Status Workflow</h2>
          <p className="subtitle">
            Patient appointments progress strictly in forward order:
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
        </div>
      </div>
    </section>
  );
}
