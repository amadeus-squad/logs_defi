import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { createConnection } from "node:net";
import { mkdir, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

const { chromium } = await import(process.env.SENTINELLE_PLAYWRIGHT || "playwright");
const screenshots = process.env.SENTINELLE_SCREENSHOTS || join(tmpdir(), "sentinelle-audit");
await mkdir(screenshots, { recursive: true });
let passes = 0;
function passed(name) { console.log(`OK ${++passes} — ${name}`); }


const repo = pathToFileURL(process.cwd() + "/");
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const redisProbe = createServer().listen(0, "127.0.0.1");
await new Promise((resolve) => redisProbe.once("listening", resolve));
const redisPort = redisProbe.address().port;
await new Promise((resolve) => redisProbe.close(resolve));
const redisProcess = spawn(process.env.SENTINELLE_REDIS || "redis-server", [
  "--bind", "127.0.0.1", "--port", String(redisPort), "--save", "", "--appendonly", "no",
], { stdio: ["ignore", "ignore", "inherit"] });
let redisStartError;
redisProcess.on("error", (error) => { redisStartError = error; });
const redisErrors = (message) => new Error(message);
const resp = (command) => "*" + command.length + "\r\n" + command.map((arg) =>
  "$" + Buffer.byteLength(String(arg)) + "\r\n" + arg + "\r\n").join("");
function parse(buffer, offset) {
  const end = buffer.indexOf("\r\n", offset);
  if (end < 0 || offset === end) return null;
  const type = String.fromCharCode(buffer[offset]);
  const string = buffer.toString("utf8", offset + 1, end);
  const next = end + 2;
  if (type === "+") return [string, next];
  if (type === "-") return [redisErrors(string), next];
  if (type === ":") return [Number(string), next];
  if (string === "-1") return [null, next];
  if (type === "$") {
    const finish = next + Number(string);
    if (buffer.length < finish + 2) return null;
    return [buffer.toString("utf8", next, finish), finish + 2];
  }
  if (type !== "*") throw new Error("Type RESP inattendu " + type);
  const array = [];
  let after = next;
  for (let index = 0; index < Number(string); index++) {
    const entry = parse(buffer, after);
    if (!entry) return null;
    array.push(entry[0]);
    after = entry[1];
  }
  return [array, after];
}
function command(commands) {
  return new Promise((resolve, reject) => {
    const socket = createConnection(redisPort, "127.0.0.1");
    let buffer = Buffer.alloc(0);
    let offset = 0;
    const results = [];
    socket.on("error", reject);
    socket.on("connect", () => socket.write(commands.map(resp).join("")));
    socket.on("data", (chunk) => {
      buffer = Buffer.concat([buffer, chunk]);
      while (results.length < commands.length) {
        const entry = parse(buffer, offset);
        if (!entry) return;
        results.push(entry[0]);
        offset = entry[1];
      }
      socket.end();
      resolve(results);
    });
  });
}

const encode = (item) => Array.isArray(item) ? item.map(encode) :
  typeof item === "string" && item !== "OK" ? Buffer.from(item).toString("base64") : item;
let storageAvailable = true;
let vite;
const server = createServer(async (req, res) => {
  const url = new URL(req.url, "http://127.0.0.1");
  const json = (body) => { res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify(body)); };
  try {
    if (url.pathname.startsWith("/redis")) {
      if (!storageAvailable) {
        res.statusCode = 503;
        return json({ error: "Stockage isolé en panne" });
      }
      const payload = JSON.parse(await readBody(req));
      const mode = url.pathname.split("/")[2];
      const output = mode === "multi-exec" ? (await command([["MULTI"], ...payload, ["EXEC"]])).at(-1) :
        await command(mode === "pipeline" ? payload : [payload]);
      const format = (result) => result instanceof Error ? { error: result.message } :
        { result: req.headers["upstash-encoding"] === "base64" ? encode(result) : result };
      return json(mode ? output.map(format) : format(output[0]));
    }
    if (url.pathname.startsWith("/api/")) {
      req.query = Object.fromEntries(url.searchParams);
      req.body = await readBody(req);
      res.status = (code) => { res.statusCode = code; return res; };
      res.json = json;
      const { default: handler } = await import(new URL("." + url.pathname + ".js", repo));
      await handler(req, res);
      return;
    }
    if (vite) return vite.middlewares(req, res);
    const asset = /^\/(?:assets|sillage)\/[\w.-]+$/.test(url.pathname);
    const types = { css: "text/css", js: "application/javascript", webp: "image/webp", woff2: "font/woff2" };
    res.setHeader("Content-Type", asset ? types[url.pathname.split(".").at(-1)] || "application/octet-stream" : "text/html");
    res.end(await readFile(new URL(asset ? "dist" + url.pathname : "dist/index.html", repo)));
  } catch (err) {
    console.error(err);
    res.statusCode = 500;
    return json({ error: "Erreur du banc de test" });
  }
});
async function readBody(req) {
  let body = "";
  for await (const chunk of req) body += chunk;
  return body;
}

let browser;
try {
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const base = "http://127.0.0.1:" + server.address().port;
  for (const name of ["KV_REST_API_URL", "KV_REST_API_TOKEN", "DISCORD_WEBHOOK_URL", "DISCORD_LEVELS",
    "PUBLIC_APP_URL", "ALERT_THRESHOLD", "DEMO_MODE", "VERCEL", "VERCEL_ENV"]) delete process.env[name];
  process.env.UPSTASH_REDIS_REST_URL = base + "/redis";
  process.env.UPSTASH_REDIS_REST_TOKEN = "local-test";
  process.env.ADMIN_KEY = "local-test-admin";
  process.env.SESSION_SECRET = "local-test-only-separate-signing-secret";
  process.env.NODE_ENV = "development";
  for (let i = 0; i < 50; i++) {
    if (redisStartError) throw redisStartError;
    try { if ((await command([["PING"]]))[0] === "PONG") break; } catch {}
    if (i === 49) throw new Error("Redis indisponible dans le banc de test");
    await wait(100);
  }
  assert.equal((await fetch(base + "/api/health")).status, 200);
  assert.equal((await fetch(base + "/api/incidents")).status, 401);
  const farPast = "2024-01-02T10:15:00.000Z";
  passed("Santé et accès non autorisé");
  await command([["LPUSH", "logs", JSON.stringify({ id: "abc123", ts: farPast, source: "client",
    component: "historique", message: "Événement ancien", level: "WARNING" })]]);
  browser = await chromium.launch({ executablePath: process.env.SENTINELLE_CHROMIUM,
    headless: true, args: ["--no-sandbox"] });
  const context = await browser.newContext({ viewport: { width: 1400, height: 920 }, permissions: ["clipboard-read", "clipboard-write"] });
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(base);
  await page.waitForFunction(() => document.querySelector(".hero-photo")?.naturalWidth > 0);
  await page.getByRole("button", { name: "Ajouter au panier" }).first().click();
  await page.getByRole("switch", { name: "Mode simulation" }).check();
  await page.getByRole("button", { name: /Consulter mon panier/ }).click();
  const cartReport = page.getByRole("region", { name: "Le panier a rencontré une erreur." });
  await cartReport.getByText("Rapport transmis.").waitFor();
  const cartRef = await cartReport.locator("code").innerText();
  await cartReport.getByRole("button", { name: "Copier la référence" }).click();
  assert.equal(await page.evaluate(() => navigator.clipboard.readText()), cartRef);
  await cartReport.getByRole("button", { name: "Réessayer" }).click();
  assert.equal(await page.locator("output").innerText(), "1");
  await page.getByRole("button", { name: "Valider ma commande" }).click();
  const checkout = page.getByRole("region", { name: "La commande n’a pas pu être validée." });
  await checkout.getByText("Rapport transmis.").waitFor();
  const checkoutRef = await checkout.locator("code").innerText();

  for (const [button, title] of [
    ["Actualiser mes produits", "Le catalogue n’a pas pu être actualisé."],
    ["Charger mon profil", "Le profil est temporairement inaccessible."],
    ["Consulter une ressource indisponible", "Cette ressource est indisponible."],
  ]) {
    await page.getByRole("button", { name: button }).click();
    await page.getByRole("region", { name: title }).getByText("Rapport transmis.").waitFor();
  }
  await page.screenshot({ path: join(screenshots, "recuperation-boutique.png"), fullPage: true });

  passed("Cinq déclencheurs et récupération du panier");
  await page.goto(base + "/admin?reference=" + cartRef);
  await page.getByLabel("Clé d’administration").fill("wrong");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.getByText("Clé d’administration incorrecte.").waitFor();
  await page.getByLabel("Clé d’administration").fill(process.env.ADMIN_KEY);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await page.getByRole("button", { name: cartRef, exact: true }).click();
  const detail = page.getByRole("dialog");
  await detail.getByRole("button", { name: "Stack trace" }).click();
  await detail.getByText("Pile des composants React").waitFor();
  await detail.getByRole("button", { name: "Diagnostic", exact: true }).click();
  await detail.getByText("Cause probable", { exact: true }).waitFor();
  const step = detail.getByRole("checkbox").first();
  await step.check();
  await detail.getByText("Modification enregistrée.").waitFor();
  await detail.getByLabel("Note d’investigation ou de résolution").fill("Correctif vérifié");
  await detail.getByRole("button", { name: "Marquer comme résolu" }).click();
  await detail.getByText("Résolu", { exact: true }).first().waitFor();
  await page.keyboard.press("Escape");
  await page.getByRole("heading", { name: "Événements" }).waitFor();

  const cookie = (await context.cookies()).find((item) => item.name === "sentinelle_admin");
  assert.equal(cookie.httpOnly, true);
  assert.equal(cookie.sameSite, "Strict");
  assert.ok(cookie.expires > Date.now() / 1000 + 7 * 3600);
  const storedValues = await page.evaluate(() => [...Object.values(localStorage), ...Object.values(sessionStorage)]);
  assert.equal(storedValues.some((value) => value.includes("local-test-admin")), false);
  const headers = { cookie: cookie.name + "=" + cookie.value };
  const call = async (path, options = {}) => {
    const response = await fetch(base + path, { ...options, headers: { ...headers, ...options.headers } });
    return [response.status, await response.json()];
  };
  const [lookupStatus, cartResult] = await call("/api/logs?q=" + cartRef);
  assert.equal(lookupStatus, 200);
  const [original] = cartResult.events;
  const full = await call("/api/logs", {
    method: "POST", headers: { "Content-Type": "application/json", "x-sentinelle-action": "1" },
    body: JSON.stringify({ ids: [original.id] }),
  });
  assert.equal(full[0], 200);
  assert.equal(full[1].events[0].componentStack, original.componentStack);
  assert.equal(original.component, "Panier");
  assert.match(original.componentStack, /\bat\b/);
  passed("Connexion, référence exacte, piles et résolution");
  const [checkoutEvent] = (await call("/api/logs?q=" + checkoutRef))[1].events;
  assert.equal(checkoutEvent.httpStatus, 500);
  const trace = (await call("/api/logs?q=" + checkoutEvent.traceId))[1].events;
  assert.equal(trace.length, 2);
  assert.ok(trace.some((event) => event.source === "server" && event.level === "CRITICAL"));
  const all = (await call("/api/logs"))[1].events;
  assert.equal(all.filter((event) => event.environment !== "historique").length, 6);
  assert.ok(all.some((event) => event.level === "WARNING" && event.httpStatus === 404));
  assert.ok(all.some((event) => event.metadata.kind === "NetworkError" && event.traceId));
  assert.ok(all.some((event) => event.metadata.kind === "UnhandledRejection"));
  assert.ok(all.some((event) => event.reference === "ERR-ABC123"));
  passed("Six rapports, traces, avertissement et données historiques");
  const request = (event) => ({ method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(event) });
  const duplicate = await call("/api/log", request(original));
  assert.equal(duplicate[0], 200);
  let incident = (await call("/api/incident?id=" + original.incidentId))[1].incident;
  assert.equal(incident.status, "RESOLVED");
  assert.equal(incident.checklist["0"], true);
  assert.equal(incident.resolutionNote, "Correctif vérifié");
  assert.equal((await call("/api/incident?id=" + original.incidentId, {
    method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "REOPENED" }),
  }))[0], 403);
  assert.equal((await call("/api/log", request({ ...original, id: randomUUID() })))[0], 201);
  incident = (await call("/api/incident?id=" + original.incidentId))[1].incident;
  assert.equal(incident.status, "RESOLVED");
  const recurrence = await call("/api/log", request({ ...original, id: randomUUID(), timestamp: new Date().toISOString(), source: "server" }));
  assert.equal(recurrence[0], 201);
  incident = (await call("/api/incident?id=" + original.incidentId))[1].incident;
  assert.equal(incident.status, "REOPENED");
  assert.equal(incident.reopenCount, 1);
  const patch = (body) => call("/api/incident?id=" + original.incidentId, {
    method: "PATCH", headers: { "Content-Type": "application/json", "x-sentinelle-action": "1" }, body: JSON.stringify(body),
  });
  assert.equal((await patch({ status: "INVESTIGATING", note: "Reproduction de contrôle" }))[0], 200);
  assert.equal((await patch({ status: "RESOLVED", note: "Vérification terminée" }))[0], 200);
  assert.equal((await patch({ status: "REOPENED", note: "Réouverture manuelle" }))[0], 200);
  const history = (await call("/api/incident?id=" + original.incidentId))[1].incident;
  assert.equal(history.reopenCount, 2);
  assert.deepEqual(history.history.slice(0, 4).map((action) => action.status),
    ["REOPENED", "RESOLVED", "INVESTIGATING", "REOPENED"]);


  passed("Checklist, résolution et réouverture, exclusion des doublons et événements anciens");
  await page.getByRole("button", { name: "Vue d’ensemble" }).click();
  await page.getByRole("heading", { name: "Activité des événements" }).waitFor();
  await page.getByText("2 nouveaux événements", { exact: true }).waitFor({ timeout: 14000 });
  await page.getByLabel("Thème", { exact: true }).selectOption("dark");
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark");
  await page.screenshot({ path: join(screenshots, "vue-ensemble-direct.png"), fullPage: true });
  await page.getByRole("button", { name: "Événements", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter CSV" }).click();
  await page.getByLabel("Recherche globale").fill("xxxxx aucun résultat");
  await page.getByRole("heading", { name: "Aucun résultat" }).waitFor();
  await page.getByRole("button", { name: "Effacer les filtres" }).click();
  assert.match((await download).suggestedFilename(), /\.csv$/);
  const complete = page.waitForEvent("download");
  await page.getByRole("button", { name: "Exporter les rapports complets" }).click();
  const exported = JSON.parse(await readFile(await (await complete).path(), "utf8"));
  assert.ok(exported.some((event) => event.id === original.id && event.componentStack));
  passed("Surveillance en direct, filtres, CSV et rapports complets");
  await page.getByRole("button", { name: "Alertes" }).click();
  await page.getByText("Aucune tentative de livraison enregistrée.").waitFor();
  await page.getByRole("button", { name: "Paramètres" }).click();
  await page.getByLabel("Intervalle de surveillance").selectOption("15");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "Vue d’ensemble" }).click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await page.screenshot({ path: join(screenshots, "navigation-mobile.png"), fullPage: true });
  await captureMatrix(page, base, cartRef);
  passed("Matrice visuelle des cinq vues, connexion, boutique et fiche, deux thèmes et trois largeurs");
  await verifyDashboard(page, base, call, original, checkoutEvent);
  passed("Indicateurs et plages UTC, recherches, filtres et pagination sur données Redis");
  await verifyDetails(page, base, original, checkoutEvent);
  passed("Huit rubriques de la fiche, navigation clavier, copie et exports individuels");
  await verifyPolling(page, base);
  passed("Scrutation sans chevauchement et pause dans un onglet masqué");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Menu", exact: true }).click();
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await page.getByLabel("Clé d’administration").waitFor();
  assert.equal((await call("/api/auth/session"))[0], 401);
  assert.equal(errors.filter((error) => !/prix|Actualisation/.test(error)).length, 0, errors.join("\n"));

  passed("Déconnexion et révocation du cookie");
  await verifyRecovery(page, base);
  passed("Panne réelle du stockage de test, tentatives non récursives et renvoi après rétablissement");

  assert.equal((await call("/api/log", { method: "PUT" }))[0], 405);
  assert.equal((await call("/api/log", { method: "POST", body: "texte" }))[0], 415);
  assert.equal((await call("/api/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{" }))[0], 400);
  assert.equal((await call("/api/log", { method: "POST", headers: { "Content-Type": "application/json" }, body: "x".repeat(25_000) }))[0], 413);
  assert.equal((await call("/api/boom"))[0], 400);
  process.env.DEMO_MODE = "false";
  assert.equal((await call("/api/boom"))[0], 404);
  delete process.env.DEMO_MODE;
  const demoHeaders = () => ({ "x-trace-id": "TR-" + randomUUID(), "x-sentinelle-demo": "1" });
  await assertRate(16, () => call("/api/boom", { headers: demoHeaders() }));
  await assertRate(91, () => call("/api/log", request({ ...original, timestamp: new Date().toISOString() })));
  await assertRate(9, () => call("/api/auth/login", {
    method: "POST", headers: { "x-sentinelle-action": "1", "Content-Type": "application/json" }, body: JSON.stringify({ key: "invalide" }),
  }));
  passed("Gardes API et limites de débit connexion, ingestion, simulation");

  const { normalizeEvent, RETENTION } = await import(new URL("lib/events.js", repo));
  const { save, snapshot, findReference } = await import(new URL("lib/storage.js", repo));
  assert.equal(normalizeEvent({
    component: "test", message: "authorization: Basic dXNlcjpwYXNz token=needle admin@example.org",
    route: "/api/exemple?token=needle", stack: "at demo (https://local.test/src/App.jsx:10:15)",
  }, "browser").message, "[donnée masquée]");

  const nativeFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, options) => {
    if (String(url).startsWith("https://discord.com/")) {
      calls.push(JSON.parse(options.body));
      if (calls.length === 1) return new Response(null, { status: 503 });
      return new Promise((resolve, reject) => {
        options.signal.addEventListener("abort", () => reject(options.signal.reason), { once: true });
      });
    }
    return nativeFetch(url, options);
  };
  process.env.DISCORD_WEBHOOK_URL = "https://discord.com/api/webhooks/test-secret/test-secret";
  process.env.PUBLIC_APP_URL = "https://example.test";
  const { notify } = await import(new URL("lib/alerts.js", repo));
  const alertEvent = normalizeEvent({ component: "test-alerte", message: "@everyone", level: "CRITICAL" }, "browser");
  await Promise.all([notify(alertEvent, "nouveau"), notify(alertEvent, "nouveau")]);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].allowed_mentions.parse, []);
  assert.match(calls[0].content, /example\.test\/admin\?reference=ERR-/);
  const { redis, key } = await import(new URL("lib/redis.js", repo));
  assert.equal((await redis().lrange(key("alerts"), 0, 0))[0].status, "failed");
  const { default: ingest } = await import(new URL("api/log.js", repo));
  process.env.VERCEL = "1";
  const timedEvent = normalizeEvent({ component: "test-delai", message: "Transmission expirée", level: "ERROR" }, "browser");
  const delivery = await (async () => {
    let statusCode;
    const res = { setHeader() {}, status(code) { statusCode = code; return this; }, json() { return statusCode; } };
    await ingest({ method: "POST", headers: { "content-type": "application/json", "x-vercel-forwarded-for": "192.0.2.25" },
      body: timedEvent }, res);
    return statusCode;
  })();
  delete process.env.VERCEL;
  assert.equal(delivery, 201);
  assert.equal(calls.length, 2);
  assert.equal((await redis().lrange(key("alerts"), 0, 0))[0].status, "failed");
  assert.equal((await findReference(timedEvent.reference)).id, timedEvent.id);
  globalThis.fetch = nativeFetch;
  passed("Discord simulé, cooldown, délai, mentions et stockage malgré un échec");
  const firstId = "12345678-aaaa-4aaa-8888-1234567890ab";
  const secondId = "12345678-aaaa-4aaa-8888-aabbccddeeff";
  const first = normalizeEvent({ id: firstId, component: "retenu", message: "Événement A" }, "browser");
  const second = normalizeEvent({ id: secondId, component: "retenu", message: "Événement B" }, "browser");
  const collided = await Promise.all([save(first), save(second), save(first)]);
  assert.notEqual(first.reference, second.reference);
  assert.equal(collided.filter((result) => result.state === "inserted").length, 2);
  assert.equal((await findReference(first.reference)).id, firstId);
  for (let index = 0; index < RETENTION; index += 25) {
    await Promise.all(Array.from({ length: 25 }, () => save(normalizeEvent({ component: "rotation", message: "Volume de test" }, "browser"))));
  }
  const final = await snapshot();
  assert.equal(final.events.length, RETENTION);
  assert.equal(await findReference(first.reference), null);
  assert.equal((await save(first)).state, "expired");
  assert.equal((await command([["LLEN", "logs"]]))[0], 1);
  assert.equal(final.incidents.length, 1);
  passed("Collision, concurrence, rotation, index et conservation de la liste historique");
  await verifyDevelopment(browser, base);
  passed("Vite développement et HMR, une seule collecte après erreur de rendu");
  console.log(`Bilan : ${passes} vérifications réussies, 0 échec. Captures : ${screenshots}`);
} catch (error) {
  console.error(`Bilan interrompu : ${passes} vérifications réussies, 1 échec.`);
  throw error;
} finally {
  await browser?.close();
  await vite?.close();
  server.close();
  redisProcess.kill();
}


async function captureMatrix(page, base, reference) {
  const guest = await page.context().browser().newContext({ reducedMotion: "reduce" });
  const guestPage = await guest.newPage();
  const pages = [["overview", "Vue d’ensemble"], ["incidents", "Incidents"], ["events", "Événements"],
    ["alerts", "Alertes"], ["settings", "Paramètres"]];
  try {
    for (const width of [375, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await guestPage.setViewportSize({ width, height: 900 });
      for (const theme of ["light", "dark"]) {
        for (const [name, route] of [["boutique", "/"], ["connexion", "/admin"]]) {
          await guestPage.goto(base + route);
          await guestPage.evaluate((value) => localStorage.setItem("sentinelle:theme", value), theme);
          await guestPage.reload();
          await screenshot(guestPage, name, width, theme);
        }
        await page.goto(base + "/admin");
        await page.evaluate((value) => localStorage.setItem("sentinelle:theme", value), theme);
        await page.reload();
        await page.getByRole("heading", { name: "Activité des événements" }).waitFor();
        const contrast = await page.evaluate(() => {
          const styles = getComputedStyle(document.documentElement);
          const lum = (name) => {
            let hex = styles.getPropertyValue(name).trim().slice(1);
            if (hex.length === 3) hex = hex.replace(/./g, "$&$&");
            const parts = hex.match(/../g);
            return parts.map((part) => {
              const value = parseInt(part, 16) / 255;
              return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
            }).reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
          };
          const ratio = (front, background) => {
            const colors = [lum(front), lum(background)].sort((a, b) => b - a);
            return (colors[0] + 0.05) / (colors[1] + 0.05);
          };
          return Math.min(ratio("--text", "--surface"), ratio("--muted", "--bg"),
            ratio("--on-accent", "--accent"), ratio("--accent", "--surface"));
        });
        assert.ok(contrast >= 4.5, `Contraste des couleurs de texte ${theme}`);
        for (const [name, label] of pages) {
          if (width < 761) await page.getByRole("button", { name: "Menu", exact: true }).click();
          await page.getByRole("button", { name: label, exact: true }).click();
          await screenshot(page, name, width, theme);
        }
        await page.goto(base + "/admin?reference=" + reference);
        const opener = page.getByRole("button", { name: reference, exact: true });
        await opener.click();
        const dialog = page.getByRole("dialog");
        await dialog.getByRole("button", { name: "Chronologie", exact: true }).click();
        await screenshot(page, "investigation", width, theme);
        await page.keyboard.press("Escape");
        assert.equal(await opener.evaluate((element) => element === document.activeElement), true);
      }
    }
    await guestPage.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
    await guestPage.goto(base);
    await guestPage.getByLabel("Thème", { exact: true }).selectOption("system");
    assert.equal(await guestPage.evaluate(() => getComputedStyle(document.documentElement).colorScheme), "dark");
    assert.equal(await guestPage.locator(".hero-inner").evaluate((node) => getComputedStyle(node).animationName), "none");
  } finally {
    await guest.close();
  }
}

async function screenshot(page, name, width, theme) {
  assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), theme);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, `${name}/${width}/${theme}`);
  await page.screenshot({ path: join(screenshots, `${name}-${width}-${theme}.png`), animations: "disabled" });
}


async function verifyRecovery(page, base) {
  await page.goto(base);
  await page.getByRole("switch", { name: "Mode simulation" }).check();
  const requests = [];
  const collect = (request) => {
    if (new URL(request.url()).pathname === "/api/log") requests.push(request.postDataJSON());
  };
  page.on("request", collect);
  storageAvailable = false;
  try {
    assert.equal((await fetch(base + "/api/health")).status, 503);
    await page.getByRole("button", { name: "Charger mon profil" }).click();
    await page.getByText("Nouvelle tentative en cours.", { exact: true }).waitFor();
    await page.getByText("Rapport non transmis.", { exact: true }).waitFor({ timeout: 20_000 });
    assert.equal(requests.length, 4);
  } finally {
    storageAvailable = true;
  }
  await page.getByRole("button", { name: "Renvoyer le rapport" }).click();
  await page.getByText("Rapport transmis.", { exact: true }).waitFor();
  page.off("request", collect);
  assert.equal(requests.length, 5);
  assert.equal(new Set(requests.map((report) => report.id)).size, 1);
  assert.equal(requests.every((report) => report.component === "Profil"), true);
  await page.getByRole("button", { name: "Réessayer", exact: true }).click();
  await page.getByRole("region", { name: "Mon profil" }).waitFor();
}

async function assertRate(max, request) {
  let limited = false;
  for (let index = 0; index < max; index++) {
    const [status] = await request();
    if (status === 429) {
      limited = true;
      break;
    }
  }
  assert.equal(limited, true);
}


async function verifyDashboard(page, base, call, original, checkout) {
  const { normalizeEvent } = await import(new URL("lib/events.js", repo));
  const { save } = await import(new URL("lib/storage.js", repo));
  const hour = 3600_000;
  const seed = Date.now();
  const levels = ["INFO", "WARNING", "ERROR", "CRITICAL"];
  const write = (index, age) => save(normalizeEvent({
    timestamp: new Date(seed - age * hour).toISOString(), component: "Audit métriques",
    message: "Vérification de la pagination", level: levels[index % 4],
    metadata: { endpoint: "/api/audit-metriques" },
  }, index % 2 ? "server" : "browser"));
  for (let index = 0; index < 24; index++) await write(index, index < 8 ? 0.1 : 2.2);
  for (let index = 0; index < 6; index++) await write(index, 30);
  await write(1, 60);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(base + "/admin");
  await page.getByRole("heading", { name: "Activité des événements" }).waitFor();
  const result = (await call("/api/incidents"))[1];
  const recent = result.events.filter((event) => Date.parse(event.timestamp) >= seed - 24 * hour);
  const ids = new Set(recent.map((event) => event.incidentId));
  const incidents = result.incidents.filter((incident) => ids.has(incident.id));
  const counts = [recent.length, recent.filter((event) => event.level === "CRITICAL").length, incidents.length,
    incidents.filter((incident) => incident.status !== "RESOLVED").length,
    incidents.filter((incident) => incident.status === "RESOLVED").length,
    incidents.filter((incident) => incident.status === "REOPENED").length];
  assert.deepEqual((await page.locator(".metrics strong").allTextContents()).map(Number), counts);
  assert.equal(await page.locator(".chart-column").count(), 25);
  assert.ok(await page.getByRole("button", { name: /UTC, 0 événement/ }).count());
  await page.locator(".metrics").getByText(/sur la période précédente/).first().waitFor();
  for (const [title, expected] of [
    ["Distribution par gravité", recent.length],
    ["Répartition navigateur/serveur", recent.length],
    ["Erreurs par composant", recent.filter((event) => ["ERROR", "CRITICAL"].includes(event.level)).length],
  ]) {
    const panel = page.locator(".distribution").filter({ hasText: title });
    assert.equal((await panel.locator("strong").allTextContents()).map(Number).reduce((sum, value) => sum + value, 0), expected);
  }
  await page.getByLabel("Période", { exact: true }).selectOption("1");
  assert.equal(await page.locator(".chart-column").count(), 2);
  await page.getByLabel("Période", { exact: true }).selectOption("168");
  assert.equal(await page.locator(".chart-column").count(), 169);
  await page.getByLabel("Période", { exact: true }).selectOption("0");
  await page.getByRole("button", { name: "Événements", exact: true }).click();
  const search = page.getByLabel("Recherche globale");
  for (const [query, expected] of [
    [original.reference, original.reference], [original.id, original.reference], [original.incidentId, original.reference],
    [original.fingerprint, original.reference], ["Panier", original.reference], [original.message, original.reference],
    [checkout.traceId, checkout.reference], ["/api/boom", checkout.reference], ["500", checkout.reference],
  ]) {
    await search.fill(query);
    await page.getByRole("button", { name: expected, exact: true }).first().waitFor();
  }
  await page.getByRole("button", { name: "Effacer les filtres" }).click();
  await search.fill("Audit métriques");
  await page.getByRole("button", { name: "Suivant" }).click();
  await page.getByText(/Page 2 sur 2/).waitFor();
  await page.getByLabel("Gravité", { exact: true }).selectOption("INFO");
  await page.getByLabel("Source", { exact: true }).selectOption("browser");
  await page.getByLabel("Trier par", { exact: true }).selectOption("oldest");
  const rows = page.locator(".explorer tbody tr");
  assert.ok(await rows.count());
  assert.equal((await rows.allTextContents()).every((row) => row.includes("Information") && row.includes("Navigateur")), true);
  await rows.first().getByRole("button").click();
  const dialog = page.getByRole("dialog");
  await dialog.getByText(/Occurrence sélectionnée/).waitFor();
  const refresh = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/incidents");
  await page.evaluate(async () => {
    document.querySelector(".admin-tools button").click();
  });
  await refresh;
  assert.equal(await dialog.isVisible(), true);
  assert.equal(await page.getByLabel("Gravité", { exact: true }).inputValue(), "INFO");
  await page.keyboard.press("Escape");
}

async function verifyDetails(page, base, original, checkout) {
  await page.goto(base + "/admin?reference=" + original.reference);
  const reference = page.getByRole("button", { name: original.reference, exact: true });
  await reference.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Résumé", exact: true }).click();
  await dialog.getByText(/Impact observé/).waitFor();
  await dialog.getByRole("button", { name: "Stack trace" }).click();
  await dialog.getByRole("button", { name: "Copier la pile", exact: true }).first().click();
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /TypeError/);
  await dialog.getByRole("button", { name: "Chronologie" }).click();
  await dialog.getByText("Consultation du panier", { exact: true }).waitFor();
  await dialog.getByRole("button", { name: "Occurrences" }).click();
  await dialog.getByRole("button", { name: original.reference, exact: true }).click();
  await dialog.getByRole("button", { name: "Données JSON" }).click();
  await dialog.getByRole("button", { name: "Copier le JSON" }).click();
  assert.equal(JSON.parse(await page.evaluate(() => navigator.clipboard.readText())).id, original.id);
  const exported = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Télécharger le JSON" }).click();
  assert.match((await exported).suggestedFilename(), /^ERR-/);
  const incidentFile = page.waitForEvent("download");
  await dialog.getByRole("button", { name: "Exporter l’incident" }).click();
  assert.match((await incidentFile).suggestedFilename(), /^INC-/);
  await dialog.getByRole("button", { name: "Historique" }).click();
  await dialog.getByText("Réouverture manuelle", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
  await page.getByLabel("Recherche globale").fill(checkout.reference);
  await page.getByRole("button", { name: checkout.reference, exact: true }).click();
  await dialog.getByRole("button", { name: "Requêtes" }).click();
  await dialog.getByText(checkout.traceId, { exact: true }).waitFor();
  assert.equal(await dialog.locator("tbody tr").count(), 2);
  await dialog.getByRole("button", { name: "Chronologie" }).click();
  await dialog.getByText("Origine possible · Serveur", { exact: true }).waitFor();
  await dialog.getByText("Conséquence possible · Navigateur", { exact: true }).waitFor();
  await page.keyboard.press("Escape");
}


async function verifyDevelopment(browser, base) {
  const { createServer: createVite } = await import("vite");
  const { redis, key } = await import(new URL("lib/redis.js", repo));
  const timestamp = Date.now();
  vite = await createVite({ server: { middlewareMode: true, hmr: { server } }, appType: "spa" });
  process.env.VERCEL = "1";
  const context = await browser.newContext({ extraHTTPHeaders: { "x-vercel-forwarded-for": "192.0.2.52" } });
  try {
    const page = await context.newPage();
    await page.goto(base);
    const control = page.getByRole("switch", { name: "Mode simulation" });
    await control.waitFor();
    // Provoke a real HMR update through Vite without editing a source file.
    await vite.reloadModule(await vite.moduleGraph.getModuleByUrl("/src/App.jsx"));
    await control.check();
    await page.getByRole("button", { name: /Consulter mon panier/ }).click();
    await page.getByText("Rapport transmis.", { exact: true }).waitFor();
    await wait(800);
    const events = await redis().lrange(key("events"), 0, 5);
    const captured = events.filter((event) => Date.parse(event.ingestedAt) >= timestamp);
    assert.equal(captured.length, 1, captured.map((event) => event.component).join(", "));
    assert.equal(captured[0].component, "Panier");
  } finally {
    await context.close();
    delete process.env.VERCEL;
  }
}


async function verifyPolling(page, base) {
  let requests = 0;
  let release;
  const hold = new Promise((resolve) => { release = resolve; });
  const handle = async (route) => {
    requests++;
    if (requests === 1) await hold;
    await route.continue();
  };
  await page.route("**/api/incidents", handle);
  try {
    await page.evaluate(() => {
      localStorage.setItem("sentinelle:interval", "5");
      localStorage.setItem("sentinelle:live", "true");
    });
    const first = page.waitForRequest((request) => new URL(request.url()).pathname === "/api/incidents");
    await page.goto(base + "/admin");
    await first;
    await wait(5500);
    assert.equal(requests, 1, "Une requête lente ne doit pas être doublée par la scrutation");
    release();
    await page.getByRole("heading", { name: "Activité des événements" }).waitFor();
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await wait(5500);
    assert.equal(requests, 1, "La scrutation doit s’arrêter quand le document est masqué");
    const resumed = page.waitForResponse((response) => new URL(response.url()).pathname === "/api/incidents");
    await page.evaluate(() => {
      Object.defineProperty(document, "hidden", { configurable: true, value: false });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await resumed;
    assert.equal(requests, 2, "Le retour à l’onglet visible doit actualiser les données");
  } finally {
    release();
    await page.unroute("**/api/incidents", handle);
  }
}
