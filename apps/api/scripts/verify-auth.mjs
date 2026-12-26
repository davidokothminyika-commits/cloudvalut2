// End-to-end verification of the Phase 2 auth flows against a running API.
// Usage: node scripts/verify-auth.mjs
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

const BASE = "http://localhost:5000/api/v1";
const MAIL_DIR = path.resolve(process.cwd(), "var/mail");

let passed = 0;
let failed = 0;

function check(name, condition, detail = "") {
  if (condition) {
    passed += 1;
    console.log(`PASS ${name}`);
  } else {
    failed += 1;
    console.log(`FAIL ${name} ${detail}`);
  }
}

class Client {
  constructor() {
    this.cookies = new Map();
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }

  storeCookies(res) {
    const raw = res.headers.getSetCookie?.() ?? [];
    for (const line of raw) {
      const [pair] = line.split(";");
      const idx = pair.indexOf("=");
      const name = pair.slice(0, idx).trim();
      const value = pair.slice(idx + 1).trim();
      if (value === "") this.cookies.delete(name);
      else this.cookies.set(name, value);
    }
  }

  async request(method, urlPath, body, options = {}) {
    const headers = { ...(options.headers ?? {}) };
    const cookie = this.cookieHeader();
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers["Content-Type"] = "application/json";
    if (method !== "GET" && !options.noCsrf) {
      headers["X-CSRF-Token"] = this.cookies.get("cv_csrf") ?? "";
    }
    const res = await fetch(`${BASE}${urlPath}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    this.storeCookies(res);
    const json = await res.json().catch(() => null);
    return { status: res.status, json, headers: res.headers };
  }

  async csrf() {
    const res = await this.request("GET", "/auth/csrf");
    return res;
  }
}

async function latestMailFor(email) {
  const files = await readdir(MAIL_DIR);
  const matches = files.filter((f) => f.endsWith(`-${email.replace(/[^a-zA-Z0-9@._-]/g, "_")}.txt`));
  if (matches.length === 0) return null;
  const text = await readFile(path.join(MAIL_DIR, matches.sort().at(-1)), "utf8");
  const match = text.match(/token=([^\s]+)/);
  return text.includes(email) ? { text, token: match?.[1] ?? null } : null;
}

async function main() {
  const stamp = Date.now();
  const email = `smoke${stamp}@example.com`;
  const username = `smoke${stamp}`;
  const password = "SmokePass123";
  const newPassword = "NewSmokePass456";

  const anon = new Client();
  const ready = await anon.request("GET", "/readyz");
  check("readyz 200 with database up", ready.status === 200 && ready.json?.data?.database === "up", JSON.stringify(ready));

  await anon.csrf();
  const noCsrf = await anon.request("POST", "/auth/register", {}, { noCsrf: true });
  check("state change without CSRF -> 403", noCsrf.status === 403 && noCsrf.json?.code === "CSRF_FAILURE");

  const reg = await anon.request("POST", "/auth/register", {
    fullName: "Smoke Tester",
    username,
    email,
    password,
    confirmPassword: password,
  });
  check("register 201", reg.status === 201, JSON.stringify(reg.json));

  const dup = await anon.request("POST", "/auth/register", {
    fullName: "Smoke Tester",
    username,
    email,
    password,
    confirmPassword: password,
  });
  check("duplicate register 400", dup.status === 400, JSON.stringify(dup.json));

  const mail = await latestMailFor(email);
  check("verification email written with token", mail?.token !== null && mail !== null);

  const user = new Client();
  await user.csrf();
  const earlyLogin = await user.request("POST", "/auth/login", { identifier: email, password });
  check("login before verification -> 403", earlyLogin.status === 403 && earlyLogin.json?.code === "EMAIL_NOT_VERIFIED", JSON.stringify(earlyLogin.json));

  const verify = await anon.request("POST", "/auth/verify-email", { token: mail.token });
  check("verify email 200", verify.status === 200, JSON.stringify(verify.json));

  const verifyAgain = await anon.request("POST", "/auth/verify-email", { token: mail.token });
  check("verification token single use -> 400", verifyAgain.status === 400);

  const login = await user.request("POST", "/auth/login", { identifier: email, password });
  check("login 200 after verification", login.status === 200 && login.json?.data?.email === email, JSON.stringify(login.json));
  check("access/refresh/csrf cookies set", user.cookies.has("cv_access") && user.cookies.has("cv_refresh") && user.cookies.has("cv_csrf"));

  const me = await user.request("GET", "/auth/me");
  check("GET /auth/me 200", me.status === 200 && me.json?.data?.username === username, JSON.stringify(me.json));

  const adminAsUser = await user.request("GET", "/admin/ping");
  check("USER on admin route -> 403 FORBIDDEN", adminAsUser.status === 403 && adminAsUser.json?.code === "FORBIDDEN", JSON.stringify(adminAsUser.json));

  const patch = await user.request("PATCH", "/users/me", { fullName: "Smoke Updated", bio: "hello" });
  check("PATCH /users/me 200", patch.status === 200 && patch.json?.data?.fullName === "Smoke Updated" && patch.json?.data?.bio === "hello", JSON.stringify(patch.json));

  const sessions = await user.request("GET", "/users/me/sessions");
  check("sessions list 200 with current", sessions.status === 200 && sessions.json?.data?.some((s) => s.current === true), JSON.stringify(sessions.json));

  const oldRefresh = user.cookies.get("cv_refresh");
  const refreshed = await user.request("POST", "/auth/refresh");
  check("refresh 200 rotates token", refreshed.status === 200 && user.cookies.get("cv_refresh") !== oldRefresh, JSON.stringify(refreshed.json));

  // Reuse the already-rotated token.
  const reuse = new Client();
  reuse.cookies.set("cv_refresh", oldRefresh);
  reuse.cookies.set("cv_csrf", user.cookies.get("cv_csrf"));
  const reuseRes = await reuse.request("POST", "/auth/refresh");
  check("reuse of rotated refresh -> 401", reuseRes.status === 401, JSON.stringify(reuseRes.json));

  const afterReuse = await user.request("POST", "/auth/refresh");
  check("reuse revokes token family -> 401", afterReuse.status === 401, JSON.stringify(afterReuse.json));

  // Log back in for password reset flow.
  const user2 = new Client();
  await user2.csrf();
  const login2 = await user2.request("POST", "/auth/login", { identifier: username, password });
  check("login with username 200", login2.status === 200, JSON.stringify(login2.json));

  const forgot = await anon.request("POST", "/auth/forgot-password", { email });
  check("forgot-password 200 generic", forgot.status === 200, JSON.stringify(forgot.json));
  const forgotUnknown = await anon.request("POST", "/auth/forgot-password", { email: "nobody@example.com" });
  check("forgot-password unknown email same 200", forgotUnknown.status === 200 && forgotUnknown.json?.message === forgot.json?.message);

  const resetMail = await latestMailFor(email);
  check("reset email token present", resetMail?.token !== null && resetMail !== null);
  const reset = await anon.request("POST", "/auth/reset-password", {
    token: resetMail.token,
    password: newPassword,
    confirmPassword: newPassword,
  });
  check("reset-password 200", reset.status === 200, JSON.stringify(reset.json));

  const resetReuse = await anon.request("POST", "/auth/reset-password", {
    token: resetMail.token,
    password: "AnotherPass789",
    confirmPassword: "AnotherPass789",
  });
  check("reset token single use -> 400", resetReuse.status === 400);

  const oldSession = await user2.request("GET", "/auth/me");
  check("reset revokes old access token -> 401", oldSession.status === 401, JSON.stringify(oldSession.json));

  const user3 = new Client();
  await user3.csrf();
  const oldLogin = await user3.request("POST", "/auth/login", { identifier: email, password });
  check("old password rejected after reset", oldLogin.status === 401 && oldLogin.json?.code === "INVALID_CREDENTIALS", JSON.stringify(oldLogin.json));

  const newLogin = await user3.request("POST", "/auth/login", { identifier: email, password: newPassword });
  check("new password login 200", newLogin.status === 200, JSON.stringify(newLogin.json));

  const logout = await user3.request("POST", "/auth/logout");
  check("logout 200", logout.status === 200);
  const refreshAfterLogout = await user3.request("POST", "/auth/refresh");
  check("refresh after logout -> 401", refreshAfterLogout.status === 401);
  const meAfterLogout = await user3.request("GET", "/auth/me");
  check("me after logout -> 401", meAfterLogout.status === 401);

  // Admin login and role check.
  const admin = new Client();
  await admin.csrf();
  const adminLogin = await admin.request("POST", "/auth/login", {
    identifier: process.env.ADMIN_EMAIL ?? "admin@cloudvault.local",
    password: process.env.ADMIN_PASSWORD ?? "AdminVault2026!",
  });
  check("admin login 200", adminLogin.status === 200 && adminLogin.json?.data?.role === "ADMIN", JSON.stringify(adminLogin.json));
  const adminPing = await admin.request("GET", "/admin/ping");
  check("ADMIN /admin/ping 200", adminPing.status === 200 && adminPing.json?.data?.ok === true, JSON.stringify(adminPing.json));
  const logoutAll = await admin.request("POST", "/auth/logout-all");
  check("logout-all 200", logoutAll.status === 200);
  const adminAfterLogoutAll = await admin.request("GET", "/admin/ping");
  check("logout-all invalidates access token -> 401", adminAfterLogoutAll.status === 401, JSON.stringify(adminAfterLogoutAll.json));

  // Brute-force budget: 5 failures then 429. Run last because the IP budget
  // then blocks every login from this IP for 15 minutes.
  const brute = new Client();
  await brute.csrf();
  let lastStatus = 0;
  let lastCode = "";
  for (let i = 0; i < 6; i += 1) {
    const res = await brute.request("POST", "/auth/login", { identifier: email, password: "WrongPassword1" });
    lastStatus = res.status;
    lastCode = res.json?.code;
  }
  check("6th failed login -> 429 TOO_MANY_ATTEMPTS", lastStatus === 429 && lastCode === "TOO_MANY_ATTEMPTS", `${lastStatus} ${lastCode}`);

  console.log(`\nResult: ${passed} passed, ${failed} failed`);
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
