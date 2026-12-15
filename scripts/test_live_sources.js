import fetch from 'node:http'; // using global fetch in Node 18+

async function probeSource(name, url) {
  const startTime = Date.now();
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    const res = await globalThis.fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept': 'application/json, text/html, */*'
      },
      signal: controller.signal
    });
    clearTimeout(timeout);
    const duration = Date.now() - startTime;
    const contentType = res.headers.get('content-type') || '';
    
    let data = null;
    let itemsCount = 0;
    let sampleOpportunities = [];

    if (contentType.includes('application/json')) {
      data = await res.json();
      const list = Array.isArray(data) ? data : (data.jobs || data.postings || []);
      itemsCount = list.length;
      sampleOpportunities = list.slice(0, 3).map(item => ({
        id: item.id,
        title: item.title || item.text,
        url: item.absolute_url || item.hostedUrl || item.applyUrl,
        location: item.location?.name || item.categories?.location
      }));
    } else {
      const text = await res.text();
      itemsCount = text.length;
    }

    return {
      name,
      url,
      httpStatus: res.status,
      ok: res.ok,
      durationMs: duration,
      contentType,
      itemsCount,
      sampleOpportunities,
      error: null
    };
  } catch (err) {
    return {
      name,
      url,
      httpStatus: null,
      ok: false,
      durationMs: Date.now() - startTime,
      contentType: null,
      itemsCount: 0,
      sampleOpportunities: [],
      error: err.message
    };
  }
}

async function run() {
  console.log("=== PROBING LIVE PUBLIC RECRUITMENT ENDPOINTS ===");

  const targets = [
    { name: "Greenhouse - Razorpay", url: "https://boards-api.greenhouse.io/v1/boards/razorpay/jobs" },
    { name: "Greenhouse - Hasura", url: "https://boards-api.greenhouse.io/v1/boards/hasura/jobs" },
    { name: "Greenhouse - Stripe", url: "https://boards-api.greenhouse.io/v1/boards/stripe/jobs" },
    { name: "Greenhouse - Cloudflare", url: "https://boards-api.greenhouse.io/v1/boards/cloudflare/jobs" },
    { name: "Lever - Postman", url: "https://api.lever.co/v0/postings/postman?mode=json" },
    { name: "Lever - Meesho", url: "https://api.lever.co/v0/postings/meesho?mode=json" },
    { name: "Lever - Figma", url: "https://api.lever.co/v0/postings/figma?mode=json" },
    { name: "Official - Google Careers", url: "https://careers.google.com/jobs/results/?q=software+engineer" },
    { name: "Official - Amazon Jobs", url: "https://www.amazon.jobs/en/jobs/2500000" }
  ];

  for (const t of targets) {
    const result = await probeSource(t.name, t.url);
    console.log(`\n[${result.name}]`);
    console.log(`  URL: ${result.url}`);
    console.log(`  Status: ${result.httpStatus} (ok: ${result.ok}) [${result.durationMs}ms]`);
    if (result.error) {
      console.log(`  Error: ${result.error}`);
    } else {
      console.log(`  Content-Type: ${result.contentType}`);
      console.log(`  Vacancies/Payload count: ${result.itemsCount}`);
      if (result.sampleOpportunities.length) {
        console.log(`  Sample Vacancies:`);
        result.sampleOpportunities.forEach((s, idx) => {
          console.log(`    ${idx + 1}. [${s.id}] ${s.title} (${s.location}) -> ${s.url}`);
        });
      }
    }
  }
}

run();
