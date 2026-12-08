import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALLOWED_TIME_SLOTS,
  APPOINTMENT_STATUSES,
  STATUS_COLOR_MAP,
  calculatePayableFee,
  formatDateDDMMYYYY
} from '../src/utils/appointmentUtils.js';

test('formatDateDDMMYYYY formats ISO UTC dates as DD/MM/YYYY', () => {
  assert.equal(formatDateDDMMYYYY('2026-12-08T00:00:00.000Z'), '08/12/2026');
  assert.equal(formatDateDDMMYYYY('2026-01-05T00:00:00.000Z'), '05/01/2026');
});

test('calculatePayableFee computes 100% in-person and rounded 80% video fee', () => {
  assert.equal(calculatePayableFee(500, 'in-person'), 500);
  assert.equal(calculatePayableFee(500, 'video'), 400);
  assert.equal(calculatePayableFee(333, 'video'), 266);
  assert.equal(calculatePayableFee(334, 'video'), 267);
});

test('ALLOWED_TIME_SLOTS includes exact 8 clinic slots', () => {
  assert.deepEqual(ALLOWED_TIME_SLOTS, [
    '09:00',
    '09:30',
    '10:00',
    '10:30',
    '11:00',
    '11:30',
    '12:00',
    '12:30'
  ]);
});

test('STATUS_COLOR_MAP defines all five statuses with required colors', () => {
  assert.deepEqual(APPOINTMENT_STATUSES, [
    'booked',
    'checked-in',
    'in-consultation',
    'completed',
    'cancelled'
  ]);
  assert.equal(STATUS_COLOR_MAP.booked.color, 'blue');
  assert.equal(STATUS_COLOR_MAP['checked-in'].color, 'teal');
  assert.equal(STATUS_COLOR_MAP['in-consultation'].color, 'orange');
  assert.equal(STATUS_COLOR_MAP.completed.color, 'green');
  assert.equal(STATUS_COLOR_MAP.cancelled.color, 'grey');
});
