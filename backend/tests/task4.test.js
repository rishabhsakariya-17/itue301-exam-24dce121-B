const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const path = require('node:path');
const bcrypt = require('bcrypt');
const mongoose = require('mongoose');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const app = require('../server');
const connectDB = require('../config/db');
const seedDatabase = require('../config/seed');
const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const { errorHandler } = require('../middleware/errorHandler');

let server;
let baseUrl;
const createdUserIds = [];
const createdDoctorIds = [];
const createdAppointmentIds = [];

function getFutureDateString(daysAhead = 5) {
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
  await Appointment.syncIndexes();
  await seedDatabase();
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

test('Task 4 schemas, indexes, seeding, booking concurrency, rebooking, and error mapping', async () => {
  // 1. Seeded doctors >= 3 and at least 1 unavailable
  const seededDocs = await Doctor.find();
  assert.ok(seededDocs.length >= 3);
  assert.ok(seededDocs.some((d) => d.isAvailable === false));

  // 2. Verify Appointment indexes in MongoDB
  const indexes = await Appointment.collection.indexes();
  assert.ok(
    indexes.some(
      (idx) => idx.key.doctorId === 1 && idx.key.date === 1 && idx.key.timeSlot === 1 && !idx.unique
    )
  );
  assert.ok(
    indexes.some((idx) => idx.name === 'unique_active_slot_per_doctor' && idx.unique === true)
  );
  assert.ok(indexes.some((idx) => idx.key.patientId === 1 && idx.key.date === -1));

  // 3. Register patient & create doctor account
  const uniqueTag = Date.now();
  const regRes = await reqJson('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Task4 Patient',
      email: `t4pat_${uniqueTag}@example.com`,
      phone: '9988776655',
      password: 'Password123'
    }
  });
  assert.equal(regRes.status, 201);
  createdUserIds.push(regRes.data.user.id);
  const patientToken = regRes.data.token;

  const docHash = await bcrypt.hash('DocPass123', 10);
  const docUser = await User.create({
    name: 'Dr. Task4',
    email: `t4doc_${uniqueTag}@example.com`,
    phone: '9988776654',
    password: docHash,
    role: 'doctor'
  });
  createdUserIds.push(docUser._id);

  const docLogin = await reqJson('/api/v1/auth/login', {
    method: 'POST',
    body: { email: `t4doc_${uniqueTag}@example.com`, password: 'DocPass123' }
  });
  assert.equal(docLogin.status, 200);
  const doctorToken = docLogin.data.token;

  // Create one available and one unavailable doctor for isolated booking tests
  const availDoc = await Doctor.create({
    name: `Dr. Avail ${uniqueTag}`,
    specialization: 'Orthopedics',
    consultationFee: 555,
    isAvailable: true
  });
  const unavailDoc = await Doctor.create({
    name: `Dr. Unavail ${uniqueTag}`,
    specialization: 'Neurology',
    consultationFee: 700,
    isAvailable: false
  });
  createdDoctorIds.push(availDoc._id, unavailDoc._id);

  // 4. Booking unavailable doctor -> 400
  const date1 = getFutureDateString(6);
  const date2 = getFutureDateString(8);
  const unavailBook = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: patientToken,
    body: {
      doctorId: unavailDoc._id.toString(),
      date: date1,
      timeSlot: '09:00',
      visitType: 'in-person'
    }
  });
  assert.equal(unavailBook.status, 400);

  // 5. Concurrent double-booking protection (Promise.all on same slot)
  const [r1, r2] = await Promise.all([
    reqJson('/api/v1/appointments', {
      method: 'POST',
      token: patientToken,
      body: {
        doctorId: availDoc._id.toString(),
        date: date1,
        timeSlot: '11:00',
        visitType: 'video',
        fee: 10
      }
    }),
    reqJson('/api/v1/appointments', {
      method: 'POST',
      token: patientToken,
      body: {
        doctorId: availDoc._id.toString(),
        date: date1,
        timeSlot: '11:00',
        visitType: 'video',
        fee: 10
      }
    })
  ]);

  const statuses = [r1.status, r2.status].sort();
  assert.deepEqual(statuses, [201, 409]);

  const winner = r1.status === 201 ? r1 : r2;
  createdAppointmentIds.push(winner.data.appointment._id);
  assert.equal(winner.data.appointment.fee, 444); // Math.round(555 * 0.8) = 444
  assert.ok(winner.data.appointment.date.endsWith('T00:00:00.000Z'));

  // 6. Cancel and rebook same slot
  const cancelRes = await reqJson(`/api/v1/appointments/${winner.data.appointment._id}/cancel`, {
    method: 'PATCH',
    token: patientToken
  });
  assert.equal(cancelRes.status, 200);
  assert.equal(cancelRes.data.appointment.status, 'cancelled');

  const rebookRes = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: patientToken,
    body: {
      doctorId: availDoc._id.toString(),
      date: date1,
      timeSlot: '11:00',
      visitType: 'in-person'
    }
  });
  assert.equal(rebookRes.status, 201);
  createdAppointmentIds.push(rebookRes.data.appointment._id);

  // 7. Full forward-only status progression & rejection of backward/skipped transitions
  const apptId = rebookRes.data.appointment._id;
  for (const nextStatus of ['checked-in', 'in-consultation', 'completed']) {
    const stepRes = await reqJson(`/api/v1/appointments/${apptId}/status`, {
      method: 'PATCH',
      token: doctorToken,
      body: { status: nextStatus }
    });
    assert.equal(stepRes.status, 200);
    assert.equal(stepRes.data.appointment.status, nextStatus);
  }

  const backwardRes = await reqJson(`/api/v1/appointments/${apptId}/status`, {
    method: 'PATCH',
    token: doctorToken,
    body: { status: 'checked-in' }
  });
  assert.equal(backwardRes.status, 400);

  // 8. Book newer date and verify GET /my sorts newest date first & populates doctor name/specialization
  const newerBook = await reqJson('/api/v1/appointments', {
    method: 'POST',
    token: patientToken,
    body: {
      doctorId: availDoc._id.toString(),
      date: date2,
      timeSlot: '12:30',
      visitType: 'in-person'
    }
  });
  assert.equal(newerBook.status, 201);
  createdAppointmentIds.push(newerBook.data.appointment._id);

  const myRes = await reqJson('/api/v1/appointments/my', { token: patientToken });
  assert.equal(myRes.status, 200);
  assert.ok(myRes.data.appointments.length >= 2);
  assert.equal(myRes.data.appointments[0]._id, newerBook.data.appointment._id);
  assert.equal(myRes.data.appointments[0].doctorId.name, availDoc.name);
  assert.equal(myRes.data.appointments[0].doctorId.specialization, 'Orthopedics');

  // 9. ValidationError -> 400 example (invalid phone on register)
  const valErrRes = await reqJson('/api/v1/auth/register', {
    method: 'POST',
    body: {
      name: 'Invalid Phone',
      email: `valerr_${uniqueTag}@example.com`,
      phone: '12345',
      password: 'Password123'
    }
  });
  assert.equal(valErrRes.status, 400);
  assert.equal(valErrRes.data.success, false);
  assert.match(valErrRes.data.message, /10 digits/);
  assert.equal(valErrRes.data.stack, undefined);
  console.log('VALIDATION_ERROR_EXAMPLE:', JSON.stringify(valErrRes.data));

  // 10. Direct errorHandler mapping checks for CastError -> 400 and 11000 -> 409
  const mockRes = () => {
    const out = { statusCode: 200, body: null };
    return {
      status(code) {
        out.statusCode = code;
        return this;
      },
      json(payload) {
        out.body = payload;
        return out;
      },
      out
    };
  };

  const castOut = mockRes();
  errorHandler({ name: 'CastError', path: '_id' }, {}, castOut, () => {});
  assert.equal(castOut.out.statusCode, 400);

  const dupOut = mockRes();
  errorHandler({ code: 11000, keyPattern: { email: 1 } }, {}, dupOut, () => {});
  assert.equal(dupOut.out.statusCode, 409);
});
