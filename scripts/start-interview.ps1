Write-Host '=== CareerOS Local Full-Stack Interview Environment ===' -ForegroundColor Cyan

# 1. Node.js check
$nodeVer = node --version 2>$null
if (-not $nodeVer) {
  Write-Host '[UNAVAILABLE] Node.js not found on PATH.' -ForegroundColor Red
  exit 1
}
Write-Host "[OK] Node.js $nodeVer" -ForegroundColor Green

# 2. .env check (never print contents)
if (-not (Test-Path '.env')) {
  Write-Host '[UNAVAILABLE] .env missing. Run: cp .env.example .env and configure DATABASE_URL.' -ForegroundColor Red
  exit 1
}
Write-Host '[OK] .env present' -ForegroundColor Green

# 3. Neon PostgreSQL check (without exposing credentials)
$pgCheck = node --env-file=.env -e "import('./server/db/postgresPool.js').then(async ({ initPgPool, closePgPool }) => { const p = await initPgPool(); const r = await p.query('SELECT current_database() AS db'); console.log('PG_OK:' + r.rows[0].db); await closePgPool(); }).catch(e => { console.log('PG_ERR:' + e.message); process.exit(1); })" 2>$null
if ($LASTEXITCODE -eq 0) {
  Write-Host "[OK] Neon PostgreSQL connected ($pgCheck)" -ForegroundColor Green
} else {
  Write-Host "[UNAVAILABLE] PostgreSQL unreachable ($pgCheck). Falling back to local JSON DB if configured." -ForegroundColor Yellow
}

# 4. Judge0 CE check (http://localhost:2358)
try {
  $j0 = Invoke-RestMethod -Uri 'http://localhost:2358/about' -TimeoutSec 2
  Write-Host "[OK] Judge0 CE reachable (version $($j0.version))" -ForegroundColor Green
} catch {
  Write-Host '[UNAVAILABLE] Judge0 CE not running on http://localhost:2358.' -ForegroundColor Yellow
  Write-Host '  To enable C++17/C++20/Python/Java execution, start Docker Desktop and run:' -ForegroundColor Gray
  Write-Host '  docker compose -f judge0/docker-compose.yml up -d' -ForegroundColor Gray
}

Write-Host ''
Write-Host 'Starting CareerOS Backend (:5000) + Frontend (:3000)...' -ForegroundColor Cyan
npm run dev
