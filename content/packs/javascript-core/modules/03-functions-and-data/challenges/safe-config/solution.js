class ConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ConfigError';
  }
}

function parseConfig(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (err) {
    throw new ConfigError(`invalid JSON: ${err.message}`);
  }
  if (data === null || typeof data !== 'object' || Array.isArray(data)) {
    throw new ConfigError('config must be an object');
  }
  if (typeof data.host !== 'string' || data.host.trim() === '') {
    throw new ConfigError('host is required');
  }
  if (!Number.isInteger(data.port) || data.port < 1 || data.port > 65535) {
    throw new ConfigError('port must be a whole number from 1 to 65535');
  }
  return { host: data.host.trim(), port: data.port, secure: data.secure === true };
}
