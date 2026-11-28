// MISSION: SAFE CONFIG
// parseConfig(text) turns the raw text of a config file into { host, port, secure }.
//
//   - invalid JSON                         → throw a ConfigError
//   - must be an object (no array, no null) → otherwise ConfigError
//   - host: non-empty string, returned trimmed
//   - port: whole number from 1 to 65535 ('80' as text is invalid)
//   - secure: true only if the file says exactly true, otherwise false
//
// Every problem must throw a ConfigError — never a raw SyntaxError or TypeError.

class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

function parseConfig(text) {
  const data = JSON.parse(text);
  return { host: data.host, port: data.port, secure: data.secure };
}
