type Result<T> = { ok: true; value: T } | { ok: false; error: string };

interface Config {
  host: string;
  port: number;
  retries: number;
}

/** A host is a non-empty string without spaces. */
function parseHost(raw: unknown): Result<string> {
  throw new Error('parseHost is not implemented yet');
}

/** A port is a whole number from 1 to 65535 (a number, not text). */
function parsePort(raw: unknown): Result<number> {
  throw new Error('parsePort is not implemented yet');
}

/** Retries: a whole number from 0 to 10; missing (undefined) means 3. */
function parseRetries(raw: unknown): Result<number> {
  throw new Error('parseRetries is not implemented yet');
}

/** The whole config, or the first error (host, then port, then retries). */
function parseConfig(raw: unknown): Result<Config> {
  throw new Error('parseConfig is not implemented yet');
}
