const crypto = require('crypto');
const mongoose = require('mongoose');
const appointmentEvents = require('../events/appointmentEvents');
const Appointment = require('../models/Appointment');
const Doctor = require('../models/Doctor');

const ALLOWED_STATUS_TRANSITIONS = {
  booked: 'checked-in',
  'checked-in': 'in-consultation',
  'in-consultation': 'completed'
};

function generateAppointmentNo() {
  const randomSuffix = crypto.randomInt(1000, 9999);
  return `MS${Date.now()}${randomSuffix}`;
}

function computeServerFee(consultationFee, visitType) {
  if (visitType === 'video') {
    return Math.round(consultationFee * 0.8);
  }
  return consultationFee;
}

async function createAppointment(req, res, next) {
  try {
    const { doctorId, timeSlot, visitType } = req.body;
    const date = req.normalizedDate;

    const doctor = await Doctor.findById(doctorId);
    if (!doctor) {
      return res.status(404).json({
        success: false,
        message: 'Doctor not found.'
      });
    }

    if (!doctor.isAvailable) {
      return res.status(400).json({
        success: false,
        message: 'Selected doctor is currently unavailable.'
      });
    }

    const conflict = await Appointment.findOne({
      doctorId,
      date,
      timeSlot,
      status: { $ne: 'cancelled' }
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        message: 'This time slot is already booked for the selected doctor.'
      });
    }

    const fee = computeServerFee(doctor.consultationFee, visitType);

    let appointment;
    try {
      appointment = await Appointment.create({
        appointmentNo: generateAppointmentNo(),
        patientId: req.user.id,
        doctorId: doctor._id,
        date,
        timeSlot,
        visitType,
        fee,
        status: 'booked'
      });
    } catch (createErr) {
      if (
        createErr.code === 11000 &&
        createErr.keyPattern &&
        createErr.keyPattern.doctorId
      ) {
        return res.status(409).json({
          success: false,
          message: 'This time slot is already booked for the selected doctor.'
        });
      }
      throw createErr;
    }

    await appointment.populate('doctorId', 'name specialization');

    // Emit non-blocking background reminder event before returning 201
    appointmentEvents.emit('appointment-booked', {
      appointmentNo: appointment.appointmentNo,
      doctorName: doctor.name,
      date: date.toISOString().slice(0, 10),
      timeSlot: appointment.timeSlot
    });

    return res.status(201).json({
      success: true,
      appointment
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyAppointments(req, res, next) {
  try {
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointments
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelAppointment(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID.'
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.'
      });
    }

    if (appointment.patientId.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: you can only cancel your own appointments.'
      });
    }

    if (appointment.status !== 'booked') {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel an appointment with status '${appointment.status}'.`
      });
    }

    appointment.status = 'cancelled';
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointment
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAppointmentStatus(req, res, next) {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid appointment ID.'
      });
    }

    const { status: nextStatus } = req.body || {};
    if (!nextStatus) {
      return res.status(400).json({
        success: false,
        message: 'Target status is required.'
      });
    }

    const appointment = await Appointment.findById(id);
    if (!appointment) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found.'
      });
    }

    const expectedNext = ALLOWED_STATUS_TRANSITIONS[appointment.status];
    if (!expectedNext || expectedNext !== nextStatus) {
      return res.status(400).json({
        success: false,
        message: `Invalid status transition from '${appointment.status}' to '${nextStatus}'.`
      });
    }

    appointment.status = nextStatus;
    await appointment.save();
    await appointment.populate('doctorId', 'name specialization');

    return res.status(200).json({
      success: true,
      appointment
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus
};
