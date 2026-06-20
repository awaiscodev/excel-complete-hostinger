// Simple in-memory realtime version counter.
// It is bumped whenever a sheet row status changes, so every open client
// (any logged-in user) can detect the change and refresh automatically.
let version = 0;

function bumpRealtimeVersion() {
  version += 1;
  return version;
}

function readRealtimeVersion() {
  return version;
}

module.exports = { bumpRealtimeVersion, readRealtimeVersion };
