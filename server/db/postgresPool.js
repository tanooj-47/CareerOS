import dns from 'dns';
import pg from 'pg';

const { Pool } = pg;

let poolInstance = null;

export function isPostgresConfigured() {
  return Boolean(process.env.DATABASE_URL && process.env.ORBIT_USE_POSTGRES !== 'false');
}

async function resolveHostnameWithFallback(hostname) {
  try {
    await new Promise((resolve, reject) => {
      dns.lookup(hostname, (err, address) => (err ? reject(err) : resolve(address)));
    });
    return null; // OS DNS works natively
  } catch {
    const resolver = new dns.Resolver();
    resolver.setServers(['8.8.8.8', '1.1.1.1']);
    const ips = await new Promise((resolve, reject) => {
      resolver.resolve4(hostname, (err, addresses) => (err ? reject(err) : resolve(addresses)));
    });
    return ips[0] || null;
  }
}

export async function initPgPool() {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is not configured');
  }
  if (poolInstance) return poolInstance;

  const connStr = process.env.DATABASE_URL;
  const u = new URL(connStr);
  const requiresSsl = connStr.includes('sslmode=require') || process.env.NODE_ENV === 'production';
  const fallbackIp = await resolveHostnameWithFallback(u.hostname).catch(() => null);

  const statementTimeoutMs = Number(process.env.ORBIT_PG_STATEMENT_TIMEOUT_MS || 20000);
  const poolMax = Number(process.env.ORBIT_PG_POOL_MAX || 5);

  const poolConfig = fallbackIp
    ? {
        host: fallbackIp,
        port: Number(u.port || 5432),
        user: decodeURIComponent(u.username),
        password: decodeURIComponent(u.password),
        database: u.pathname.replace(/^\//, ''),
        max: poolMax,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
        statement_timeout: statementTimeoutMs,
        query_timeout: statementTimeoutMs,
        ssl: requiresSsl ? { servername: u.hostname, rejectUnauthorized: false } : undefined
      }
    : {
        connectionString: connStr,
        max: poolMax,
        idleTimeoutMillis: 30000,
        connectionTimeoutMillis: 15000,
        statement_timeout: statementTimeoutMs,
        query_timeout: statementTimeoutMs,
        ssl: requiresSsl ? { rejectUnauthorized: false } : undefined
      };

  poolInstance = new Pool(poolConfig);
  poolInstance.on('error', (err) => {
    console.error('[Orbit Postgres Pool Error]', err.message);
  });
  return poolInstance;
}

export function getPgPool() {
  if (!poolInstance) {
    throw new Error('PostgreSQL pool not initialized; call await initPgPool() first');
  }
  return poolInstance;
}

export async function withPgTransaction(fn) {
  const pool = await initPgPool();
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

export async function closePgPool() {
  if (poolInstance) {
    const p = poolInstance;
    poolInstance = null;
    await p.end();
  }
}
