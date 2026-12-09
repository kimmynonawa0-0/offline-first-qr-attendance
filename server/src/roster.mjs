import { randomBytes } from 'node:crypto';
import { passwordHashAsync } from './sync.mjs';
import { isValidSection } from './section-format.mjs';

export function validateRoster(students) {
  if (!Array.isArray(students) || students.length < 1 || students.length > 5000) {
    throw new Error('Import between 1 and 5,000 students at a time.');
  }
  const ids = new Set();
  return students.map((student, index) => {
    if (!student || !['id', 'name', 'section'].every(key => typeof student[key] === 'string' && student[key].trim())) {
      throw new Error(`Invalid student profile at row ${index + 2}.`);
    }
    const row = {
      id: student.id.trim(), name: student.name.trim(), section: student.section.trim(),
      email: typeof student.email === 'string' ? student.email.trim().toLowerCase() : '',
    };
    if (row.id.length > 100 || row.name.length > 200 || row.section.length > 100 || /[\r\n\t]/.test(row.id + row.name + row.section)) {
      throw new Error(`Invalid student profile at row ${index + 2}.`);
    }
    if (!isValidSection(row.section)) {
      throw new Error(`Row ${index + 2}: section must include the program, year level, and section code, e.g. BSCS-3C.`);
    }
    if (row.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(row.email)) throw new Error(`Invalid email at row ${index + 2}.`);
    if (ids.has(row.id)) throw new Error(`Duplicate student ID at row ${index + 2}.`);
    ids.add(row.id);
    return row;
  });
}

export async function provisionRoster(client, students) {
  const rows = validateRoster(students);
  const managerIds = await client.query(
    "SELECT id FROM organizers WHERE access_level = 'manager' AND id = ANY($1::text[])",
    [rows.map(student => student.id)]);
  if (managerIds.rows.length) {
    const ids = [...new Set(managerIds.rows.map(row => row.id))].sort();
    const listed = ids.slice(0, 5).join(', ');
    const remaining = ids.length > 5 ? ` and ${ids.length - 5} more` : '';
    throw new Error(`Invalid roster: ${listed}${remaining} ${ids.length === 1 ? 'is' : 'are'} reserved for system administrator accounts.`);
  }
  const existing = await client.query('SELECT id, password_hash FROM students WHERE id = ANY($1::text[])', [rows.map(student => student.id)]);
  const existingHashes = new Map(existing.rows.map(student => [student.id, student.password_hash]));
  const credentials = [];
  for (let start = 0; start < rows.length; start += 16) {
    const batch = rows.slice(start, start + 16);
    credentials.push(...await Promise.all(batch.map(async student => {
      if (existingHashes.get(student.id)) return { salt: null, hash: null };
      const salt = randomBytes(16).toString('hex');
      return { salt, hash: await passwordHashAsync(student.section, salt) };
    })));
  }
  await client.query('BEGIN');
  try {
    const result = await client.query(`INSERT INTO students
        (id, name, section, email, password_salt, password_hash, must_change_password)
      SELECT * FROM UNNEST($1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::boolean[])
      ON CONFLICT (id) DO UPDATE SET
        password_salt = CASE WHEN students.password_hash IS NULL THEN EXCLUDED.password_salt ELSE students.password_salt END,
        password_hash = COALESCE(students.password_hash, EXCLUDED.password_hash),
        must_change_password = CASE WHEN students.password_hash IS NULL THEN TRUE ELSE students.must_change_password END
      RETURNING (xmax = 0) AS inserted`,
    [rows.map(student => student.id), rows.map(student => student.name), rows.map(student => student.section),
      rows.map(student => student.email), credentials.map(item => item.salt), credentials.map(item => item.hash),
      rows.map(() => true)]);
    await client.query('COMMIT');
    const added = result.rows.filter(row => row.inserted).length;
    return { added, skipped: rows.length - added };
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
