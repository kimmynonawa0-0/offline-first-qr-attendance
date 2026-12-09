import { requireAdmin } from './model.mjs';

export const MAX_ROSTER_BYTES = 1024 * 1024;
export const ROSTER_EXTENSIONS = Object.freeze(['csv', 'xlsx', 'xls']);
// HTML `accept` tokens for browser file pickers (the PWA uses these on web).
// Extensions cover desktop browsers; MIME types cover mobile browsers and file
// providers that ignore extension-only filters.
export const ROSTER_MIME_TYPES = Object.freeze([
  'text/csv',
  'text/comma-separated-values',
  'application/csv',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);
export const ROSTER_ACCEPT = Object.freeze([
  ...ROSTER_EXTENSIONS.map(extension => `.${extension}`),
  ...ROSTER_MIME_TYPES,
]);
const requireValue = (condition, message) => { if (!condition) throw new Error(message); };

// Lowercase extension of a roster file name, or null when the type is unsupported.
export function rosterExtension(name) {
  const match = /\.([a-z0-9]+)$/i.exec(String(name ?? '').trim());
  const extension = match?.[1].toLowerCase();
  return extension && ROSTER_EXTENSIONS.includes(extension) ? extension : null;
}

// Support Excel's quoted commas, escaped quotes, and CRLF without coercing IDs.
function csvRows(text) {
  const rows = [];
  let row = [], value = '', quoted = false, closed = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') { value += '"'; i++; }
      else if (char === '"') { quoted = false; closed = true; }
      else value += char;
    } else if (char === ',' || char === '\n' || char === '\r') {
      row.push(value.trim()); value = ''; closed = false;
      if (char !== ',') {
        if (row.some(Boolean)) rows.push(row);
        row = [];
        if (char === '\r' && text[i + 1] === '\n') i++;
      }
    } else if (char === '"') {
      requireValue(!value.trim() && !closed, 'Malformed CSV quotes. Export the spreadsheet as CSV UTF-8 again.');
      value = ''; quoted = true;
    } else {
      requireValue(!closed || /\s/.test(char), 'Unexpected text after a quoted CSV value.');
      if (!closed) value += char;
    }
  }
  requireValue(!quoted, 'Unclosed CSV quote. Check the faculty file.');
  row.push(value.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

// A section must name its program, year level, and section code: BSCS-3C, BSIT 2A, BS-CS 4B.
// Keep this in sync with server/src/section-format.mjs.
const SECTION_PATTERN = /^[A-Za-z][A-Za-z0-9.& -]*[ -]\d{1,2}[ -]?[A-Za-z][A-Za-z0-9]*$/;

export function validateRoster(rows) {
  requireValue(Array.isArray(rows) && rows.length > 0 && rows.length <= 5000, 'Import between 1 and 5,000 students at a time.');
  const ids = new Set();
  return rows.map((row, i) => {
    const id = String(row.id || '').trim();
    const name = String(row.name || '').trim();
    const section = String(row.section || '').trim();
    const email = String(row.email || '').trim().toLowerCase();
    requireValue(id && name && section, `Row ${i + 2}: student ID, name, and section are required.`);
    requireValue(id.length <= 100 && name.length <= 200 && section.length <= 100, `Row ${i + 2}: a field is too long.`);
    requireValue(!/[\r\n\t]/.test(id + name + section), `Row ${i + 2}: fields cannot contain line breaks or tabs.`);
    requireValue(SECTION_PATTERN.test(section), `Row ${i + 2}: section must include the program, year level, and section code, e.g. BSCS-3C.`);
    requireValue(!email || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), `Row ${i + 2}: invalid email.`);
    requireValue(!ids.has(id), `Row ${i + 2}: duplicate student ID ${id}. No students were imported.`);
    ids.add(id);
    return { id, name, section, email };
  });
}

export function parseRoster(text) {
  requireValue(typeof text === 'string' && text.length <= MAX_ROSTER_BYTES, 'CSV must be no larger than 1 MB.');
  return parseRosterTable(csvRows(text.replace(/^\uFEFF/, '')));
}

export function parseRosterTable(rows) {
  requireValue(Array.isArray(rows) && rows.length > 1, 'File needs a header and at least one student.');
  const aliases = { id: 'id', studentid: 'id', name: 'name', fullname: 'name', section: 'section', email: 'email' };
  const headers = rows[0].map(h => String(h ?? '').toLowerCase().replace(/[ _-]/g, ''));
  requireValue(!headers.some(h => ['role', 'admin', 'isadmin', 'password'].includes(h)), 'Do not include roles or passwords. This file creates students only.');
  const keys = headers.map(h => aliases[h] || null);
  for (const key of ['id', 'name', 'section']) requireValue(keys.filter(k => k === key).length === 1, `File needs exactly one ${key} column.`);
  requireValue(keys.filter(k => k === 'email').length <= 1, 'File has duplicate email columns.');
  return validateRoster(rows.slice(1).map((cells, i) => {
    requireValue(cells.length === headers.length, `Row ${i + 2}: column count does not match the header.`);
    requireValue(typeof cells[keys.indexOf('id')] === 'string', `Row ${i + 2}: format Student ID cells as text in Excel to preserve leading zeros.`);
    return Object.fromEntries(keys.flatMap((key, j) => key ? [[key, cells[j]]] : []));
  }));
}

export function rosterSummary(data, rows) {
  const ids = new Set([...data.students, ...data.admins].map(a => a.id));
  const added = rows.filter(row => !ids.has(row.id)).length;
  return { added, skipped: rows.length - added };
}

export function importRoster(data, user, rows) {
  requireAdmin(data, user);
  const valid = validateRoster(rows);
  const ids = new Set([...data.students, ...data.admins].map(a => a.id));
  const students = valid.filter(row => !ids.has(row.id)).map(row => ({ ...row, password: row.section, mustChangePassword: true }));
  return { ...data, students: [...data.students, ...students] };
}
