import 'dotenv/config';

function required(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Variable d'environnement obligatoire absente: ${name}`);
  return value;
}

function positiveInteger(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value <= 0) throw new Error(`${name} doit être un entier positif`);
  return value;
}

function nonNegativeInteger(name: string, fallback: number): number {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < 0) throw new Error(`${name} doit être un entier positif ou nul`);
  return value;
}

function boundedInteger(name: string, fallback: number, maximum: number): number {
  const value = positiveInteger(name, fallback);
  if (value > maximum) throw new Error(`${name} doit être inférieur ou égal à ${maximum}`);
  return value;
}

export const env = {
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: positiveInteger('PORT', 3001),
  bindHost: process.env.HTTP_BIND_HOST?.trim() || undefined,
  frontendUrl: process.env.FRONTEND_URL ?? 'http://localhost:3000',
  db: {
    host: required('DB_HOST'), port: positiveInteger('DB_PORT', 3306), user: required('DB_USER'),
    password: process.env.DB_PASSWORD ?? '', database: required('DB_NAME'), poolSize: positiveInteger('DB_POOL_SIZE', 10),
    queueLimit: positiveInteger('DB_QUEUE_LIMIT', 40), connectTimeoutMs: positiveInteger('DB_CONNECT_TIMEOUT_MS', 10_000),
  },
  jwt: {
    accessSecret: required('JWT_ACCESS_SECRET'), refreshSecret: required('JWT_REFRESH_SECRET'),
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m', refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },
  trustProxyHops: nonNegativeInteger('TRUST_PROXY_HOPS', 0),
  authRateLimit: {
    loginWindowMs: boundedInteger('AUTH_LOGIN_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000, 24 * 60 * 60 * 1000),
    loginMax: boundedInteger('AUTH_LOGIN_RATE_LIMIT_MAX', 10, 10_000),
    loginIpMax: boundedInteger('AUTH_LOGIN_IP_RATE_LIMIT_MAX', 120, 10_000),
    refreshWindowMs: boundedInteger('AUTH_REFRESH_RATE_LIMIT_WINDOW_MS', 15 * 60 * 1000, 24 * 60 * 60 * 1000),
    refreshMax: boundedInteger('AUTH_REFRESH_RATE_LIMIT_MAX', 120, 10_000),
  },
  twoFactor: {
    encryptionKey: process.env.TWO_FACTOR_ENCRYPTION_KEY?.trim() || null,
    keyVersion: process.env.TWO_FACTOR_KEY_VERSION?.trim() || 'v1',
    issuer: process.env.TWO_FACTOR_ISSUER?.trim() || 'ERP LCA',
    challengeTtlSeconds: boundedInteger('TWO_FACTOR_CHALLENGE_TTL_SECONDS', 300, 900),
    setupTtlSeconds: boundedInteger('TWO_FACTOR_SETUP_TTL_SECONDS', 600, 1800),
    maxAttempts: boundedInteger('TWO_FACTOR_MAX_ATTEMPTS', 5, 20),
    grandfatherGraceSeconds: boundedInteger('TWO_FACTOR_EXISTING_SESSION_GRACE_SECONDS', 7 * 24 * 60 * 60, 30 * 24 * 60 * 60),
  },
  providerPayment: {encryptionKey:process.env.PROVIDER_PAYMENT_ENCRYPTION_KEY?.trim()||null,keyVersion:process.env.PROVIDER_PAYMENT_KEY_VERSION?.trim()||'v1'},
};

if (env.trustProxyHops > 5) throw new Error('TRUST_PROXY_HOPS doit être inférieur ou égal à 5');

if (env.jwt.accessSecret.length < 32 || env.jwt.refreshSecret.length < 32) throw new Error('Les secrets JWT doivent contenir au moins 32 caractères');
if(env.twoFactor.encryptionKey){
  let decoded:Buffer;
  try{decoded=Buffer.from(env.twoFactor.encryptionKey,'base64')}catch{throw new Error('TWO_FACTOR_ENCRYPTION_KEY doit être une clé Base64 de 32 octets')}
  if(decoded.length!==32)throw new Error('TWO_FACTOR_ENCRYPTION_KEY doit être une clé Base64 de 32 octets');
}
if(env.providerPayment.encryptionKey&&Buffer.from(env.providerPayment.encryptionKey,'base64').length!==32)throw new Error('PROVIDER_PAYMENT_ENCRYPTION_KEY doit être une clé Base64 de 32 octets');
