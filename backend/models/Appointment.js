const mongoose = require('mongoose');

const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30'
];

const ALLOWED_VISIT_TYPES = ['in-person', 'video'];
const ALLOWED_STATUSES = [
  'booked',
  'checked-in',
  'in-consultation',
  'completed',
  'cancelled'
];

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: true,
      unique: true
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: true
    },
    date: {
      type: Date,
      required: true
    },
    timeSlot: {
      type: String,
      enum: ALLOWED_TIME_SLOTS,
      required: true
    },
    visitType: {
      type: String,
      enum: ALLOWED_VISIT_TYPES,
      default: 'in-person'
    },
    fee: {
      type: Number,
      min: [0, 'Fee cannot be negative'],
      required: true
    },
    status: {
      type: String,
      enum: ALLOWED_STATUSES,
      default: 'booked'
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model('Appointment', appointmentSchema);
module.exports.ALLOWED_TIME_SLOTS = ALLOWED_TIME_SLOTS;
module.exports.ALLOWED_VISIT_TYPES = ALLOWED_VISIT_TYPES;
module.exports.ALLOWED_STATUSES = ALLOWED_STATUSES;
