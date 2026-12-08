export const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30'
];

export const APPOINTMENT_STATUSES = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled'
];

export const VISIT_TYPES = ['in-person', 'video'];

export const STATUS_COLOR_MAP = {
  booked: { label: 'booked', className: 'badge-booked', color: 'blue' },
  'checked-in': { label: 'checked-in', className: 'badge-checked-in', color: 'teal' },
  'in-consultation': { label: 'in-consultation', className: 'badge-in-consultation', color: 'orange' },
  completed: { label: 'completed', className: 'badge-completed', color: 'green' },
  cancelled: { label: 'cancelled', className: 'badge-cancelled', color: 'grey' }
};

/**
 * Formats an ISO date string or Date object as DD/MM/YYYY using UTC date parts
 * so midnight-UTC clinic dates never shift across local timezones.
 */
export function formatDateDDMMYYYY(dateInput) {
  if (!dateInput) return '';
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return String(dateInput);

  const day = String(parsed.getUTCDate()).padStart(2, '0');
  const month = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const year = parsed.getUTCFullYear();
  return `${day}/${month}/${year}`;
}

/**
 * Computes payable fee from consultationFee and visitType.
 * In-person: 100%, Video: 80% rounded to nearest rupee.
 */
export function calculatePayableFee(consultationFee, visitType) {
  if (typeof consultationFee !== 'number' || Number.isNaN(consultationFee)) {
    return 0;
  }
  if (visitType === 'video') {
    return Math.round(consultationFee * 0.8);
  }
  return consultationFee;
}

export function getApiBaseUrl() {
  return import.meta.env?.VITE_API_URL || 'http://localhost:5000/api/v1';
}
