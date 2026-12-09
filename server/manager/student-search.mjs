export const STUDENT_SEARCH_LIMIT = 20;

// Every student whose ID, name, or section contains the search term.
export function filterStudents(students, query) {
  const term = String(query || '').trim().toLowerCase();
  if (!term) return students;
  return students.filter(student => `${student.id} ${student.name} ${student.section}`.toLowerCase().includes(term));
}

export function searchStudents(students, query) {
  const filtered = filterStudents(students, query);
  return { matches: filtered.slice(0, STUDENT_SEARCH_LIMIT), total: filtered.length };
}
