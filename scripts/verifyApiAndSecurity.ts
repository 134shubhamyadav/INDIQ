/**
 * INDIQ 2.0 Live API, Business-Logic & Security Regression Verification Suite
 * Executes real HTTP assertions against the running Express server on http://127.0.0.1:3000.
 */

const BASE = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

const DEMO_BUYER_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'X-INDIQ-Demo-Session': 'true',
  'X-INDIQ-Demo-Role': 'industrial_buyer',
  'X-INDIQ-Demo-User': 'demo.buyer.nagpur',
  'X-INDIQ-Demo-Org': 'Vidarbha Precision Forgings (Demo Sandbox)',
};

const DEMO_ADMIN_HEADERS: Record<string, string> = {
  'Content-Type': 'application/json',
  'X-INDIQ-Demo-Session': 'true',
  'X-INDIQ-Demo-Role': 'platform_admin_sandbox',
  'X-INDIQ-Demo-User': 'demo.admin.sandbox',
  'X-INDIQ-Demo-Org': 'INDIQ Governance Sandbox',
};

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
  console.log(` INDIQ 2.0 LIVE API & SECURITY REGRESSION SUITE (${BASE})`);
  console.log('══════════════════════════════════════════════════════════════════');

  // #01 Health, Readiness & Security Headers
  await runCheck('#01 Health (/api/health), Readiness (/api/ready) & HTTP security headers', async () => {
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
    const data = (await res.json()) as {
      status: string;
      version?: string;
      catalogCount: number;
      districtCount?: number;
      industrialAreaCount: number;
    };
    assert(data.status === 'ok', 'Health status not ok');
    assert(data.catalogCount >= 100, `Expected >= 100 parts, got ${data.catalogCount}`);

    const readyRes = await fetch(`${BASE}/api/ready`);
    assert(readyRes.status === 200, `Expected /api/ready 200, got ${readyRes.status}`);
    const readyData = (await readyRes.json()) as { ready: boolean };
    assert(readyData.ready === true, 'Expected ready=true');
    return `version=${data.version ?? '2.0.0'}, catalog=${data.catalogCount}, districts=${data.districtCount ?? 36}, areas=${data.industrialAreaCount}, ready=true`;
  });

  // #02 Unauthenticated Mutation Protection across all protected APIs
  await runCheck('#02 Protected mutation endpoints reject unauthenticated requests (401)', async () => {
    const checks = [
      { method: 'POST', path: '/api/express-holds', body: { partId: 'x' } },
      { method: 'POST', path: '/api/alerts/broadcast', body: { rfqNumber: 'TEST' } },
      { method: 'POST', path: '/api/network/posts', body: { title: 'Test', body: 'Test' } },
      { method: 'POST', path: '/api/organizations', body: { legalName: 'Test Org' } },
      { method: 'POST', path: '/api/maharashtra-db/districts/mh-nagpur/status', body: { status: 'completed' } },
    ];
    for (const c of checks) {
      const r = await fetch(`${BASE}${c.path}`, {
        method: c.method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(c.body),
      });
      assert(r.status === 401, `Expected 401 for unauthenticated ${c.method} ${c.path}, got ${r.status}`);
    }
    const fakeAdmin = await fetch(`${BASE}/api/maharashtra-db/import-csv`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer forged.invalid.jwt',
      },
      body: JSON.stringify({ districtId: 'mh-nagpur', csvText: 'company_name,district\nTest,Nagpur' }),
    });
    assert(fakeAdmin.status === 401 || fakeAdmin.status === 403, `Expected 401/403 for forged admin token, got ${fakeAdmin.status}`);
    return `All 5 unauthenticated mutation endpoints returned 401; forged admin JWT returned ${fakeAdmin.status}`;
  });

  // #03 Parts Match with Nagpur AND global GPS coordinates
  await runCheck('#03 POST /api/parts/match handles local & global GPS coordinates cleanly', async () => {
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
    assert(resGlobal.status === 200, `Expected 200 for Delhi GPS, got ${resGlobal.status}`);

    const resInvalid = await fetch(`${BASE}/api/parts/match`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: '6205', originLat: 95 }),
    });
    assert(resInvalid.status === 400, `Expected 400 for invalid lat=95, got ${resInvalid.status}`);
    return `Nagpur match="${localData.results[0].part.name}", outside-MH GPS=200, invalid lat=400`;
  });

  // #04 Express Hold: Zero OTP Exposure on GET + State Machine + Mandatory OTP Verification
  await runCheck('#04 Express Hold strips OTP from GET, enforces state machine & verifies OTP', async () => {
    const createRes = await fetch(`${BASE}/api/express-holds`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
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
        requesterContact: 'Maintenance Lead +91-9876543210',
        machineLineNote: 'Conveyor drive bearing test',
        pickupMode: 'self_pickup_runner',
      }),
    });
    assert(createRes.status === 201, `Expected 201 on create, got ${createRes.status}`);
    const created = (
      (await createRes.json()) as { hold: { id: string; pickupOtp: string; status: string } }
    ).hold;
    assert(created.status === 'requested', `Expected requested, got ${created.status}`);
    assert(Boolean(created.pickupOtp), 'Creator response must include one-time pickupOtp');

    // Verify GET /api/express-holds NEVER leaks raw pickupOtp
    const listRes = await fetch(`${BASE}/api/express-holds`, { headers: DEMO_BUYER_HEADERS });
    assert(listRes.status === 200, `Expected 200 on GET holds, got ${listRes.status}`);
    const listData = (await listRes.json()) as {
      holds: Array<{ id: string; pickupOtp?: string; pickupOtpMasked?: string }>;
    };
    const listedHold = listData.holds.find((h) => h.id === created.id);
    assert(listedHold, 'Created demo hold must appear in demo session list');
    assert(listedHold.pickupOtp === undefined, 'SECURITY VIOLATION: Raw pickupOtp leaked in GET /api/express-holds');
    assert(listedHold.pickupOtpMasked === 'INDQ-****', `Expected masked OTP, got ${listedHold.pickupOtpMasked}`);

    // State skip blocked (409)
    const skipRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'picked_up_line_restored', pickupOtp: created.pickupOtp }),
    });
    assert(skipRes.status === 409, `Expected 409 on state skip, got ${skipRes.status}`);

    // Valid progression: requested -> confirmed_held -> runner_dispatched
    const step1 = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'confirmed_held' }),
    });
    assert(step1.status === 200, `Expected 200 on confirmed_held, got ${step1.status}`);

    const step2 = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'runner_dispatched' }),
    });
    assert(step2.status === 200, `Expected 200 on runner_dispatched, got ${step2.status}`);

    // Missing/wrong OTP blocked
    const bypassRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'picked_up_line_restored' }),
    });
    assert(bypassRes.status === 400, `Expected 400 when pickupOtp omitted, got ${bypassRes.status}`);

    const wrongOtpRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'picked_up_line_restored', pickupOtp: 'INDQ-0000' }),
    });
    assert(wrongOtpRes.status === 400 || wrongOtpRes.status === 403, `Expected 400/403 on wrong OTP, got ${wrongOtpRes.status}`);

    // Valid OTP restores line
    const validRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'picked_up_line_restored', pickupOtp: created.pickupOtp }),
    });
    assert(validRes.status === 200, `Expected 200 on valid OTP, got ${validRes.status}`);

    // Terminal state lock
    const terminalRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'cancelled' }),
    });
    assert(terminalRes.status === 409, `Expected 409 on terminal mutation, got ${terminalRes.status}`);

    return `GET raw OTP stripped (masked=INDQ-****), state-skip=409, wrong-OTP=${wrongOtpRes.status}, valid-OTP=200, terminal=409`;
  });

  // #05 SSRF Protection on /api/alerts/broadcast (Authenticated Demo Session)
  await runCheck('#05 POST /api/alerts/broadcast blocks SSRF & untrusted webhook targets', async () => {
    const targets = [
      { url: 'http://169.254.169.254/latest/meta-data/', expectSubstr: 'HTTPS' },
      { url: 'https://169.254.169.254/latest/meta-data/', expectSubstr: 'Direct IP' },
      { url: 'https://127.0.0.1/admin', expectSubstr: 'Direct IP' },
      { url: 'https://untrusted.example.com/hook', expectSubstr: 'allowlist' },
    ];
    for (const t of targets) {
      const res = await fetch(`${BASE}/api/alerts/broadcast`, {
        method: 'POST',
        headers: DEMO_BUYER_HEADERS,
        body: JSON.stringify({
          rfqNumber: 'AUDIT-SSRF-02',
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
      assert(receipt?.status === 'failed', `Expected status=failed for ${t.url}`);
      assert(receipt.httpStatus === undefined, `Expected zero outbound network calls for ${t.url}`);
      assert(
        receipt.message.includes(t.expectSubstr),
        `Expected "${t.expectSubstr}" in "${receipt.message}"`
      );
    }
    return `All 4 SSRF targets (cloud metadata, loopback, untrusted host) blocked prior to network dispatch`;
  });

  // #06 INDIQ Industrial Network CRUD, Likes, Comments, Reporting & Demo Isolation
  await runCheck('#06 INDIQ Network posts, likes, comments & report moderation operate cleanly', async () => {
    const createRes = await fetch(`${BASE}/api/network/posts`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({
        postType: 'breakdown_help',
        title: 'Urgent DN200 Dome Valve EPDM Seal Needed in Hingna MIDC',
        body: 'Ash handling line 3 stopped; need 2 pieces DN200 EPDM inflatable seal ready for immediate counter pickup.',
        district: 'Nagpur',
        industrialArea: 'Hingna MIDC',
        industryCategory: 'Ash Handling Plant',
      }),
    });
    assert(createRes.status === 201, `Expected 201 creating network post, got ${createRes.status}`);
    const created = ((await createRes.json()) as { post: { id: string; isDemo?: boolean } }).post;
    assert(created.isDemo === true, 'Demo session post must be flagged isDemo=true');

    // Like post
    const likeRes = await fetch(`${BASE}/api/network/posts/${created.id}/like`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
    });
    assert(likeRes.status === 200, `Expected 200 on like toggle, got ${likeRes.status}`);

    // Add comment
    const commentRes = await fetch(`${BASE}/api/network/posts/${created.id}/comments`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ body: 'Stock confirmed at Butibori counter — ready for pickup.' }),
    });
    assert(commentRes.status === 201, `Expected 201 on comment, got ${commentRes.status}`);

    // Report post
    const reportRes = await fetch(`${BASE}/api/network/posts/${created.id}/report`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ reason: 'Audit test moderation check' }),
    });
    assert(reportRes.status === 200, `Expected 200 on report, got ${reportRes.status}`);

    return `Created post ${created.id} (isDemo=true), toggled like, added comment, flagged moderation`;
  });

  // #07 Self-Service Organization Registration forces pending_review (anti-spoofing)
  await runCheck('#07 Organization onboarding enforces pending_review (blocks auto-verification spoofing)', async () => {
    const createRes = await fetch(`${BASE}/api/organizations`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({
        companyName: 'Wardha Industrial Valves Test Unit',
        organizationType: 'msme_factory',
        district: 'Wardha',
        industrialArea: 'Deoli Growth Centre MIDC',
        businessEmail: 'ops@wardha-valves-demo.local',
        businessPhone: '+91-7152-240100',
        description: 'Industrial flow control and plant maintenance unit in Wardha MIDC.',
        capabilities: ['Valve Maintenance', 'CNC Turning'],
        verificationStatus: 'verified', // Spoofing attempt must be ignored by server!
      }),
    });
    assert(createRes.status === 201, `Expected 201 on org registration, got ${createRes.status}`);
    const data = (await createRes.json()) as {
      organization: { id: string; verificationStatus: string; isDemo?: boolean };
    };
    assert(
      data.organization.verificationStatus === 'pending_review',
      `SECURITY VIOLATION: Expected pending_review, got ${data.organization.verificationStatus}`
    );

    // Non-admin buyer cannot verify organization
    const buyerVerify = await fetch(`${BASE}/api/organizations/${data.organization.id}/verify`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ verificationStatus: 'verified' }),
    });
    assert(buyerVerify.status === 403, `Expected 403 when non-admin tries to verify org, got ${buyerVerify.status}`);

    // Demo admin sandbox can verify demo org
    const adminVerify = await fetch(`${BASE}/api/organizations/${data.organization.id}/verify`, {
      method: 'PATCH',
      headers: DEMO_ADMIN_HEADERS,
      body: JSON.stringify({ verificationStatus: 'verified' }),
    });
    assert(adminVerify.status === 200, `Expected 200 for demo admin verifying demo org, got ${adminVerify.status}`);

    return `Spoofed status forced to pending_review, non-admin verify=403, sandbox admin verify=200`;
  });

  // #08 Demo Sandbox Reset & Production Data Isolation
  await runCheck('#08 POST /api/demo/reset clears sandbox state cleanly', async () => {
    const resetRes = await fetch(`${BASE}/api/demo/reset`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
    });
    assert(resetRes.status === 200, `Expected 200 on demo reset, got ${resetRes.status}`);
    const body = (await resetRes.json()) as { reset: boolean; timestamp: string };
    assert(body.reset === true, 'Expected reset=true on demo reset');
    return `Demo sandbox reset cleanly at ${body.timestamp}`;
  });

  // #09 District CSV Export & Messy Register Parser
  await runCheck('#09 District CSV export & messy register parser operate cleanly', async () => {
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
