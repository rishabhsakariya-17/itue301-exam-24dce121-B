const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = require('../server');
const connectDB = require('../config/db');
const { DOCTORS_CACHE_KEY, doctorCache } = require('../config/cache');
const appointmentEvents = require('../events/appointmentEvents');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');

let server;
let baseUrl;
const createdUserIds = [];
const createdDoctorIds = [];
const createdAppointmentIds = [];

function getFutureDateString(daysAhead = 7) {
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
  return { status: res.status, headers: res.headers, data };
}

test.before(async () => {
  await connectDB();
  await Appointment.syncIndexes();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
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

test('Task 5 node-cache MISS/HIT/invalidation and non-blocking EventEmitter reminder', async () => {
  const uniqueTag = Date.now();
  doctorCache.del(DOCTORS_CACHE_KEY);

  // Create test doctor, doctor user, and patient
  const doc = await Doctor.create({
    name: `Dr. CacheTest ${uniqueTag}`,
    specialization: 'General Physician',
    consultationFee: 500,
    isAvailable: true
  });
  createdDoctorIds.push(doc._id);

  const docHash = await bcrypt.hash('DocPass123', 10);
  const docUser = await User.create({
    name: 'Dr. CacheUser',
    email: `t5doc_${uniqueTag}@example.com`,
    phone: '9876543200',
    password: docHash,
    role: 'doctor'
  });
  createdUserIds.push(docUser._id);

  const docLogin = await reqJson('/api/v1/auth/login', {
    method: 'POST',
    body: { email: `t5doc_${uniqueTag}@example.com`, password: 'DocPass123' }
  });
  const doctorToken = docLogin.data.token;

  const regPat = await reqJson('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Task5 Patient',
      email: `t5pat_${uniqueTag}@example.com`,
      phone: '9876543201',
      password: 'Password123'
    }
  });
  createdUserIds.push(regPat.data.user.id);
  const patientToken = regPat.data.token;

  // 1. First GET /doctors -> X-Cache: MISS
  const miss1 = await reqJson('/api/v1/doctors');
  assert.equal(miss1.status, 200);
  assert.equal(miss1.headers.get('x-cache'), 'MISS');

  // 2. Second GET /doctors -> X-Cache: HIT
  const hit1 = await reqJson('/api/v1/doctors');
  assert.equal(hit1.status, 200);
  assert.equal(hit1.headers.get('x-cache'), 'HIT');

  // 3. PATCH /doctors/:id invalidates cache; next GET /doctors -> MISS with fresh state
  const patchRes = await reqJson(`/api/v1/doctors/${doc._id}`, {
    method: 'PATCH',
    token: doctorToken,
    body: { isAvailable: false }
  });
  assert.equal(patchRes.status, 200);

  const afterPatchGet = await reqJson('/api/v1/doctors');
  assert.equal(afterPatchGet.headers.get('x-cache'), 'MISS');
  const updatedDoc = afterPatchGet.data.doctors.find((d) => d._id === doc._id.toString());
  assert.equal(updatedDoc.isAvailable, false);

  // Restore availability so patient can book
  await reqJson(`/api/v1/doctors/${doc._id}`, {
    method: 'PATCH',
    token: doctorToken,
    body: { isAvailable: true }
  });

  // 4. EventEmitter listener is registered once and triggers asynchronously without blocking 201
  assert.equal(appointmentEvents.listenerCount('appointment-booked'), 1);

  const logs = [];
  const originalLog = console.log;
  console.log = (...args) => {
    const line = args.join(' ');
    logs.push(line);
    originalLog(...args);
  };

  try {
    const startMs = Date.now();
    const bookRes = await reqJson('/api/v1/appointments', {
      method: 'POST',
      token: patientToken,
      body: {
        doctorId: doc._id.toString(),
        date: getFutureDateString(9),
        timeSlot: '09:30',
        visitType: 'in-person'
      }
    });
    const responseElapsedMs = Date.now() - startMs;

    assert.equal(bookRes.status, 201);
    createdAppointmentIds.push(bookRes.data.appointment._id);

    // Must respond well under the 2000ms SMS delay
    assert.ok(responseElapsedMs < 1000, `Expected fast 201, took ${responseElapsedMs}ms`);

    // Wait for the 2s background reminder to finish logging
    await new Promise((resolve) => setTimeout(resolve, 2200));

    const startIdx = logs.findIndex((l) => l.includes('[REMINDER] start'));
    const postIdx = logs.findIndex((l) => l.includes('[POST] /api/v1/appointments 201'));
    const doneIdx = logs.findIndex((l) => l.includes('[REMINDER] done'));

    assert.ok(startIdx !== -1, 'Expected [REMINDER] start log');
    assert.ok(postIdx !== -1, 'Expected [POST] /api/v1/appointments 201 log');
    assert.ok(doneIdx !== -1, 'Expected [REMINDER] done log');
    assert.ok(postIdx < doneIdx, 'Expected POST 201 log before [REMINDER] done');
  } finally {
    console.log = originalLog;
  }
});
