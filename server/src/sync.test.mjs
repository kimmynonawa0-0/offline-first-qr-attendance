import test from 'node:test';
import assert from 'node:assert/strict';
import { passwordHash, passwordMatches, saveBatch, validateBatch, dedupeAttendanceRecords } from './sync.mjs';
import { provisionRoster, validateRoster } from './roster.mjs';

test('organizer password verifier accepts the correct password only', () => {
  const salt = 'test-salt';
  const hash = passwordHash('a-long-private-password', salt);
  assert.equal(passwordMatches('a-long-private-password', salt, hash), true);
  assert.equal(passwordMatches('wrong-password', salt, hash), false);
});

test('sync rejects malformed attendance batches before database writes', () => {
  const batch = { students: [], events: [], records: [] };
  assert.doesNotThrow(() => validateBatch(batch));
  assert.throws(() => validateBatch({ ...batch, records: [{ id: 'r' }] }), /Invalid attendance/);
  assert.throws(() => validateBatch({ ...batch, students: {} }), /Missing students/);
  const paired = { ...batch, records: [{ id: 'r', studentId: 's', studentName: 'Student', eventId: 'e',
    recordedAt: '2026-10-26T08:00:00.000Z', timeInAt: '2026-10-26T08:00:00.000Z', timeInMethod: 'scan',
    timeOutAt: '2026-10-26T17:00:00.000Z', timeOutMethod: 'scan' }] };
  assert.doesNotThrow(() => validateBatch(paired));
  assert.throws(() => validateBatch({ ...batch, records: [{ ...paired.records[0], recordedAt: 'bad', timeInAt: null }] }), /Invalid Time In/);
  assert.throws(() => validateBatch({ ...batch, records: [{ ...paired.records[0], timeOutAt: 'bad' }] }), /Invalid Time Out/);
  assert.throws(() => validateBatch({ ...batch, records: [{ ...paired.records[0], timeInMethod: 'forged' }] }), /Invalid attendance method/);
});

test('sync accepts a flagged local event but rejects malformed local event status', () => {
  const batch = { students: [], events: [{ id: 'e', name: 'Assembly', location: 'Hall', date: '2026-10-29', time: '10:00', createdLocally: true }], records: [] };
  assert.doesNotThrow(() => validateBatch(batch));
  assert.throws(() => validateBatch({ ...batch, events: [{ ...batch.events[0], createdLocally: 'yes' }] }), /sync status/);
});

test('sync registers a new local event to its organizer in the same transaction', async () => {
  const calls = [];
  const client = { async query(sql, args = []) {
    calls.push({ sql, args });
    if (sql.startsWith('INSERT INTO events')) return { rows: [{ id: args[0][0] }] };
    return { rows: [] };
  } };
  const result = await saveBatch(client, { students: [], events: [
    { id: 'local-event', name: 'Assembly', location: 'Hall', date: '2026-10-29', time: '10:00', end: '12:00', createdLocally: true },
  ], records: [] }, 'organizer-1');
  assert.deepEqual(result, { acceptedRecordIds: [], conflictRecordIds: [], acceptedEventIds: ['local-event'] });
  assert.ok(calls.findIndex(call => call.sql.startsWith('INSERT INTO events')) < calls.findIndex(call => call.sql.startsWith('INSERT INTO event_organizers')));
  const assignment = calls.find(call => call.sql.startsWith('INSERT INTO event_organizers'));
  assert.deepEqual(assignment.args, [['local-event'], ['organizer-1']]);
  assert.equal(calls.at(-1).sql, 'COMMIT');
});

test('sync shares a new local event with all active organizers across sections', async () => {
  const calls = [];
  const client = { async query(sql, args = []) {
    calls.push({ sql, args });
    if (sql.includes('FROM organizers')) return { rows: [
      { id: 'organizer-1', section: 'BSCS-3C', access_level: 'organizer', enabled: true },
      { id: 'organizer-2', section: 'BSCS-3C', access_level: 'organizer', enabled: true },
      { id: 'organizer-3', section: 'BSCS-3A', access_level: 'organizer', enabled: true },
    ] };
    if (sql.startsWith('INSERT INTO events')) return { rows: [{ id: args[0][0] }] };
    return { rows: [] };
  } };
  await saveBatch(client, { students: [], events: [
    { id: 'local-event', name: 'Assembly', location: 'Hall', date: '2026-10-29', time: '10:00', end: '12:00', createdLocally: true },
  ], records: [] }, { id: 'organizer-1', section: 'BSCS-3C', access_level: 'organizer', must_change_password: false });
  const assignment = calls.find(call => call.sql.startsWith('INSERT INTO event_organizers'));
  assert.deepEqual(assignment.args[1], ['organizer-1', 'organizer-2', 'organizer-3']);
});

test('duplicate organizer scans merge into one Time In and one Time Out per student', () => {
  const merged = dedupeAttendanceRecords([
    { id: 'a', eventId: 'e', studentId: 's', recordedAt: '2026-10-26T08:05:00.000Z', timeInAt: '2026-10-26T08:05:00.000Z', timeInMethod: 'scan' },
    { id: 'b', eventId: 'e', studentId: 's', recordedAt: '2026-10-26T08:01:00.000Z', timeInAt: '2026-10-26T08:01:00.000Z', timeInMethod: 'organizer', timeOutAt: '2026-10-26T17:00:00.000Z', timeOutMethod: 'scan' },
  ]);
  assert.equal(merged.length, 1);
  assert.equal(merged[0].timeInAt, '2026-10-26T08:01:00.000Z');
  assert.equal(merged[0].timeOutAt, '2026-10-26T17:00:00.000Z');
  assert.equal(merged[0].timeInMethod, 'organizer');
});

test('duplicate organizer scans converge in one sync transaction', async () => {
  const calls = [];
  const client = { async query(sql, args = []) {
    calls.push({ sql, args });
    return { rows: [] };
  } };
  const result = await saveBatch(client, { students: [], events: [], records: [
    { id: 'first', studentId: 's', studentName: 'Student', eventId: 'e', recordedAt: '2026-10-26T08:05:00.000Z', timeInAt: '2026-10-26T08:05:00.000Z', timeInMethod: 'scan' },
    { id: 'second', studentId: 's', studentName: 'Student', eventId: 'e', recordedAt: '2026-10-26T08:01:00.000Z', timeInAt: '2026-10-26T08:01:00.000Z', timeInMethod: 'organizer', timeOutAt: '2026-10-26T17:00:00.000Z', timeOutMethod: 'scan' },
  ] }, 'organizer-1');
  const insert = calls.find(call => call.sql.startsWith('INSERT INTO attendance'));
  assert.equal(insert.args[0].length, 1);
  assert.deepEqual(result.acceptedRecordIds.sort(), ['first', 'second']);
  assert.deepEqual(result.conflictRecordIds, []);
});

test('roster validation rejects duplicate IDs and malformed rows', () => {
  assert.deepEqual(validateRoster([{ id: '001', name: 'A', section: 'BSCS-3C' }]), [{ id: '001', name: 'A', section: 'BSCS-3C', email: '' }]);
  assert.throws(() => validateRoster([{ id: '1', name: 'A', section: 'BSCS-3C' }, { id: '1', name: 'B', section: 'BSCS-3C' }]), /Duplicate student ID/);
  assert.throws(() => validateRoster([{ id: '1', name: '', section: 'BSCS-3C' }]), /Invalid student profile/);
  assert.throws(() => validateRoster([{ id: '1', name: 'A', section: 'S' }]), /Row 2: section must include the program, year level, and section code/);
});

test('roster provisioning rejects student IDs reserved for administrators', async () => {
  const calls = [];
  const client = { async query(sql, args = []) {
    calls.push({ sql, args });
    if (sql.startsWith('SELECT id FROM organizers')) return { rows: [{ id: 'registrar' }] };
    throw new Error(`Unexpected query: ${sql}`);
  } };
  await assert.rejects(
    provisionRoster(client, [{ id: 'registrar', name: 'University Registrar', section: 'BSCS-4A' }]),
    /Invalid roster: registrar is reserved for system administrator accounts/,
  );
  assert.equal(calls.length, 1);
});

test('roster provisions salted section passwords and never resets existing accounts', async () => {
  const students = new Map();
  const client = { async query(sql, args = []) {
    if (sql.startsWith('SELECT id, password_hash')) {
      return { rows: [...students.values()].filter(student => args[0].includes(student.id)).map(student => ({ id: student.id, password_hash: student.password_hash })) };
    }
    if (sql.startsWith('INSERT INTO students')) {
      const [ids, names, sections, emails, salts, hashes] = args;
      const rows = ids.map((id, index) => {
        if (!students.has(id)) {
          students.set(id, { id, name: names[index], section: sections[index], email: emails[index],
            password_salt: salts[index], password_hash: hashes[index], must_change_password: true });
          return { inserted: true };
        }
        const student = students.get(id);
        if (!student.password_hash) {
          Object.assign(student, { password_salt: salts[index], password_hash: hashes[index], must_change_password: true });
        }
        return { inserted: false };
      });
      return { rows };
    }
    return { rows: [] };
  } };
  const first = await provisionRoster(client, [{ id: '001', name: 'A', section: 'BSCS-3C' }]);
  const student = students.get('001');
  assert.deepEqual(first, { added: 1, skipped: 0 });
  assert.notEqual(student.password_salt, 'BSCS-3C');
  assert.equal(passwordMatches('BSCS-3C', student.password_salt, student.password_hash), true);
  student.password_hash = passwordHash('new password', 'existing-salt');
  student.name = 'Edited locally';
  const second = await provisionRoster(client, [{ id: '001', name: 'A changed', section: 'BSIT-2A' }]);
  assert.deepEqual(second, { added: 0, skipped: 1 });
  assert.equal(passwordMatches('new password', 'existing-salt', student.password_hash), true);
  assert.equal(student.name, 'Edited locally');
});
