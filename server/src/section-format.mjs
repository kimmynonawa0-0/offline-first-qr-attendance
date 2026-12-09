// A section must name its program, year level, and section code: BSCS-3C, BSIT 2A, BS-CS 4B.
export const SECTION_PATTERN = /^[A-Za-z][A-Za-z0-9.& -]*[ -]\d{1,2}[ -]?[A-Za-z][A-Za-z0-9]*$/;

export function sectionInfo(section) {
  const value = String(section || '').trim();
  if (!isValidSection(value)) return { program: '', year: '' };
  const match = value.match(/^(.+?)[ -]+(\d+)(?:[ -]*[A-Za-z]+)?$/);
  return match ? { program: match[1].toUpperCase(), year: match[2] } : { program: '', year: '' };
}

export function isValidSection(section) {
  return SECTION_PATTERN.test(String(section || '').trim());
}
