const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = require('../server');
const connectDB = require('../config/db');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');

let server;
let baseUrl;
const createdUserIds = [];
const createdDoctorIds = [];
const createdAppointmentIds = [];

function getFutureDateString(daysAhead = 2) {
  const dt = new Date(Date.now() + daysAhead * 86400000);
  return dt.toISOString().slice(0, 10);
}

async function reqJson(route, { method = 'GET', token, body } = {}) {
  const headers = {};
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`${baseUrl}${route}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined
  });

  const data = await res.json();
  return { status: res.status, data };
}

test.before(async () => {
  await connectDB();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  if (createdAppointmentIds.length) {
    await Appointment.deleteMany({ _id: { $in: createdAppointmentIds } });
  }
  if (createdDoctorIds.length) {
    await Doctor.deleteMany({ _id: { $in: createdDoctorIds } });
  }
  if (createdUserIds.length) {
    await User.deleteMany({ _id: { $in: createdUserIds } });
  }
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
});

test('Task 3 end-to-end REST API, JWT auth, RBAC, validation, ownership, and 404 checks', async () => {
  const uniqueTag = Date.now();
  const patient1Email = `t3pat1_${uniqueTag}@example.com`;
  const patient2Email = `t3pat2_${uniqueTag}@example.com`;
  const doctorEmail = `t3doc_${uniqueTag}@example.com`;

  // 1. Register ignores client-provided role and hashes password
  const regRes = await reqJson('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Test Patient One',
      email: patient1Email,
      phone: '9876543210',
      password: 'Password123',
      role: 'doctor'
    }
  });
  assert.equal(regRes.status, 201);
  assert.equal(regRes.data.success, true);
  assert.equal(regRes.data.user.role, 'patient');
  assert.equal(regRes.data.user.password, undefined);
  assert.ok(regRes.data.token);
  createdUserIds.push(regRes.data.user.id);

  const decoded = jwt.verify(regRes.data.token, process.env.JWT_SECRET);
  assert.equal(decoded.id, regRes.data.user.id);
  assert.equal(decoded.role, 'patient');
  assert.equal(decoded.exp - decoded.iat, 3600);

  // Duplicate email -> 409
  const dupReg = await reqJson('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Duplicate',
      email: patient1Email,
      phone: '9876543210',
      password: 'Password123'
    }
  });
  assert.equal(dupReg.status, 409);

  // Register second patient
  const reg2Res = await reqJson('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Test Patient Two',
      email: patient2Email,
      phone: '9876543211',
      password: 'Password123'
    }
  });
  assert.equal(reg2Res.status, 201);
  createdUserIds.push(reg2Res.data.user.id);
  const patient2Token = reg2Res.data.token;

  // Create doctor user directly to test doctor role & login
  const hashedDocPassword = await bcrypt.hash('DocPass123', 10);
  const docUser = await User.create({
    name: 'Dr. Test',
    email: doctorEmail,
    phone: '9123456789',
    password: hashedDocPassword,
    role: 'doctor'
  });
  createdUserIds.push(docUser._id);

  // Login checks (bad password -> 401, valid -> 200)
  const badLogin = await reqJson('/api/v1/auth/login', {
    method: 'POST',
    body: { email: patient1Email, password: 'WrongPassword' }
  });
  assert.equal(badLogin.status, 401);

  const docLogin = await reqJson('/api/v1/auth/login', {
    method: 'POST',
    body: { email: doctorEmail, password: 'DocPass123' }
  });
  assert.equal(docLogin.status, 200);
  assert.equal(docLogin.data.user.role, 'doctor');
  assert.equal(docLogin.data.user.password, undefined);

  const patient1Token = regRes.data.token;
  const doctorToken = docLogin.data.token;

  // Expired / invalid token -> 401
  const expiredToken = jwt.sign(
    { id: regRes.data.user.id, role: 'patient' },
    process.env.JWT_SECRET,
    { expiresIn: -10 }
  );
  const unauthRes = await reqJson('/api/v1/appointments/my');
  assert.equal(unauthRes.status, 401);
  const expRes = await reqJson('/api/v1/appointments/my', { token: expiredToken });
  assert.equal(expRes.status, 401);

  // Seed a test doctor for route testing
  const docRecord = await Doctor.create({
    name: `Dr. Task3 ${uniqueTag}`,
    specialization: 'General Medicine',
    consultationFee: 500,
    isAvailable: true
  });
  createdDoctorIds.push(docRecord._id);

  // Public GET /api/v1/doctors
  const listDocs = await reqJson('/api/v1/doctors');
  assert.equal(listDocs.status, 200);
  assert.ok(listDocs.data.doctors.some((d) => d._id === docRecord._id.toString()));

  // RBAC: patient cannot PATCH /doctors/:id -> 403
  const forbiddenDocPatch = await reqJson(`/api/v1/doctors/${docRecord._id}`, {
    method: 'PATCH',
    token: patient1Token,
    body: { isAvailable: false }
  });
  assert.equal(forbiddenDocPatch.status, 403);

  // Doctor can PATCH /doctors/:id -> 200
  const docPatchOff = await reqJson(`/api/v1/doctors/${docRecord._id}`, {
    method: 'PATCH',
    token: doctorToken,
    body: { isAvailable: false }
  });
  assert.equal(docPatchOff.status, 200);
  assert.equal(docPatchOff.data.doctor.isAvailable, false);

  const docPatchOn = await reqJson(`/api/v1/doctors/${docRecord._id}`, {
    method: 'PATCH',
    token: doctorToken,
    body: { isAvailable: true }
  });
  assert.equal(docPatchOn.status, 200);

  // validateAppointment: invalid doctorId, past date, invalid slot, invalid visitType -> 400
  const futureDate = getFutureDateString(3);
  const badId = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: patient1Token,
    body: { doctorId: 'bad-id', date: futureDate, timeSlot: '09:00', visitType: 'video' }
  });
  assert.equal(badId.status, 400);

  const pastDate = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: patient1Token,
    body: {
      doctorId: docRecord._id.toString(),
      date: '2020-01-01',
      timeSlot: '09:00',
      visitType: 'video'
    }
  });
  assert.equal(pastDate.status, 400);

  const badSlot = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: patient1Token,
    body: {
      doctorId: docRecord._id.toString(),
      date: futureDate,
      timeSlot: '15:00',
      visitType: 'video'
    }
  });
  assert.equal(badSlot.status, 400);

  const badVisit = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: patient1Token,
    body: {
      doctorId: docRecord._id.toString(),
      date: futureDate,
      timeSlot: '09:00',
      visitType: 'phone'
    }
  });
  assert.equal(badVisit.status, 400);

  // RBAC: doctor cannot book -> 403
  const docBook = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: doctorToken,
    body: {
      doctorId: docRecord._id.toString(),
      date: futureDate,
      timeSlot: '09:00',
      visitType: 'video'
    }
  });
  assert.equal(docBook.status, 403);

  // Patient books -> 201 (server calculates 80% fee = 400, ignoring client fee 1)
  const bookRes = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: patient1Token,
    body: {
      doctorId: docRecord._id.toString(),
      date: futureDate,
      timeSlot: '09:00',
      visitType: 'video',
      fee: 1
    }
  });
  assert.equal(bookRes.status, 201);
  assert.equal(bookRes.data.appointment.fee, 400);
  const apptId = bookRes.data.appointment._id;
  createdAppointmentIds.push(apptId);

  // GET /appointments/my -> 200
  const myRes = await reqJson('/api/v1/appointments/my', { token: patient1Token });
  assert.equal(myRes.status, 200);
  assert.equal(myRes.data.appointments.length, 1);

  // Ownership: patient2 cannot cancel patient1's appointment -> 403
  const otherCancel = await reqJson(`/api/v1/appointments/${apptId}/cancel`, {
    method: 'PATCH',
    token: patient2Token
  });
  assert.equal(otherCancel.status, 403);

  // Status progression by doctor: booked -> checked-in -> 200; skip -> 400
  const skipStatus = await reqJson(`/api/v1/appointments/${apptId}/status`, {
    method: 'PATCH',
    token: doctorToken,
    body: { status: 'completed' }
  });
  assert.equal(skipStatus.status, 400);

  const checkInRes = await reqJson(`/api/v1/appointments/${apptId}/status`, {
    method: 'PATCH',
    token: doctorToken,
    body: { status: 'checked-in' }
  });
  assert.equal(checkInRes.status, 200);
  assert.equal(checkInRes.data.appointment.status, 'checked-in');

  // Cannot cancel checked-in appointment -> 400
  const cancelCheckedIn = await reqJson(`/api/v1/appointments/${apptId}/cancel`, {
    method: 'PATCH',
    token: patient1Token
  });
  assert.equal(cancelCheckedIn.status, 400);

  // Book another slot and cancel as owner -> 200
  const book2Res = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: patient1Token,
    body: {
      doctorId: docRecord._id.toString(),
      date: futureDate,
      timeSlot: '10:00',
      visitType: 'in-person'
    }
  });
  assert.equal(book2Res.status, 201);
  const appt2Id = book2Res.data.appointment._id;
  createdAppointmentIds.push(appt2Id);

  const ownerCancel = await reqJson(`/api/v1/appointments/${appt2Id}/cancel`, {
    method: 'PATCH',
    token: patient1Token
  });
  assert.equal(ownerCancel.status, 200);
  assert.equal(ownerCancel.data.appointment.status, 'cancelled');

  // 404 handler
  const notFound = await reqJson('/api/v1/does-not-exist');
  assert.equal(notFound.status, 404);
  assert.equal(notFound.data.success, false);
});
