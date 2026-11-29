type Result<T> = { ok: true; value: T } | { ok: false; error: string };

interface Config {
  host: string;
  port: number;
  retries: number;
}

const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = (error: string): Result<never> => ({ ok: false, error });

/** A host is a non-empty string without spaces. */
function parseHost(raw: unknown): Result<string> {
  return typeof raw === 'string' && raw !== '' && !/\s/.test(raw) ? ok(raw) : fail('host: must be a name without spaces');
}

/** A port is a whole number from 1 to 65535 (a number, not text). */
function parsePort(raw: unknown): Result<number> {
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 1 && raw <= 65535 ? ok(raw) : fail('port: must be a whole number from 1 to 65535');
}

/** Retries: a whole number from 0 to 10; missing (undefined) means 3. */
function parseRetries(raw: unknown): Result<number> {
  if (raw === undefined) return ok(3);
  return typeof raw === 'number' && Number.isInteger(raw) && raw >= 0 && raw <= 10 ? ok(raw) : fail('retries: must be a whole number from 0 to 10');
}

/** The whole config, or the first error (host, then port, then retries). */
function parseConfig(raw: unknown): Result<Config> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return fail('config: not an object');
  const fields = raw as Record<string, unknown>;
  const host = parseHost(fields.host);
  if (!host.ok) return host;
  const port = parsePort(fields.port);
  if (!port.ok) return port;
  const retries = parseRetries(fields.retries);
  if (!retries.ok) return retries;
  return ok({ host: host.value, port: port.value, retries: retries.value });
}
