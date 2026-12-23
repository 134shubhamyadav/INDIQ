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

async function acquireDemoHeaders(roleId: string): Promise<Record<string, string>> {
  const res = await fetch(`${BASE}/api/demo/session`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ roleId }),
  });
  assert(res.status === 201, `Failed to issue signed demo session for ${roleId}: HTTP ${res.status}`);
  const data = (await res.json()) as { token: string };
  assert(data.token && data.token.startsWith('indq_demo_'), `Unexpected demo token format for ${roleId}`);
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${data.token}`,
  };
}

async function main() {
  console.log('══════════════════════════════════════════════════════════════════');
  console.log(` INDIQ LIVE API & SECURITY REGRESSION SUITE (${BASE})`);
  console.log('══════════════════════════════════════════════════════════════════');

  // Acquire legitimate server-signed demo tokens
  const DEMO_BUYER_HEADERS = await acquireDemoHeaders('industrial_buyer');
  const DEMO_SUPPLIER_HEADERS = await acquireDemoHeaders('supplier');
  const DEMO_ADMIN_HEADERS = await acquireDemoHeaders('platform_admin_sandbox');

  // #01 Health, Readiness & Security Headers
  await runCheck('#01 Health (/api/health), Readiness (/api/ready) & HTTP security headers', async () => {
    const res = await fetch(`${BASE}/api/health`);
    assert(res.status === 200, `Expected 200, got ${res.status}`);
    assert(!res.headers.get('x-powered-by'), 'Expected x-powered-by header to be disabled');
    assert(res.headers.get('x-content-type-options') === 'nosniff', 'Missing X-Content-Type-Options: nosniff');
    assert(res.headers.get('referrer-policy') === 'strict-origin-when-cross-origin', 'Missing Referrer-Policy header');
    assert(!res.headers.get('x-frame-options'), 'X-Frame-Options must remain omitted for iframe preview compatibility');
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

  // #02 Unauthenticated Mutation Protection & Spoofed Demo Header Rejection
  await runCheck('#02 Protected routes reject unauthenticated calls AND spoofed X-INDIQ-Demo-* headers (401)', async () => {
    const checks = [
      { method: 'POST', path: '/api/express-holds', body: { partId: 'x' } },
      { method: 'POST', path: '/api/alerts/broadcast', body: { rfqNumber: 'TEST' } },
      { method: 'POST', path: '/api/network/posts', body: { title: 'Test', body: 'Test' } },
      { method: 'POST', path: '/api/organizations', body: { legalName: 'Test Org' } },
      { method: 'POST', path: '/api/maharashtra-db/districts/mh-nagpur/status', body: { status: 'completed' } },
      { method: 'POST', path: '/api/demo/reset', body: {} },
      { method: 'GET', path: '/api/procurement/state' },
    ];
    for (const c of checks) {
      const r = await fetch(`${BASE}${c.path}`, {
        method: c.method,
        headers: { 'Content-Type': 'application/json' },
        ...(c.body ? { body: JSON.stringify(c.body) } : {}),
      });
      assert(r.status === 401, `Expected 401 for unauthenticated ${c.method} ${c.path}, got ${r.status}`);
    }

    // Attempt legacy header spoofing with admin sandbox role
    const spoofHeaders = {
      'Content-Type': 'application/json',
      'X-INDIQ-Demo-Session': 'true',
      'X-INDIQ-Demo-Role': 'platform_admin_sandbox',
    };
    const spoofReset = await fetch(`${BASE}/api/demo/reset`, { method: 'POST', headers: spoofHeaders });
    assert(spoofReset.status === 401, `Spoofed demo header must be rejected with 401, got ${spoofReset.status}`);

    const spoofVerify = await fetch(`${BASE}/api/organizations/fake-org/verify`, {
      method: 'PATCH',
      headers: spoofHeaders,
      body: JSON.stringify({ verificationStatus: 'verified' }),
    });
    assert(spoofVerify.status === 401, `Spoofed org verify header must return 401, got ${spoofVerify.status}`);

    // Tampered signed token must return 401
    const tamperedRes = await fetch(`${BASE}/api/procurement/state`, {
      headers: { Authorization: `${DEMO_BUYER_HEADERS.Authorization}X` },
    });
    assert(tamperedRes.status === 401, `Tampered demo token must return 401, got ${tamperedRes.status}`);

    return `All 7 unauthenticated routes=401, spoofed headers=401, tampered token=401`;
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

    const listRes = await fetch(`${BASE}/api/express-holds`, { headers: DEMO_BUYER_HEADERS });
    assert(listRes.status === 200, `Expected 200 on GET holds, got ${listRes.status}`);
    const listData = (await listRes.json()) as {
      holds: Array<{ id: string; pickupOtp?: string; pickupOtpMasked?: string }>;
    };
    const listedHold = listData.holds.find((h) => h.id === created.id);
    assert(listedHold, 'Created demo hold must appear in demo session list');
    assert(listedHold.pickupOtp === undefined, 'Raw pickupOtp leaked in GET /api/express-holds');
    assert(listedHold.pickupOtpMasked === 'INDQ-****', `Expected masked OTP, got ${listedHold.pickupOtpMasked}`);

    const skipRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'picked_up_line_restored', pickupOtp: created.pickupOtp }),
    });
    assert(skipRes.status === 409, `Expected 409 on state skip, got ${skipRes.status}`);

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

    const wrongOtpRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'picked_up_line_restored', pickupOtp: 'INDQ-0000' }),
    });
    assert(wrongOtpRes.status === 400 || wrongOtpRes.status === 403, `Expected 400/403 on wrong OTP, got ${wrongOtpRes.status}`);

    const validRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'picked_up_line_restored', pickupOtp: created.pickupOtp }),
    });
    assert(validRes.status === 200, `Expected 200 on valid OTP, got ${validRes.status}`);

    const terminalRes = await fetch(`${BASE}/api/express-holds/${created.id}`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'cancelled' }),
    });
    assert(terminalRes.status === 409, `Expected 409 on terminal mutation, got ${terminalRes.status}`);

    return `GET raw OTP stripped (masked=INDQ-****), state-skip=409, wrong-OTP=${wrongOtpRes.status}, valid-OTP=200, terminal=409`;
  });

  // #05 Webhook Outbound Destination Validation on /api/alerts/broadcast
  await runCheck('#05 POST /api/alerts/broadcast blocks private/untrusted webhook destinations', async () => {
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
          rfqNumber: 'AUDIT-DEST-02',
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
      assert(receipt.message.includes(t.expectSubstr), `Expected "${t.expectSubstr}" in "${receipt.message}"`);
    }
    return `All 4 untrusted/internal webhook targets blocked prior to outbound request`;
  });

  // #06 Organization Onboarding, PII Masking & Role Enforcement
  await runCheck('#06 Organization onboarding forces pending_review, masks public PII & enforces role boundaries', async () => {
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
        gstin: '27AAACT1234F1Z5',
        description: 'Industrial flow control and plant maintenance unit in Wardha MIDC.',
        capabilities: ['Valve Maintenance', 'CNC Turning'],
        verificationStatus: 'verified',
      }),
    });
    assert(createRes.status === 201, `Expected 201 on org registration, got ${createRes.status}`);
    const data = (await createRes.json()) as { organization: { id: string; verificationStatus: string } };
    assert(data.organization.verificationStatus === 'pending_review', 'Spoofed status must be forced to pending_review');

    // Different demo user (supplier) reading public list must see masked contact details
    const publicListRes = await fetch(`${BASE}/api/organizations`, { headers: DEMO_SUPPLIER_HEADERS });
    assert(publicListRes.status === 200, `Expected 200 listing orgs, got ${publicListRes.status}`);
    const publicList = (await publicListRes.json()) as {
      organizations: Array<{ id: string; businessEmail: string; businessPhone: string; gstin?: string }>;
    };
    const otherView = publicList.organizations.find((o) => o.id === data.organization.id);
    assert(otherView, 'Org should be visible in demo sandbox list');
    assert(otherView.businessEmail.includes('***'), `Expected masked email, got ${otherView.businessEmail}`);
    assert(otherView.businessPhone.includes('***'), `Expected masked phone, got ${otherView.businessPhone}`);

    // Buyer cannot verify organization
    const buyerVerify = await fetch(`${BASE}/api/organizations/${data.organization.id}/verify`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ verificationStatus: 'verified' }),
    });
    assert(buyerVerify.status === 403, `Expected 403 when buyer tries to verify org, got ${buyerVerify.status}`);

    // Admin sandbox can verify demo org
    const adminVerify = await fetch(`${BASE}/api/organizations/${data.organization.id}/verify`, {
      method: 'PATCH',
      headers: DEMO_ADMIN_HEADERS,
      body: JSON.stringify({ verificationStatus: 'verified' }),
    });
    assert(adminVerify.status === 200, `Expected 200 for demo admin verifying demo org, got ${adminVerify.status}`);

    return `pending_review enforced, contact PII masked for non-owners, buyer verify=403, admin sandbox verify=200`;
  });

  // #07 Image Magic-Byte Validation & LineDown Identify API
  await runCheck('#07 LineDown identify extracts specs & rejects invalid image/PDF headers (400)', async () => {
    const fakeImg = Buffer.from('not-a-real-jpeg-file-payload').toString('base64');
    const badImgRes = await fetch(`${BASE}/api/linedown/identify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: fakeImg,
        imageMimeType: 'image/jpeg',
      }),
    });
    assert(badImgRes.status === 400, `Expected 400 on bogus image header, got ${badImgRes.status}`);

    const badMessyRes = await fetch(`${BASE}/api/inventory/parse-messy`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: fakeImg,
        imageMimeType: 'image/jpeg',
      }),
    });
    assert(badMessyRes.status === 400, `Expected 400 on bogus image in parse-messy, got ${badMessyRes.status}`);

    const okRes = await fetch(`${BASE}/api/linedown/identify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        inputText: 'SKF 6205 bearing ID 30mm OD 52mm width 15mm 2RS and ZZ',
        district: 'Kolhapur',
      }),
    });
    assert(okRes.status === 200, `Expected 200 on identify text, got ${okRes.status}`);
    const idData = (await okRes.json()) as {
      profile: { mpn: string | null; conflicts?: Array<{ field: string }> };
    };
    assert(idData.profile.mpn?.includes('6205'), 'Expected 6205 MPN extracted');
    assert((idData.profile.conflicts?.length ?? 0) >= 2, 'Expected contradiction detection on bore & seal');
    return `Bogus image headers rejected=400 on both upload routes; conflicts detected=${idData.profile.conflicts?.length}`;
  });

  // #08 End-to-End Demo Procurement Workflow (Kolhapur 6205-2RSH) + Reset
  await runCheck('#08 End-to-end demo procurement flow: expired quote blocked, RFQ→Quote→Order→Delivered & reset', async () => {
    const resetInit = await fetch(`${BASE}/api/demo/reset`, { method: 'POST', headers: DEMO_BUYER_HEADERS });
    assert(resetInit.status === 200, `Expected 200 on initial demo reset, got ${resetInit.status}`);

    const stateRes = await fetch(`${BASE}/api/procurement/state`, { headers: DEMO_BUYER_HEADERS });
    assert(stateRes.status === 200, `Expected 200 on procurement state, got ${stateRes.status}`);
    const state = (await stateRes.json()) as {
      rfqs: Array<{ id: string }>;
      quotations: Array<{ id: string; validUntil: string; status: string }>;
    };
    assert(state.rfqs.length >= 1 && state.quotations.length >= 3, 'Expected seeded Kolhapur 6205-2RSH demo scenario');

    // Buyer cannot confirm inventory (supplier-only permission)
    const buyerConfirm = await fetch(`${BASE}/api/procurement/inventory/confirm`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({
        partId: 'part-brg-6205-2rs',
        supplierId: 'sup-demo-kolhapur-01',
        supplierName: 'Demo',
        quantity: 10,
        unitPriceInr: 365,
      }),
    });
    assert(buyerConfirm.status === 403, `Expected 403 for buyer confirming inventory, got ${buyerConfirm.status}`);

    // Expired quote must be blocked (409)
    const expQuoteRes = await fetch(`${BASE}/api/procurement/quotations/qte-demo-kol-exp/accept`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
    });
    assert(expQuoteRes.status === 409, `Expected 409 accepting expired quote, got ${expQuoteRes.status}`);

    // Accept valid quote -> creates confirmed order
    const acceptRes = await fetch(`${BASE}/api/procurement/quotations/qte-demo-kol-01/accept`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
    });
    assert(acceptRes.status === 201, `Expected 201 accepting valid quote, got ${acceptRes.status}`);
    const accepted = (await acceptRes.json()) as { order: { id: string; status: string } };
    assert(accepted.order.status === 'confirmed', 'Order must start in confirmed state');

    // Invalid state skip confirmed -> delivered must fail (409)
    const badSkip = await fetch(`${BASE}/api/procurement/orders/${accepted.order.id}/status`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ status: 'delivered' }),
    });
    assert(badSkip.status === 409, `Expected 409 skipping order state, got ${badSkip.status}`);

    // Valid sequential transitions: confirmed -> dispatched -> in_transit -> delivered
    for (const next of ['dispatched', 'in_transit', 'delivered'] as const) {
      const tr = await fetch(`${BASE}/api/procurement/orders/${accepted.order.id}/status`, {
        method: 'PATCH',
        headers: DEMO_SUPPLIER_HEADERS,
        body: JSON.stringify({ status: next }),
      });
      assert(tr.status === 200, `Expected 200 transitioning order to ${next}, got ${tr.status}`);
    }

    // Reset restores clean sandbox state
    const resetFinal = await fetch(`${BASE}/api/demo/reset`, { method: 'POST', headers: DEMO_BUYER_HEADERS });
    assert(resetFinal.status === 200, 'Final demo reset failed');
    return `buyer inventory confirm=403, expired quote=409, state-skip=409, full order lifecycle=200, reset=200`;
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

  // #10 ML Intelligence Governance API: Auth Boundaries, Honest Status & Feedback Isolation
  await runCheck('#10 ML Intelligence API enforces admin boundaries & reports honest status', async () => {
    const unauthOverview = await fetch(`${BASE}/api/ml/overview`);
    assert(unauthOverview.status === 401, `Expected 401 unauthenticated /api/ml/overview, got ${unauthOverview.status}`);

    const buyerOverview = await fetch(`${BASE}/api/ml/overview`, { headers: DEMO_BUYER_HEADERS });
    assert(buyerOverview.status === 403, `Expected 403 buyer /api/ml/overview, got ${buyerOverview.status}`);

    const adminOverview = await fetch(`${BASE}/api/ml/overview`, { headers: DEMO_ADMIN_HEADERS });
    assert(adminOverview.status === 200, `Expected 200 demo admin /api/ml/overview, got ${adminOverview.status}`);
    const ov = (await adminOverview.json()) as {
      overallStatus: string;
      modules: Array<{ module: string; modelWeightsLoaded: boolean }>;
    };
    assert(ov.modules.length === 7, `Expected 7 ML module entries, got ${ov.modules.length}`);
    assert(
      ov.overallStatus === 'awaiting_real_training_data' || ov.overallStatus === 'insufficient_training_data',
      `Expected honest untrained status, got ${ov.overallStatus}`
    );

    // Demo admin sandbox MUST NOT be allowed to trigger production training (requires real Firebase Admin)
    const demoTrain = await fetch(`${BASE}/api/ml/train`, {
      method: 'POST',
      headers: DEMO_ADMIN_HEADERS,
      body: JSON.stringify({ module: 'partdna' }),
    });
    assert(
      demoTrain.status === 401 || demoTrain.status === 403,
      `Expected 401/403 when demo admin calls /api/ml/train, got ${demoTrain.status}`
    );

    // Dataset validation works for demo admin
    const valRes = await fetch(`${BASE}/api/ml/dataset/validate`, {
      method: 'POST',
      headers: DEMO_ADMIN_HEADERS,
      body: JSON.stringify({ module: 'partdna' }),
    });
    assert(valRes.status === 200, `Expected 200 on /api/ml/dataset/validate, got ${valRes.status}`);

    // Unverified/fabricated payloads & client-supplied feature vectors MUST be rejected (400/404)
    const bogusLegacyRes = await fetch(`${BASE}/api/ml/feedback`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({
        module: 'partdna',
        groupId: 'rfq-fabricated-01',
        supplierId: 'sup-fabricated-01',
        outcomeStatus: 'positive',
        features: { deterministic_score_norm: 0.99 },
      }),
    });
    assert(
      bogusLegacyRes.status === 400,
      `Expected 400 rejecting fabricated legacy/feature ML feedback, got ${bogusLegacyRes.status}`
    );

    const bogusEntityRes = await fetch(`${BASE}/api/ml/feedback`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({
        entityType: 'order',
        entityId: 'ord-does-not-exist-999',
        reportedOutcome: 'positive',
      }),
    });
    assert(
      bogusEntityRes.status === 404,
      `Expected 404 rejecting nonexistent entity ID, got ${bogusEntityRes.status}`
    );

    // Real demo workflow: create Service RFQ -> supplier quote -> accept -> record verified service_rfq positive outcome -> dispute
    await fetch(`${BASE}/api/demo/reset`, { method: 'POST', headers: DEMO_BUYER_HEADERS });
    const srfqRes = await fetch(`${BASE}/api/network-ops/rfqs`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({
        module: 'manufacturing',
        buyerOrg: 'Sahyadri Foundry Demo',
        title: 'CNC Flanges Batch Verification Test',
        targetDistrict: 'Pune',
        targetIndustrialArea: 'Bhosari MIDC',
        quantity: 20,
        unit: 'nos',
        urgency: 'standard',
      }),
    });
    assert(srfqRes.status === 201, `Expected 201 creating demo service RFQ, got ${srfqRes.status}`);
    const srfqData = (await srfqRes.json()) as { rfq: { id: string } };

    // Unanswered submitted RFQ cannot be claimed as negative outcome
    const unansweredNeg = await fetch(`${BASE}/api/ml/feedback`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({
        entityType: 'service_rfq',
        entityId: srfqData.rfq.id,
        reportedOutcome: 'negative',
        outcomeReason: 'No quotes received yet',
      }),
    });
    assert(
      unansweredNeg.status === 409,
      `Expected 409 blocking negative claim on unanswered RFQ, got ${unansweredNeg.status}`
    );

    const sqRes = await fetch(`${BASE}/api/network-ops/rfqs/${srfqData.rfq.id}/quotes`, {
      method: 'POST',
      headers: DEMO_SUPPLIER_HEADERS,
      body: JSON.stringify({
        providerId: 'cap-demo-pune-01',
        providerName: 'Precision Tech Pune [DEMO]',
        quotedPriceInr: 28500,
        leadTimeDescription: '4 days',
      }),
    });
    assert(sqRes.status === 201, `Expected 201 creating demo service quote, got ${sqRes.status}`);
    const sqData = (await sqRes.json()) as { quote: { id: string } };

    const acceptSq = await fetch(`${BASE}/api/network-ops/quotes/${sqData.quote.id}/accept`, {
      method: 'PATCH',
      headers: DEMO_BUYER_HEADERS,
    });
    assert(acceptSq.status === 200, `Expected 200 accepting demo service quote, got ${acceptSq.status}`);

    // Now accepted service_rfq can have verified outcome feedback recorded (still quarantined from prod training)
    const fbRes = await fetch(`${BASE}/api/ml/feedback`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({
        entityType: 'service_rfq',
        entityId: srfqData.rfq.id,
        reportedOutcome: 'positive',
      }),
    });
    assert(fbRes.status === 201, `Expected 201 on verified demo /api/ml/feedback, got ${fbRes.status}`);
    const fbData = (await fbRes.json()) as { storedForProductionTraining: boolean; eventId: string };
    assert(fbData.storedForProductionTraining === false, 'Demo feedback must never enter production training');

    // Contradictory overwrite attempt MUST fail with 409
    const dupRes = await fetch(`${BASE}/api/ml/feedback`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({
        entityType: 'service_rfq',
        entityId: srfqData.rfq.id,
        reportedOutcome: 'negative',
        outcomeReason: 'Contradictory claim should be blocked',
      }),
    });
    assert(dupRes.status === 409, `Expected 409 rejecting contradictory outcome overwrite, got ${dupRes.status}`);

    // Dispute endpoint quarantines event cleanly
    const dispRes = await fetch(`${BASE}/api/ml/outcomes/${fbData.eventId}/dispute`, {
      method: 'POST',
      headers: DEMO_BUYER_HEADERS,
      body: JSON.stringify({ reason: 'Tolerance discrepancy noted during inspection' }),
    });
    assert(dispRes.status === 201, `Expected 201 disputing verified outcome, got ${dispRes.status}`);

    // Demo admin MUST NOT be allowed to resolve/correct outcomes in production
    const demoCorrect = await fetch(`${BASE}/api/ml/outcomes/${fbData.eventId}/correct`, {
      method: 'POST',
      headers: DEMO_ADMIN_HEADERS,
      body: JSON.stringify({ outcomeStatus: 'positive', reason: 'Demo admin should be blocked' }),
    });
    assert(
      demoCorrect.status === 401 || demoCorrect.status === 403,
      `Expected 401/403 when demo admin calls /outcomes/:id/correct, got ${demoCorrect.status}`
    );

    await fetch(`${BASE}/api/demo/reset`, { method: 'POST', headers: DEMO_BUYER_HEADERS });

    return `unauth=401, buyer=403, bogusFeedback=400, unknownEntity=404, unansweredNeg=409, conflict=409, dispute=201, demoCorrect=${demoCorrect.status}, demoFeedbackIsolated=true`;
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
