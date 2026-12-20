import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  INDIAN_STATES_36,
  normalizeIndianPhone,
  validateLoginForm,
  validateRegistrationForm,
} from '../auth/authValidation.js';
import {
  FARM_TASK_CATEGORIES,
  APPOINTMENT_TYPES_META,
  computeTaskScheduleStatus,
  filterScheduleTasks,
  formatTimeWindow,
  formatBookingHourWindow,
  getTaskCategoryLabel,
  getAppointmentTypeLabel,
} from './scheduleUtils.js';

describe('Krishi Setu Auth & Schedule Frontend Utilities', () => {
  it('validates registration fields including Indian phone, confirm password match, state/district, and all 36 States/UTs', () => {
    assert.equal(INDIAN_STATES_36.length, 36);
    assert.equal(normalizeIndianPhone('+91 98765 43210'), '9876543210');

    const badPhone = validateRegistrationForm(
      {
        name: 'Ramesh',
        phone: '1234567890',
        password: 'password123',
        confirmPassword: 'password123',
        state: 'Madhya Pradesh',
        district: 'Indore',
      },
      false
    );
    assert.equal(badPhone.valid, false);
    assert.match(badPhone.error, /10-digit Indian mobile/i);

    const mismatch = validateRegistrationForm(
      {
        name: 'Ramesh',
        phone: '9876543210',
        password: 'password123',
        confirmPassword: 'different123',
        state: 'Madhya Pradesh',
        district: 'Indore',
      },
      true
    );
    assert.equal(mismatch.valid, false);
    assert.match(mismatch.error, /मेल नहीं खाती/);

    const ok = validateRegistrationForm(
      {
        name: 'Ramesh Patel',
        phone: '9876543210',
        password: 'password123',
        confirmPassword: 'password123',
        state: 'Madhya Pradesh',
        district: 'Indore',
        villageName: 'Sanwer',
      },
      false
    );
    assert.equal(ok.valid, true);
    assert.equal(ok.payload.role, undefined); // Never sends role from client
    assert.equal(ok.payload.villageName, 'Sanwer');
  });

  it('validates login credentials cleanly in English and Hindi', () => {
    const bad = validateLoginForm({ phone: '555', password: '' }, true);
    assert.equal(bad.valid, false);

    const ok = validateLoginForm({ phone: '9876543210', password: 'secret' }, false);
    assert.equal(ok.valid, true);
    assert.equal(ok.phone, '9876543210');
  });

  it('computes task statuses (UPCOMING, OVERDUE, COMPLETED) and filters accurately', () => {
    assert.equal(FARM_TASK_CATEGORIES.length, 8);
    assert.equal(APPOINTMENT_TYPES_META.length, 3);
    assert.equal(getTaskCategoryLabel('SOIL_TESTING', true), 'मृदा परीक्षण');
    assert.equal(getAppointmentTypeLabel('MANDI_VISIT', true), 'मंडी यात्रा');

    const ref = new Date('2026-12-15T10:00:00.000Z');
    const tasks = [
      { _id: '1', title: 'Overdue Task', category: 'IRRIGATION', dueDate: '2026-12-10T00:00:00.000Z', completed: false },
      { _id: '2', title: 'Upcoming Task', category: 'SOIL_TESTING', dueDate: '2026-12-18T00:00:00.000Z', completed: false },
      { _id: '3', title: 'Done Task', category: 'SOWING', dueDate: '2026-12-11T00:00:00.000Z', completed: true },
    ];

    assert.equal(computeTaskScheduleStatus(tasks[0], ref), 'OVERDUE');
    assert.equal(computeTaskScheduleStatus(tasks[1], ref), 'UPCOMING');
    assert.equal(computeTaskScheduleStatus(tasks[2], ref), 'COMPLETED');

    assert.equal(filterScheduleTasks(tasks, { status: 'OVERDUE' }, ref).length, 1);
    assert.equal(filterScheduleTasks(tasks, { status: 'UPCOMING', category: 'SOIL_TESTING' }, ref).length, 1);
    assert.equal(filterScheduleTasks(tasks, { date: '2026-12-18' }, ref).length, 1);
    assert.equal(formatTimeWindow('06:30', '08:00'), '06:30 – 08:00');
    assert.equal(formatBookingHourWindow(8, 11), '08:00 – 11:00 IST');
  });
});
