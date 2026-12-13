/**
 * INDIQ Live API, Business-Logic & Security Regression Verification Suite
 * Executes real HTTP assertions against the running Express server on http://127.0.0.1:3000.
 */

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

interface CheckResult {
  name: string;
  passed: boolean;
  detail: string;
}

const results: CheckResult[] = [];

async function runCheck(name: string, fn: () => Promise<string>) {
  try {
    const detail = await fn();
    results.push({ name, passed: true, detail });
    console.log(`[PASS] ${name}\n       ${detail}`);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    results.push({ name, passed: false, detail });
    console.error(`[FAIL] ${name}\n       ${detail}`);
  }
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

async function main() {
  console.log('══════════════════════════════════════════════════════════════════');
  console.log(` INDIQ LIVE API & SECURITY REGRESSION SUITE (${BASE})`);
  console.log('══════════════════════════════════════════════════════════════════');

  // 1. Health & Security Headers
  await runCheck('#01 Health endpoint & HTTP security headers', async () => {
    const res = await fetch(`${BASE}/api/health`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(!res.headers.get('x-powered-by'), 'Expected x-powered-by header to be disabled');
    assert(
      res.headers.get('x-content-type-options') === 'nosniff',
      'Missing X-Content-Type-Options: nosniff'
    );
    assert(
      res.headers.get('referrer-policy') === 'strict-origin-when-cross-origin',
      'Missing Referrer-Policy header'
    );
    assert(
      !res.headers.get('x-frame-options'),
      'X-Frame-Options must remain omitted for iframe preview compatibility'
    );
    const data = (await res.json()) as { status: string; catalogCount: number; industrialAreaCount: number };
    assert(data.status === 'ok', 'Health status not ok');
    assert(data.catalogCount >= 100, `Expected >= 100 parts, got ${data.catalogCount}`);
    assert(data.industrialAreaCount >= 40, `Expected >= 40 industrial areas, got ${data.industrialAreaCount}`);
    return `status=ok, catalogCount=${data.catalogCount}, areas=${data.industrialAreaCount}, headers verified`;
  });

  // 2. Parts Match with Nagpur AND global GPS coordinates (regression for old 14-24 lat bound bug)
  await runCheck('#02 POST /api/parts/match handles local & global GPS coordinates cleanly', async () => {
    const resLocal = await fetch(`${BASE}/api/parts/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'dome valve seal DN200',
        originLat: 21.0558,
        originLng: 79.0548,
        useAiParsing: false,
      }),
    });
    assert(resLocal.status === 200, `Expected 200 for Nagpur GPS, got ${resLocal.status}`);
    const localData = (await resLocal.json()) as { results: Array<{ part: { name: string } }> };
    assert(localData.results.length > 0, 'Expected matches for dome valve seal DN200');

    const resGlobal = await fetch(`${BASE}/api/parts/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: '6205 bearing',
        originLat: 28.6139,
        originLng: 77.209,
        useAiParsing: false,
      }),
    });
    assert(resGlobal.status === 200, `Expected 200 for Delhi GPS (outside MH), got ${resGlobal.status}`);

    const resInvalid = await fetch(`${BASE}/api/parts/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '6205', originLat: 95 }),
    });
    assert(resInvalid.status === 400, `Expected 400 for invalid lat=95, got ${resInvalid.status}`);
    return `Nagpur match="${localData.results[0].part.name}", outside-MH GPS=200, invalid lat=400`;
  });

  // 3. Express Hold Security: OTP Bypass Prevention + State-Machine Lock
  await runCheck('#03 Express Hold enforces strict state machine & mandatory Gate-Pass OTP', async () => {
    const createRes = await fetch(`${BASE}/api/express-holds`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        partId: 'part-brg-6205-2rs-c3',
        partSku: 'SKF-6205-2RS1-C3',
        partName: '6205-2RS1/C3 Deep Groove Ball Bearing',
        quantity: 2,
        unitPriceInr: 420,
        supplierId: 'sup-nagpur-01',
        supplierName: 'MIHAN Bearing House',
        supplierType: 'authorized_dealer',
        supplierArea: 'MIHAN SEZ, Nagpur',
        supplierDistrict: 'Nagpur',
        distanceKm: 4.2,
        requesterOrg: 'Audit Test Plant',
        requesterContact: 'Maintenance Lead',
        machineLineNote: 'Conveyor drive bearing test',
        pickupMode: 'self_pickup_runner',
      }),
    });
    assert(createRes.status === 201, `Expected 201 on create, got ${createRes.status}`);
    const created = ((await createRes.json()) as { hold: { id: string; pickupOtp: string; status: string } }).hold;
    assert(created.status === 'requested', `Expected requested, got ${created.status}`);

    // Attempt state-skipping directly from requested -> picked_up_line_restored
    const skipRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'picked_up_line_restored', pickupOtp: created.pickupOtp }),
    });
    assert(skipRes.status === 409, `Expected 409 on state skip, got ${skipRes.status}`);

    // Advance requested -> confirmed_held -> runner_dispatched
    const step1 = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'confirmed_held' }),
    });
    assert(step1.status === 200, `Expected 200 on confirmed_held, got ${step1.status}`);

    const step2 = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'runner_dispatched' }),
    });
    assert(step2.status === 200, `Expected 200 on runner_dispatched, got ${step2.status}`);

    // Attempt OTP bypass (omitted OTP)
    const bypassRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'picked_up_line_restored' }),
    });
    assert(bypassRes.status === 400, `Expected 400 when pickupOtp omitted, got ${bypassRes.status}`);

    // Attempt wrong OTP
    const wrongOtpRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'picked_up_line_restored', pickupOtp: 'INDQ-0000' }),
    });
    assert(wrongOtpRes.status === 400, `Expected 400 on wrong OTP, got ${wrongOtpRes.status}`);

    // Valid OTP succeeds
    const validRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'picked_up_line_restored', pickupOtp: created.pickupOtp }),
    });
    assert(validRes.status === 200, `Expected 200 on valid OTP, got ${validRes.status}`);

    // Terminal state lock: attempting to mutate after picked_up_line_restored must fail 409
    const terminalRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'cancelled' }),
    });
    assert(terminalRes.status === 409, `Expected 409 on terminal state mutation, got ${terminalRes.status}`);

    return `state-skip=409, blank-OTP=400, wrong-OTP=400, valid-OTP=200, terminal-lock=409`;
  });

  // 4. SSRF Protection on /api/alerts/broadcast
  await runCheck('#04 POST /api/alerts/broadcast blocks SSRF / internal targets', async () => {
    const targets = [
      { url: 'http://169.254.169.254/latest/meta-data/', expectSubstr: 'HTTPS' },
      { url: 'https://169.254.169.254/latest/meta-data/', expectSubstr: 'Direct IP' },
      { url: 'https://untrusted.example.com/hook', expectSubstr: 'allowlist' },
    ];
    const reasons: string[] = [];
    for (const t of targets) {
      const res = await fetch(`${BASE}/api/alerts/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rfqNumber: 'AUDIT-SSRF-01',
          factoryName: 'Audit Plant',
          partName: '6205 Bearing',
          partSku: 'SKF-6205',
          quantity: 2,
          urgency: 'breakdown_critical',
          radiusKm: 60,
          channels: ['custom_webhook'],
          customWebhookUrl: t.url,
        }),
      });
      assert(res.status === 200, `Expected 200 with rejected receipt for ${t.url}, got ${res.status}`);
      const body = (await res.json()) as {
        receipts: Array<{ status: string; httpStatus?: number; message: string }>;
      };
      const receipt = body.receipts[0];
      assert(receipt?.status === 'failed', `Expected status=failed for ${t.url}, got ${receipt?.status}`);
      assert(receipt.httpStatus === undefined, `Expected no outbound HTTP call for ${t.url}`);
      assert(
        receipt.message.includes(t.expectSubstr),
        `Expected message containing "${t.expectSubstr}", got "${receipt.message}"`
      );
      reasons.push(receipt.message);
    }
    return `All 3 SSRF targets blocked before network call (${reasons.join(' | ')})`;
  });

  // 5. Admin Auth Enforcement on Governance Endpoints
  await runCheck('#05 Admin governance endpoints reject unauthenticated & forged tokens', async () => {
    const noAuth = await fetch(`${BASE}/api/maharashtra-db/districts/mh-nagpur/status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert(noAuth.status === 401, `Expected 401 without token, got ${noAuth.status}`);

    const fakeAuth = await fetch(`${BASE}/api/maharashtra-db/import-csv`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer forged.invalid.jwt',
      },
      body: JSON.stringify({ districtId: 'mh-nagpur', csvText: 'company_name,district\nTest,Nagpur' }),
    });
    assert(
      fakeAuth.status === 401 || fakeAuth.status === 403,
      `Expected 401/403 for forged token, got ${fakeAuth.status}`
    );
    return `unauthenticated=401, forged-bearer=${fakeAuth.status}`;
  });

  // 6. CSV Export Endpoint & Messy Register Parser
  await runCheck('#06 District CSV export & messy register parser operate cleanly', async () => {
    const csvRes = await fetch(`${BASE}/api/maharashtra-db/districts/mh-nagpur/export?format=csv`);
    assert(csvRes.status === 200, `Expected 200 for Nagpur CSV export, got ${csvRes.status}`);
    const csvText = await csvRes.text();
    assert(csvText.startsWith('company_id,company_name'), 'CSV header mismatch');

    const messyRes = await fetch(`${BASE}/api/inventory/parse-messy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rawText: '6205-2RS bearing SKF - 14 pcs @ 420 rs rack B2\nDome valve EPDM seal DN200 - 3 nos urgent',
      }),
    });
    assert(messyRes.status === 200, `Expected 200 on messy parse, got ${messyRes.status}`);
    const messyData = (await messyRes.json()) as { items: unknown[] };
    assert(messyData.items.length >= 2, `Expected >=2 parsed items, got ${messyData.items.length}`);
    return `Nagpur CSV lines=${csvText.split('\n').length}, messy items parsed=${messyData.items.length}`;
  });

  console.log('──────────────────────────────────────────────────────────────────');
  const passedCount = results.filter((r) => r.passed).length;
  console.log(`SUMMARY: ${passedCount}/${results.length} API & security checks passed.`);
  console.log('══════════════════════════════════════════════════════════════════');

  if (passedCount !== results.length) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
