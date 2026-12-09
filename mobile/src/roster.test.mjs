import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER_ACCEPT, ROSTER_MIME_TYPES, rosterExtension, validateRoster } from './roster.mjs';

test('roster picker offers only CSV and Excel extensions and MIME types', () => {
  assert.deepEqual(ROSTER_ACCEPT, [
    '.csv', '.xlsx', '.xls',
    ...ROSTER_MIME_TYPES,
  ]);
  assert.deepEqual(ROSTER_MIME_TYPES, [
    'text/csv',
    'text/comma-separated-values',
    'application/csv',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  ]);
  assert.equal(ROSTER_ACCEPT.some(value => value.startsWith('image/')), false);
});

test('roster files accept CSV and Excel extensions in any case', () => {
  assert.equal(rosterExtension('faculty.csv'), 'csv');
  assert.equal(rosterExtension('FACULTY.CSV'), 'csv');
  assert.equal(rosterExtension('2026 roster.xlsx'), 'xlsx');
  assert.equal(rosterExtension('legacy.XLS'), 'xls');
  assert.equal(rosterExtension('  padded.xls  '), 'xls');
});

test('roster files reject images, documents, executables and missing extensions', () => {
  assert.equal(rosterExtension('photo.png'), null);
  assert.equal(rosterExtension('letter.docx'), null);
  assert.equal(rosterExtension('sheet.csv.exe'), null);
  assert.equal(rosterExtension('csv'), null);
  assert.equal(rosterExtension(''), null);
  assert.equal(rosterExtension(undefined), null);
});

test('roster sections must include a program, year level, and section code', () => {
  assert.deepEqual(validateRoster([{ id: '001', name: 'Juan', section: 'BSIT 2A' }]).map(row => row.section), ['BSIT 2A']);
  assert.throws(() => validateRoster([{ id: '001', name: 'Juan', section: 'Special Section' }]), /Row 2: section must include the program, year level, and section code/);
  assert.throws(() => validateRoster([{ id: '001', name: 'Juan', section: 'BSCS-3' }]), /program, year level, and section code/);
});
