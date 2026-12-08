const base = process.env.BASE_URL || "http://127.0.0.1:3000";
const adminPin = process.env.ADMIN_PIN?.trim();
if (!adminPin) {
  console.error(
    "smoke: set ADMIN_PIN to match the running server (e.g. from .env.local)",
  );
  process.exit(1);
}

const mutationHeaders = {
  "Content-Type": "application/json",
  Origin: base,
  "Sec-Fetch-Site": "same-origin",
};

async function req(path, opts = {}) {
  const method = opts.method || "GET";
  const headers = {
    ...(method !== "GET" ? mutationHeaders : { "Content-Type": "application/json" }),
    ...(opts.headers || {}),
  };
  const res = await fetch(`${base}${path}`, {
    ...opts,
    headers,
  });
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    data = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(data)}`);
  }
  return { res, data, headers: res.headers };
}

function cookieFrom(res) {
  const raw = res.headers.getSetCookie?.() || [];
  return raw.map((c) => c.split(";")[0]).join("; ");
}

const sampleCsv = `姓名,編號,偏好1,偏好2,偏好3,偏好4,偏好5,偏好6
陳小明,01,主席,副主席,秘書,,,
李美華,02,副主席,公關,康樂,,,
王大文,03,秘書,財務,主席,,,
張雅婷,04,財務,秘書,,,,
林志豪,05,康樂,公關,副主席,,,
黃詩涵,06,公關,康樂,,,,
吳俊傑,07,主席,財務,公關,,,
蔡宜君,08,副主席,秘書,,,,
鄭宇軒,09,秘書,康樂,,,,
許欣怡,10,財務,主席,,,,
楊承恩,11,康樂,副主席,,,,
周佳穎,12,公關,秘書,,,,
何俊熙,13,主席,康樂,,,,
羅思穎,14,副主席,財務,,,,
謝明哲,15,秘書,公關,,,,
鄧凱婷,16,財務,康樂,,,,
潘浩然,17,康樂,主席,,,,
葉筱雯,18,公關,副主席,,,,
盧子傑,19,主席,秘書,,,,
蘇佩珊,20,副主席,公關,,,,
姜立衡,21,秘書,主席,,,,
范詠心,22,財務,公關,,,,
徐子安,23,康樂,秘書,,,,
馬心怡,24,公關,財務,,,,
高晨宇,25,副主席,康樂,財務,,,
`;

async function main() {
  console.log("smoke: login");
  const login = await req("/api/admin/login", {
    method: "POST",
    body: JSON.stringify({ pin: adminPin }),
  });
  const cookie = cookieFrom(login.res);
  if (!cookie) throw new Error("no admin cookie");

  console.log("smoke: reset");
  await req("/api/admin/position", {
    method: "POST",
    headers: { Cookie: cookie },
    body: JSON.stringify({ action: "reset", keepClassmates: false }),
  });

  console.log("smoke: import csv (codes issued once)");
  const imported = await req("/api/admin/classmates", {
    method: "POST",
    headers: { Cookie: cookie },
    body: JSON.stringify({ mode: "csv", csv: sampleCsv }),
  });
  if (imported.data.count !== 25) throw new Error("expected 25 classmates");
  if (!Array.isArray(imported.data.issued) || imported.data.issued.length !== 25) {
    throw new Error("expected 25 issued plaintext codes once");
  }
  for (const row of imported.data.issued) {
    if (!row.voteCode || row.voteCode.length < 8) {
      throw new Error(`weak or missing issued code for ${row.name}`);
    }
  }
  const issuedById = new Map(imported.data.issued.map((r) => [r.id, r.voteCode]));

  console.log("smoke: admin state has hashes only");
  const adminState = await req("/api/state", {
    headers: { Cookie: cookie },
  });
  if (!adminState.data.isAdmin) throw new Error("expected admin state");
  if (adminState.data.classmates.some((c) => c.voteCode)) {
    throw new Error("plaintext vote codes must not appear in state");
  }
  if (!adminState.data.classmates.every((c) => c.hasVoteCode)) {
    throw new Error("expected hasVoteCode for all classmates");
  }

  const publicState = await req("/api/state");
  if (publicState.data.classmates.some((c) => c.voteCode || c.hasVoteCode === false && c.voteCode)) {
    throw new Error("vote material leaked to public state");
  }

  console.log("smoke: open chair");
  await req("/api/admin/position", {
    method: "POST",
    headers: { Cookie: cookie },
    body: JSON.stringify({ action: "open", positionKey: "chair" }),
  });

  const state1 = await req("/api/state", { headers: { Cookie: cookie } });
  const nominees = state1.data.nominees;
  console.log(
    "smoke: chair nominees",
    nominees.map((n) => n.name).join(", "),
  );
  if (nominees.length < 2) throw new Error("expected chair nominees");
  const expectedChair = ["陳小明", "吳俊傑", "何俊熙", "盧子傑"];
  for (const name of expectedChair) {
    if (!nominees.some((n) => n.name === name)) {
      throw new Error(`missing nominee ${name}`);
    }
  }

  const voters = state1.data.classmates.slice(0, 20);
  const cand = nominees.slice(0, 2).map((n) => n.id);

  console.log("smoke: voter code login + cast");
  let firstVoterCookie = "";
  for (const v of voters) {
    const voteCode = issuedById.get(v.id);
    if (!voteCode) throw new Error(`missing issued code for ${v.name}`);
    const voterLogin = await req("/api/voter/login", {
      method: "POST",
      body: JSON.stringify({ code: voteCode }),
    });
    const voterCookie = cookieFrom(voterLogin.res);
    if (!voterCookie) throw new Error("no voter cookie");
    if (!firstVoterCookie) firstVoterCookie = voterCookie;

    await req("/api/vote", {
      method: "POST",
      headers: { Cookie: voterCookie },
      body: JSON.stringify({
        positionKey: "chair",
        candidateIds: cand,
      }),
    });
  }

  let spoofBlocked = false;
  try {
    await req("/api/vote", {
      method: "POST",
      body: JSON.stringify({
        classmateId: voters[0].id,
        positionKey: "chair",
        candidateIds: cand,
      }),
    });
  } catch {
    spoofBlocked = true;
  }
  if (!spoofBlocked) throw new Error("vote without voter session should fail");

  let blocked = false;
  try {
    await req("/api/vote", {
      method: "POST",
      headers: { Cookie: firstVoterCookie },
      body: JSON.stringify({
        positionKey: "chair",
        candidateIds: cand,
      }),
    });
  } catch {
    blocked = true;
  }
  if (!blocked) throw new Error("double vote should fail");

  let badCode = false;
  try {
    await req("/api/voter/login", {
      method: "POST",
      body: JSON.stringify({ code: "ZZZZZZZZZZ" }),
    });
  } catch {
    badCode = true;
  }
  if (!badCode) throw new Error("invalid vote code should fail");

  console.log("smoke: close + finalize chair");
  await req("/api/admin/position", {
    method: "POST",
    headers: { Cookie: cookie },
    body: JSON.stringify({ action: "close", positionKey: "chair" }),
  });
  await req("/api/admin/position", {
    method: "POST",
    headers: { Cookie: cookie },
    body: JSON.stringify({ action: "finalize", positionKey: "chair" }),
  });

  console.log("smoke: open vice");
  await req("/api/admin/position", {
    method: "POST",
    headers: { Cookie: cookie },
    body: JSON.stringify({ action: "open", positionKey: "vice" }),
  });

  const state2 = await req("/api/state", { headers: { Cookie: cookie } });
  const electedIds = new Set(state2.data.elected.map((e) => e.classmate_id));
  if (electedIds.size !== 2) throw new Error("expected 2 elected chairs");
  for (const n of state2.data.nominees) {
    if (electedIds.has(n.id)) throw new Error("elected still nominated");
  }
  if (!state2.data.nominees.some((n) => n.name === "李美華")) {
    throw new Error("cascade nominee 李美華 missing for vice");
  }
  const ming = state2.data.classmates.find((c) => c.name === "陳小明");
  if (ming && !electedIds.has(ming.id)) {
    if (!state2.data.nominees.some((n) => n.id === ming.id)) {
      throw new Error("cascade failed for 陳小明 -> vice");
    }
  }

  console.log("smoke: OK");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
