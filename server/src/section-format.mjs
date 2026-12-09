// A section must name its program, year level, and section code: BSCS-3C, BSIT 2A, BS-CS 4B.
export const SECTION_PATTERN = /^[A-Za-z][A-Za-z0-9.& -]*[ -]\d{1,2}[ -]?[A-Za-z][A-Za-z0-9]*$/;

export function sectionInfo(section) {
  const value = String(section || '').trim();
  if (!isValidSection(value)) return { program: '', year: '' };
  const match = value.match(/^(.+?)[ -]+(\d+)(?:[ -]*[A-Za-z]+)?$/);
  return match ? { program: match[1].toUpperCase(), year: match[2] } : { program: '', year: '' };
}

// Keep students whose section names a program, year level, and section code apart
// from legacy rows that still need an administrator to fix or delete them.
export function partitionBySection(students) {
  const valid = [];
  const needsFixing = [];
  for (const student of students || []) {
    if (isValidSection(student?.section)) valid.push(student);
    else needsFixing.push(student);
  }
  return { valid, needsFixing };
}

export function isValidSection(section) {
  return SECTION_PATTERN.test(String(section || '').trim());
}
