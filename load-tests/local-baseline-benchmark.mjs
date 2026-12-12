/**
 * Reproducible Local Controlled Baseline Benchmark (Node 22 native fetch).
 * Safety: Refuses to run against non-localhost URLs or without ALLOW_LOAD_TEST=true.
 */
const BASE_URL = (process.env.BASE_URL || 'http://localhost:8080').replace(/\/$/, '');
if (process.env.ALLOW_LOAD_TEST !== 'true') {
  console.error('SAFETY GUARD: Set ALLOW_LOAD_TEST=true to run local baseline benchmark.');
  process.exit(1);
}
if (!BASE_URL.includes('localhost') && !BASE_URL.includes('127.0.0.1')) {
  console.error(`SAFETY GUARD: Refusing to run local benchmark against non-localhost URL: ${BASE_URL}`);
  process.exit(1);
}

const CONCURRENCY = Number(process.env.CONCURRENCY || 10);
const DURATION_MS = Number(process.env.DURATION_MS || 8000);

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

async function loginStaff() {
  const res = await fetch(`${BASE_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      identifier: process.env.STAFF_EMAIL || 'owner@grandtaj.com',
      password: process.env.STAFF_PASSWORD || 'Owner@123',
    }),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.data?.accessToken) {
    throw new Error(`Staff login failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json.data.accessToken;
}

async function runBenchmark(name, url, headers = {}) {
  const latencies = [];
  let total = 0;
  let errors = 0;
  let rateLimited = 0;
  const deadline = Date.now() + DURATION_MS;
  const startedAt = Date.now();

  const worker = async () => {
    while (Date.now() < deadline) {
      const t0 = performance.now();
      try {
        const res = await fetch(url, { headers });
        await res.text();
        const elapsed = performance.now() - t0;
        latencies.push(elapsed);
        total++;
        if (res.status === 429) rateLimited++;
        else if (!res.ok) errors++;
      } catch {
        latencies.push(performance.now() - t0);
        total++;
        errors++;
      }
    }
  };

  await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));
  const wallSec = (Date.now() - startedAt) / 1000;
  latencies.sort((a, b) => a - b);

  return {
    name,
    concurrency: CONCURRENCY,
    durationSec: Number(wallSec.toFixed(2)),
    totalRequests: total,
    rps: Number((total / wallSec).toFixed(1)),
    errorRatePct: Number(((errors / Math.max(1, total)) * 100).toFixed(2)),
    rateLimitedCount: rateLimited,
    p50Ms: Number(percentile(latencies, 50).toFixed(1)),
    p90Ms: Number(percentile(latencies, 90).toFixed(1)),
    p95Ms: Number(percentile(latencies, 95).toFixed(1)),
    p99Ms: Number(percentile(latencies, 99).toFixed(1)),
  };
}

const token = await loginStaff();
const authHeaders = { Authorization: `Bearer ${token}` };

const results = [
  await runBenchmark('GET /api/v1/health (Public)', `${BASE_URL}/api/v1/health`),
  await runBenchmark('GET /api/v1/kitchen/queue (Staff)', `${BASE_URL}/api/v1/kitchen/queue`, authHeaders),
  await runBenchmark('GET /api/v1/waiter/dispatch-queue (Staff)', `${BASE_URL}/api/v1/waiter/dispatch-queue`, authHeaders),
  await runBenchmark('GET /api/v1/staff/bills (Staff)', `${BASE_URL}/api/v1/staff/bills`, authHeaders),
  await runBenchmark('GET /api/v1/reports/financial (Analytics)', `${BASE_URL}/api/v1/reports/financial?period=DAILY`, authHeaders),
];

console.log(JSON.stringify({ environment: 'local,dev (H2 file, 1 JVM instance, localhost)', results }, null, 2));
