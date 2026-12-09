const testFiles = [
  '../src/event-time.test.mjs',
  '../src/model.test.mjs',
  '../src/today-event.test.mjs',
  '../src/sqlite-storage.test.mjs',
  '../src/remote-sync.test.mjs',
  '../src/server-refresh.test.mjs',
  '../src/offline-auth.test.mjs',
  '../src/web-session.test.mjs',
  '../src/web-auth.test.mjs',
  '../src/attendance-refresh.test.mjs',
  '../src/roster-upload-session.test.mjs',
  '../src/web-local-data.test.mjs',
  '../src/web-api-url.test.mjs',
  '../src/roster.test.mjs',
];

for (const testFile of testFiles) {
  await import(new URL(testFile, import.meta.url));
}
