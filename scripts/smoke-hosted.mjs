const base = process.argv[2] ?? "https://starter.cubid.me";
const issuer = process.env.SMOKE_CUBID_ISSUER ?? "https://id.cubid.me";
const login = process.env.SMOKE_CUBID_LOGIN ?? "https://login.cubid.me";
const prefix = "/api/cubid/siwc";

function check(value, message) {
  if (!value) throw new Error(message);
}

try {
  const origin = new URL(base);
  check(origin.protocol === "https:" && origin.origin === base,
    "Supply a bare HTTPS origin with no path or trailing slash");
  const get = (path, options = {}) => fetch(base + path, {
    ...options, redirect: "manual", signal: AbortSignal.timeout(15000),
  });
  const home = await get("/");
  const html = await home.text();
  check(home.ok && html.includes("Canonical Cubid starter v3") &&
    html.includes("Calls and responses"), "Canonical starter and SIWC panel missing");

  const health = await get(prefix + "/health");
  check(health.ok, "Hosted Login diagnostic route failed");
  const diagnostic = await health.json();
  check(diagnostic.response?.httpStatus === 200 &&
    new URL(diagnostic.request.url).origin === login, "Hosted Login diagnostic mismatch");

  const initial = await get(prefix + "/session");
  check(initial.ok && initial.headers.get("cache-control")?.includes("no-store"), "Session route failed");
  const { authenticated, config } = await initial.json();
  check(authenticated === false && config?.configured === true && config.issuer === issuer &&
    config.clientId && config.redirectUri === base + prefix + "/callback",
  "Unsigned session or exact callback configuration mismatch");
  console.log("Canonical homepage, Login diagnostic and unsigned session: pass");

  let authorization;
  let transaction;
  for (const [query, prompt, maxAge] of [
    ["", null, null],
    ["&prompt=login&max_age=0", "login", "0"],
    ["&prompt=consent", "consent", null],
  ]) {
    const start = await get(prefix + "/start?format=json&return_to=%2F%23siwc" + query);
    check(start.ok && start.headers.get("cache-control")?.includes("no-store"), "Authorization start failed");
    const url = new URL((await start.json()).authorizationUrl);
    const params = url.searchParams;
    check(url.origin === issuer && url.pathname === "/authorize" &&
      params.get("client_id") === config.clientId && params.get("redirect_uri") === config.redirectUri &&
      params.get("response_type") === "code" && params.get("code_challenge_method") === "S256" &&
      params.get("state") && params.get("nonce") && params.get("code_challenge") &&
      params.get("prompt") === prompt && params.get("max_age") === maxAge, "Authorization parameters mismatch");
    const cookies = start.headers.getSetCookie();
    const txn = cookies.find(cookie => cookie.startsWith("cubid_siwc_txn="));
    check(txn && /;\s*Secure/i.test(txn) && /;\s*HttpOnly/i.test(txn), "Transaction cookie not protected");
    if (prompt === null) {
      authorization = url;
      transaction = txn.split(";")[0];
      const trace = cookies.find(cookie => cookie.startsWith("cubid_siwc_trace="));
      check(trace, "Launch trace missing");
      const traced = await get(prefix + "/session", { headers: { cookie: trace.split(";")[0] } });
      check(traced.ok, "Launch trace could not be read");
      const body = await traced.text();
      const entries = JSON.parse(body).trace;
      check(entries?.map(entry => entry.step).join(",") === "discovery,authorization" &&
        ["state", "nonce", "code_challenge"].every(key =>
          entries[1].request?.parameters?.[key] === "[redacted]" && !body.includes(params.get(key))),
      "Launch trace is not ordered and redacted");
    }
  }
  console.log("Normal and forced modes, secure transaction and redacted trace: pass");

  for (const [expected, headers] of [
    ["missing_transaction", {}],
    ["state_mismatch", { cookie: transaction }],
  ]) {
    const failed = await get(prefix + "/callback?code=fixture-invalid&state=fixture-invalid", { headers });
    const location = new URL(failed.headers.get("location") ?? "", base);
    check([302, 303, 307].includes(failed.status) && location.origin === base &&
      location.searchParams.get("siwc_error") === expected &&
      !failed.headers.getSetCookie().some(cookie => /^cubid_siwc_demo_session=[^;]/.test(cookie)),
    "Callback did not fail safely");
  }
  const reset = await get(prefix + "/logout", { method: "POST", headers: { origin: base } });
  check(reset.ok && (await reset.json()).cleared === true, "Starter-only reset failed");

  const accepted = await fetch(authorization, { redirect: "manual", signal: AbortSignal.timeout(15000) });
  const next = new URL(accepted.headers.get("location") ?? "", issuer);
  check([302, 303, 307].includes(accepted.status) && next.origin === login &&
    next.pathname === "/login" && next.searchParams.has("login_challenge"),
  "Issuer did not accept the registered callback and launch hosted Login");
  console.log("Invalid callbacks, starter reset and issuer handoff: pass (no passkey attempted)");
} catch (error) {
  // Do not print fetch errors, response bodies or authorization URLs.
  console.error(error?.constructor === Error ? error.message : "Unexpected hosted response or network failure");
  process.exitCode = 1;
}
