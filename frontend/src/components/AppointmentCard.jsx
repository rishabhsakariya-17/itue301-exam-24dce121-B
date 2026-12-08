import { STATUS_COLOR_MAP, formatDateDDMMYYYY } from '../utils/appointmentUtils';

export default function AppointmentCard({
  appointmentNo,
  doctorName,
  date,
  timeSlot,
  visitType,
  status,
  fee,
  onCancel
}) {
  const statusInfo = STATUS_COLOR_MAP[status] || {
    label: status || 'unknown',
    className: 'badge-cancelled'
  };

  const formattedDate = formatDateDDMMYYYY(date);
  const isVideo = visitType === 'video';
  const canCancel = status === 'booked';

  return (
    <article className="appointment-card" data-testid={`appointment-card-${appointmentNo}`}>
      <div className="appointment-card-header">
        <div>
          <span className="appointment-no">{appointmentNo}</span>
          <h3 className="appointment-doctor">{doctorName}</h3>
        </div>

        <div className="appointment-badges">
          {isVideo && <span className="tag-video">VIDEO</span>}
          <span className={`status-badge ${statusInfo.className}`}>
            {statusInfo.label}
          </span>
        </div>
      </div>

      <dl className="appointment-details">
        <div>
          <dt>Date</dt>
          <dd>{formattedDate}</dd>
        </div>
        <div>
          <dt>Time Slot</dt>
          <dd>{timeSlot}</dd>
        </div>
        <div>
          <dt>Visit Type</dt>
          <dd className="capitalize">{visitType}</dd>
        </div>
        <div>
          <dt>Fee</dt>
          <dd className="fee-value">₹{fee}</dd>
        </div>
      </dl>

      {canCancel && (
        <div className="appointment-card-actions">
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => onCancel?.(appointmentNo)}
          >
            Cancel
          </button>
        </div>
      )}
    </article>
  );
}
