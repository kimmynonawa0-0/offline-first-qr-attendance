import test from 'node:test';
import assert from 'node:assert/strict';
import { isValidSection, partitionBySection, sectionInfo } from './section-format.mjs';
import { filterStudents, searchStudents, STUDENT_SEARCH_LIMIT } from '../manager/student-search.mjs';

test('manager student filters derive program and year from section names', () => {
  assert.deepEqual(sectionInfo('BSCS-3C'), { program: 'BSCS', year: '3' });
  assert.deepEqual(sectionInfo('BSIT 2A'), { program: 'BSIT', year: '2' });
  assert.deepEqual(sectionInfo(''), { program: '', year: '' });
  assert.deepEqual(sectionInfo('Special Section'), { program: '', year: '' });
});

test('manager students page separates sections that need fixing', () => {
  const students = [
    { id: '23-00001', name: 'Miko Doinog', section: 'BSCS-3C' },
    { id: '23-00002', name: 'Ally Reyes', section: 'BSIT 2A' },
    { id: '23-00003', name: 'Legacy Account', section: 'Special Section' },
  ];
  const result = partitionBySection(students);
  assert.deepEqual(result.valid.map(student => student.id), ['23-00001', '23-00002']);
  assert.deepEqual(result.needsFixing.map(student => student.id), ['23-00003']);
});

test('manager sections must include a program, year level, and section code', () => {
  for (const section of ['BSCS-3C', 'BSIT 2A', 'BS Computer Science-4B', 'BS-CS 4B', ' bscs-3c ']) {
    assert.equal(isValidSection(section), true, section);
  }
  for (const section of ['', '   ', 'BSCS-3', 'Special Section', 'OFFICE', 'BSCS 3 0', '3C', undefined]) {
    assert.equal(isValidSection(section), false, String(section));
  }
});

test('organizer picker search filters students by ID, name, or section', () => {
  const students = [
    { id: '23-00001', name: 'Miko Doinog', section: 'BSCS-3C' },
    { id: '23-00002', name: 'Ally Reyes', section: 'BSIT-2A' },
    { id: '23-00003', name: 'Miko Santos', section: 'BSCS-3B' },
  ];
  assert.deepEqual(searchStudents(students, 'miko').matches.map(student => student.id), ['23-00001', '23-00003']);
  assert.deepEqual(searchStudents(students, 'bsit').matches.map(student => student.id), ['23-00002']);
  assert.deepEqual(searchStudents(students, '23-00002').matches.map(student => student.id), ['23-00002']);
  assert.deepEqual(searchStudents(students, '').matches.map(student => student.id), ['23-00001', '23-00002', '23-00003']);
});

test('organizer picker search caps the visible matches', () => {
  const students = Array.from({ length: STUDENT_SEARCH_LIMIT + 5 }, (_, index) => ({
    id: `23-${String(index).padStart(5, '0')}`, name: `Student ${index}`, section: 'BSCS-3C',
  }));
  const result = searchStudents(students, 'student');
  assert.equal(result.matches.length, STUDENT_SEARCH_LIMIT);
  assert.equal(result.total, STUDENT_SEARCH_LIMIT + 5);
});

test('students page search matches ID, name, or section without a cap', () => {
  const students = Array.from({ length: STUDENT_SEARCH_LIMIT + 5 }, (_, index) => ({
    id: `23-${String(index).padStart(5, '0')}`, name: `Miko Student ${index}`, section: index % 2 ? 'BSCS-3C' : 'BSIT-2A',
  }));
  assert.equal(filterStudents(students, 'miko').length, students.length);
  assert.deepEqual(filterStudents(students, '23-00002').map(student => student.id), ['23-00002']);
  assert.deepEqual(filterStudents(students, 'bsit').map(student => student.id),
    students.filter((_, index) => index % 2 === 0).map(student => student.id));
  assert.equal(filterStudents(students, '').length, students.length);
  assert.equal(filterStudents(students, '   ').length, students.length);
  assert.deepEqual(filterStudents(students, 'missing'), []);
});
