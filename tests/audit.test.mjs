import assert from "node:assert/strict";
import { setImmediate as nextTurn } from "node:timers/promises";
import { test } from "node:test";
import { normalizeEvent } from "../lib/events.js";
import { safePath, safeText } from "../lib/telemetry.js";
import { csv } from "../src/adminApi.js";
import { diagnose } from "../src/diagnostics.js";
import { json, method, mutation } from "../lib/http.js";

test("Les empreintes normalisent les variations et conservent les distinctions utiles", () => {
  const event = (message, endpoint = "/api/articles", frame = "readProduct") => normalizeEvent({
    message, component: "Catalogue", stack: `Erreur\n    at ${frame} (index-abcdefgh.js:1:2)`,
    metadata: { kind: "TypeError", endpoint },
  }, "browser");
  const first = event("Article 42 le 2025-01-12T12:00:00Z", "/api/articles?secret=a");
  assert.equal(first.fingerprint, event("Article 17 le 2026-02-12T11:00:00Z", "/api/articles?secret=b").fingerprint);
  assert.notEqual(first.fingerprint, event(first.message, "/api/autres").fingerprint);
  assert.notEqual(first.fingerprint, event(first.message, "/api/articles", "getCart").fingerprint);
});

test("Les chemins, métadonnées, requêtes et textes sensibles sont nettoyés", () => {
  const event = normalizeEvent({
    source: "server", message: "Échec sur /api/demo?ref=private-value",
    route: "/api/secret/private-value", metadata: { endpoint: "/api/test?session=private-value", payment: "private-value" },
    breadcrumbs: Array.from({ length: 30 }, () => ({
      timestamp: new Date().toISOString(), category: "api.start", message: "Cookie: a=private-value; b=private-value",
      metadata: { endpoint: "/api/test?ref=private-value", body: "private-value" },
    })),
  }, "browser");
  assert.equal(event.source, "browser");
  assert.equal(event.breadcrumbs.length, 24);
  assert.equal(event.metadata.endpoint, "/api/test");
  assert.doesNotMatch(JSON.stringify(event), /private-value/);
  assert.doesNotMatch(safePath("/customer%40example.test?name=private"), /customer|private/);
  assert.doesNotMatch(safeText("GET /?ref=private-value", 200), /private-value/);
  assert.doesNotMatch(safeText("Authorization: Basic private-value", 200), /private-value/);
});

for (const [expected, input] of [
  ["Base de données", { metadata: { kind: "DatabaseError" }, httpStatus: 500 }],
  ["HTTP 500", { httpStatus: 500 }], ["HTTP 404", { httpStatus: 404 }],
  ["Erreur réseau", { metadata: { kind: "NetworkError" } }],
  ["Promesse rejetée", { metadata: { kind: "UnhandledRejection" } }],
  ["TypeError", { metadata: { kind: "TypeError" } }],
  ["ReferenceError", { metadata: { kind: "ReferenceError" } }],
]) {
  test(`Diagnostic ${expected}`, () => {
    const diagnosis = diagnose(normalizeEvent({ message: "Exemple de test", ...input }, "browser"));
    assert.equal(diagnosis.label, expected);
    assert.ok(diagnosis.steps.length >= 3);
    assert.ok(diagnosis.cause && diagnosis.fix && diagnosis.evidence.length);
    assert.doesNotMatch(diagnosis.uncertainty, /%/);
  });
}

test("La protection CSV neutralise les préfixes de formule puis échappe les champs", () => {
  const result = csv([{ message: '=HYPERLINK("test")', component: "a;b", route: "\tcmd" },
    { message: "  +1", component: "＠cmd", route: "ligne\nretour" }]);
  assert.match(result, /"'=HYPERLINK\(""test""\)"/);
  assert.match(result, /"a;b"/);
  assert.match(result, /"'\tcmd"/);
  assert.match(result, /"'  \+1"/);
  assert.match(result, /"'＠cmd"/);
  assert.match(result, /"ligne\nretour"/);
});

function response() {
  return {
    headers: {}, code: 200,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.code = code; return this; },
    json(value) { this.value = value; return this; },
  };
}

test("Garde HTTP, JSON malformé ou surdimensionné, et contrôle des mutations", () => {
  const res = response();
  assert.equal(method({ method: "PUT" }, res, "GET", "POST"), false);
  assert.equal(res.code, 405);
  assert.equal(res.headers.Allow, "GET, POST");
  assert.equal(json({ headers: { "content-type": "text/plain" } }, res), null);
  assert.equal(res.code, 415);
  const headers = { "content-type": "application/json" };
  assert.equal(json({ headers, get body() { throw new SyntaxError(); } }, res), null);
  assert.equal(res.code, 400);
  assert.equal(json({ headers, body: "{}".repeat(30_000) }, res), null);
  assert.equal(res.code, 413);
  assert.equal(mutation({ headers: { "x-sentinelle-action": "1", "sec-fetch-site": "cross-site" } }, res), false);
  assert.equal(res.code, 403);
  assert.equal(mutation({ headers: { "x-sentinelle-action": "1", "sec-fetch-site": "same-origin" } }, res), true);
});

test("Le SDK préserve Response, en-têtes et rejets et exclut les annulations", async (t) => {
  const env = fakeBrowser(t);
  const sdk = await import("../src/logger.js?test=fetch");
  const reports = [];
  const onReport = (entry) => reports.push(entry);
  for (const input of ["/api/test?token=raw", new URL("https://example.test/api/test"),
    new Request("https://example.test/api/test", { headers: { "x-caller": "request" } })]) {
    const expected = new Response("corps intact", { status: 500 });
    const options = { onReport, transport: async (actual, init) => {
      assert.equal(actual, input);
      assert.equal(init.headers.get("x-caller"), typeof input === "string" ? "init" : input instanceof Request ? "request" : null);
      assert.match(init.headers.get("x-trace-id"), /^TR-/);
      return expected;
    } };
    const result = await sdk.monitoredFetch(input, typeof input === "string" ? { headers: { "x-caller": "init" } } : undefined, options);
    assert.equal(result, expected);
    assert.equal(await result.text(), "corps intact");
  }
  const failure = new Error("hors ligne");
  await assert.rejects(() => sdk.monitoredFetch("/api/test", {}, { onReport, transport: async () => { throw failure; } }),
    (error) => error === failure);
  assert.equal(reports.length, 4);
  const abort = new DOMException("annulé", "AbortError");
  await assert.rejects(() => sdk.monitoredFetch("/api/test", {}, { onReport, transport: async () => { throw abort; } }),
    (error) => error === abort);
  await sdk.monitoredFetch("/api/test", {}, { onReport, transport: async () => new Response("", { status: 404 }) });
  assert.equal(reports.length, 4);
  await sdk.monitoredFetch("/api/log", {}, { onReport });
  assert.equal(reports.length, 4);
  assert.equal(env.calls[0].input, "/api/log");
});

test("Le SDK maintient un seul jeu d’écouteurs et leur ancienne fermeture est sans effet après réinstallation", async (t) => {
  const env = fakeBrowser(t);
  const { installHandlers } = await import("../src/logger.js?test=handlers");
  const first = installHandlers();
  assert.equal(installHandlers(), first);
  first();
  const second = installHandlers();
  first();
  assert.equal(installHandlers(), second);
  const fire = (name, error) => env.page.dispatchEvent(Object.assign(new Event(name), { reason: error }));
  const error = new Error("rejet de test");
  fire("unhandledrejection", error);
  fire("unhandledrejection", error);
  second();
  fire("unhandledrejection", new Error("Après fermeture"));
  await tick(t, 1);
  assert.equal(env.calls.length, 1);
  assert.equal(JSON.parse(env.calls[0].init.body).message, "rejet de test");
});

test("La file de collecte est bornée à vingt rapports en attente", async (t) => {
  fakeBrowser(t);
  const { log } = await import("../src/logger.js?test=limit");
  const items = Array.from({ length: 23 }, () => log("ERROR", "essai", "incident"));
  assert.equal(items.filter((item) => item.getSnapshot().state === "sending").length, 20);
  assert.equal(items.filter((item) => item.getSnapshot().state === "failed").length, 3);
});

test("Les tentatives de livraison conservent l’ID et les breadcrumbs ne captent pas la requête brute", async (t) => {
  const env = fakeBrowser(t);
  env.reply = () => env.calls.length < 3 ? new Response("", { status: 503 }) : receipt();
  const { breadcrumb, log } = await import("../src/logger.js?test=retry");
  for (let i = 0; i < 28; i++) breadcrumb("operation", "Action publique", {
    endpoint: "/api/articles?jwt=private-value", text: "private-value",
  });
  const report = log("ERROR", "essai", "incident");
  await tick(t, 1);
  assert.equal(report.getSnapshot().state, "retrying");
  await tick(t, 3000);
  await tick(t, 5000);
  assert.equal(report.getSnapshot().state, "sent");
  assert.equal(env.calls.length, 3);
  for (const { init } of env.calls) {
    const event = JSON.parse(init.body);
    assert.equal(event.id, report.id);
    assert.equal(event.breadcrumbs.length, 24);
    assert.doesNotMatch(init.body, /private-value/);
  }
});

function receipt() {
  return new Response(JSON.stringify({ ok: true, reference: "ERR-1234567890ABCDEF" }), { status: 201 });
}

function fakeBrowser(t) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const page = new EventTarget();
  const location = new URL("https://example.test/");
  const state = { page, calls: [], reply: receipt };
  Object.assign(page, { location, fetch: async (input, init) => {
    state.calls.push({ input, init });
    return state.reply(input, init);
  } });
  const globals = { window: page, document: { baseURI: location.href }, location };
  Object.assign(globalThis, globals);
  t.after(() => {
    for (const name of Object.keys(globals)) delete globalThis[name];
  });
  return state;
}

async function tick(t, duration) {
  t.mock.timers.tick(duration);
  await nextTurn();
}

test("Le cookie de production est Secure, HttpOnly et Strict, et une session expirée est rejetée", async (t) => {
  const { admin, login, validKey } = await import("../lib/auth.js");
  const { createHmac, randomUUID } = await import("node:crypto");
  const names = ["VERCEL_ENV", "ADMIN_KEY", "SESSION_SECRET"];
  const original = Object.fromEntries(names.map((name) => [name, process.env[name]]));
  t.after(() => {
    for (const name of names) {
      if (original[name] === undefined) delete process.env[name];
      else process.env[name] = original[name];
    }
  });
  process.env.VERCEL_ENV = "production";
  process.env.ADMIN_KEY = randomUUID();
  process.env.SESSION_SECRET = randomUUID();
  assert.equal(validKey(process.env.ADMIN_KEY), true);
  assert.equal(validKey(process.env.ADMIN_KEY.slice(1)), false);
  const res = response();
  login(res);
  for (const attribute of ["HttpOnly", "SameSite=Strict", "Secure", "Max-Age=28800"]) {
    assert.ok(res.headers["Set-Cookie"].includes("; " + attribute));
  }
  const payload = `${randomUUID()}.${Math.floor(Date.now() / 1000) - 1}`;
  const sign = createHmac("sha256", process.env.SESSION_SECRET).update("sentinelle:" + payload).digest("base64url");
  assert.equal(await admin({ headers: { cookie: `sentinelle_admin=${payload}.${sign}` } }, res), false);
  assert.equal(res.code, 401);
});

test("Une boundary déduplique le rejeu React sans masquer une autre origine", async (t) => {
  const env = fakeBrowser(t);
  const sdk = await import("../src/logger.js?test=boundary-replay");
  const cleanup = sdk.installHandlers();
  const makeError = (line) => Object.assign(new TypeError("Propriété absente"), {
    stack: `TypeError: Propriété absente\n    at Panier (App.jsx:${line}:4)`,
  });
  const dispatch = (error) => env.page.dispatchEvent(Object.assign(new Event("error"), { error, message: error.message }));
  dispatch(makeError(5));
  dispatch(makeError(5));
  dispatch(makeError(8));
  sdk.markBoundaryError(makeError(5));
  await tick(t, 1);
  await tick(t, 1);
  assert.equal(env.calls.length, 1);
  assert.match(JSON.parse(env.calls[0].init.body).stack, /App\.jsx:8:4/);
  cleanup();
});
