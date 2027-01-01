// Přihláška z hyrox-prague.eu -> společná D1 databáze všech webů "prihlasky-vsechny-weby" (tabulka prihlasky).
// Sloupce a hodnoty stejně jako dřív přes Netlify (Worker sber-webu): formulář "Přihláška", psat "ano".
// Odtud úloha „Weby – přihlášky z Cloudflare do tabulky“ přepíše přihlášku do Google tabulky a do CRM.
// Popis celého toku: projekt WEBOVE PREZENTACE, dokument claude/sber-prihlasek.md
import { sendEmails } from "./emails.js";

const WEB = "hyrox-prague.eu";
const t = (v, n = 300) => (v == null ? "" : String(v).trim().slice(0, n));
const SOUHLAS = {
  EN: "By sending, you agree to us processing your data to reply to your application. (Controller: Ladislav Suchánek, Reg. No. 73562769)",
  PL: "Wysyłając, zgadzasz się na przetwarzanie danych w celu odpowiedzi na zgłoszenie. (Administrator: Ladislav Suchánek, IČO 73562769)",
  DE: "Mit dem Absenden stimmst du der Verarbeitung deiner Daten zur Beantwortung deiner Bewerbung zu. (Verantwortlicher: Ladislav Suchánek, IČO 73562769)",
  CS: "Odesláním souhlasíš se zpracováním údajů za účelem odpovědi na přihlášku. (Správce: Ladislav Suchánek, IČO 73562769)",
};
const SKIP = ["name", "email", "bot-field", "form-name", "lang"];

const json = (b, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" } });

export async function handlePrihlaska(req, env, ctx) {
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  let d = {};
  try {
    const ct = req.headers.get("content-type") || "";
    if (ct.includes("application/json")) d = await req.json();
    else d = Object.fromEntries((await req.formData()).entries());
  } catch {
    return json({ ok: false, error: "bad_request" }, 400);
  }
  if (d["bot-field"]) return json({ ok: true }); // robot: tváříme se, že prošlo, nic neukládáme
  if (d["form-name"] && d["form-name"] !== "prihlaska") return json({ ok: false, error: "form" }, 400);

  const jmeno = t(d.name, 120);
  const email = t(d.email, 200).toLowerCase();
  if (!jmeno || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ ok: false, error: "invalid" }, 422);

  // Ochrana proti zahlcení: stejný e-mail nejvýš 3× za 10 minut
  const now = new Date();
  const recent = await env.SBER.prepare("SELECT COUNT(*) AS n FROM prihlasky WHERE email = ? AND kdy > ?")
    .bind(email, new Date(now - 10 * 60 * 1000).toISOString()).first();
  if (recent && recent.n >= 3) return json({ ok: false, error: "rate" }, 429);

  const ref = t(req.headers.get("referer"), 600);
  let stranka = "", kampan = "";
  try { const r = new URL(ref); stranka = r.hostname.replace(/^www\./, "") + r.pathname; kampan = r.searchParams.get("utm_campaign") || ""; } catch {}
  const jazyk = t(d.lang || "en", 5).toUpperCase();
  const data = {};
  for (const [k, v] of Object.entries(d)) if (!SKIP.includes(k) && v !== "" && v != null) data[k.slice(0, 40)] = t(v, 1500);
  const ua = t(req.headers.get("user-agent"), 250);
  if (ua) data.ua = ua;
  const zajem = [t(d.plan), d.race && "závod: " + t(d.race)].filter(Boolean).join(" · ");

  await env.SBER.prepare(
    `INSERT INTO prihlasky (kdy, web, formular, jmeno, email, telefon, zajem, jazyk, stranka, odkud, kampan,
      souhlas_novinky, souhlas_text, psat, data, token) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
  ).bind(
    now.toISOString(), WEB, "Přihláška", jmeno, email, "", t(zajem), jazyk, stranka, ref, t(kampan),
    "", SOUHLAS[jazyk] || SOUHLAS.EN, "ano", JSON.stringify(data).slice(0, 8000), "cf-" + crypto.randomUUID()
  ).run();

  // E-maily (upozornění Láďovi + potvrzení odesílateli) až po odpovědi, ať formulář nečeká
  ctx.waitUntil(sendEmails(env, { name: jmeno, email, plan: d.plan, race: d.race, goal: d.goal, lang: t(d.lang || "en", 2).toLowerCase() }, now.toISOString()).catch((e) => console.error("e-maily", e)));
  return json({ ok: true });
}
