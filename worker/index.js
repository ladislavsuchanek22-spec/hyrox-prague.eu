// hyrox-prague.eu na Cloudflare Workers: statické soubory + pravidla převzatá z netlify.toml
// + přihláška (formulář "prihlaska") do společné databáze všech webů a e-maily přes Resend.
// Nasazuje GitHub Action .github/workflows/deploy.yml po každém pushi do main.
import { handlePrihlaska } from "./sber.js";

const CANON = "hyrox-prague.eu";
const LS = "https://www.ladislavsuchanek.cz";

const SECURITY = {
  "Strict-Transport-Security": "max-age=31536000",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Content-Security-Policy": "frame-ancestors 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests",
};

// Přesměrování z netlify.toml (první shoda vyhrává)
const REDIRECTS = [
  [/^\/cs(\/.*)?$/, () => LS + "/"],
  [/^\/hyrox-trener-praha(\/.*)?$/, () => LS + "/hyrox-coaching/"],
  [/^\/online-hyrox-trenink(\/.*)?$/, () => "https://str2g.com/cs/online-hyrox-trener/"],
  [/^\/hyrox-programy(\/.*)?$/, () => "https://str2g.com/cs/"],
  [/^\/blog\/jak-se-pripravit-na-prvni-hyrox(\/.*)?$/, () => LS + "/l/hyrox-trenink-jak-vypada-efektivni-priprava-na-zavod/"],
  [/^\/blog\/hyrox-tempo-a-taktika(\/.*)?$/, () => LS + "/l/hyrox-beh-tempo-pacing/"],
  [/^\/blog(\/.*)?$/, () => LS + "/blog/"],
];

function withHeaders(res, extra = {}) {
  const r = new Response(res.body, res);
  for (const [k, v] of Object.entries({ ...SECURITY, ...extra })) r.headers.set(k, v);
  return r;
}

async function notFound(env, req) {
  const res = await env.ASSETS.fetch(new Request(new URL("/404.html", req.url)));
  return withHeaders(new Response(res.ok ? res.body : "Not found", { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } }));
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);

    // www -> hlavní doména
    if (url.hostname === "www." + CANON) {
      url.hostname = CANON;
      return Response.redirect(url.toString(), 301);
    }

    // Přihláška: formulář posílá POST na "/" (stejně jako dřív na Netlify); /api/sber jako záložní adresa
    if (req.method === "POST" && (url.pathname === "/" || url.pathname === "/api/sber")) return handlePrihlaska(req, env, ctx);

    // Zdrojáky a Gillette (zatím nepublikovat) nikdy napřímo
    if (/^\/(netlify|worker|tools|gillette)(\/|$)/.test(url.pathname)) return notFound(env, req);

    // Angličtina je hlavní verze na kořeni webu: /en/... -> /...
    if (/^\/en(\/|$)/.test(url.pathname)) {
      url.pathname = url.pathname.replace(/^\/en/, "") || "/";
      return Response.redirect(url.toString(), 301);
    }
    for (const [re, to] of REDIRECTS) if (re.test(url.pathname)) return Response.redirect(to(), 301);

    const res = await env.ASSETS.fetch(req);
    if (res.status === 404) return notFound(env, req);
    const p = url.pathname;
    const extra = p.startsWith("/img/") ? { "Cache-Control": "public, max-age=31536000" }
      : p === "/sitemap.xml" ? { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" }
      : p === "/sitemap.txt" ? { "Content-Type": "text/plain; charset=utf-8" } : {};
    return withHeaders(res, extra);
  },
};
