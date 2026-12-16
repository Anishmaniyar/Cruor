const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
const CONCURRENCY = Number(process.env.LOAD_CONCURRENCY || 20);
const REQUESTS = Number(process.env.LOAD_REQUESTS || 200);

async function timedRequest(path, options = {}) {
  const start = performance.now();
  const response = await fetch(`${BASE_URL}${path}`, options);
  const duration = performance.now() - start;
  return { status: response.status, duration };
}

async function runScenario(name, path, options = {}) {
  const results = [];
  let index = 0;

  async function worker() {
    while (index < REQUESTS) {
      index += 1;
      try {
        results.push(await timedRequest(path, options));
      } catch (error) {
        results.push({ status: 0, duration: 0, error: error.message });
      }
    }
  }

  const startedAt = performance.now();
  await Promise.all(Array.from({ length: CONCURRENCY }, worker));
  const totalDuration = performance.now() - startedAt;

  const successful = results.filter((result) => result.status >= 200 && result.status < 400);
  const latencies = successful.map((result) => result.duration).sort((a, b) => a - b);
  const percentile = (p) => latencies[Math.floor((latencies.length - 1) * p)] || 0;

  console.log(`\n${name}`);
  console.log(`requests=${results.length} successful=${successful.length} failed=${results.length - successful.length}`);
  console.log(`total=${totalDuration.toFixed(2)}ms rps=${(results.length / (totalDuration / 1000)).toFixed(2)}`);
  console.log(`p50=${percentile(0.5).toFixed(2)}ms p95=${percentile(0.95).toFixed(2)}ms p99=${percentile(0.99).toFixed(2)}ms`);
}

await runScenario("health", "/api/v1/../metrics");
await runScenario("blood requests", "/api/v1/blood-requests");