import test from 'node:test';
import assert from 'node:assert/strict';
import { ROSTER_ACCEPT, rosterExtension } from './roster.mjs';

test('roster picker offers only CSV and Excel extensions', () => {
  assert.deepEqual(ROSTER_ACCEPT, ['.csv', '.xlsx', '.xls']);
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
