# hyrox-prague.eu

Web STR2G HYROX · Ladislav Suchánek. Statický web na Cloudflare Workers (Worker `hyrox-prague`), dokud se nepřepne doména, běží souběžně i na Netlify.

- `index.html`: celá stránka
- `img/`: fotky
- `worker/index.js`: přesměrování, zabezpečení a cache (převzato z `netlify.toml`)
- `worker/sber.js`: formulář `prihlaska` → společná databáze D1 `prihlasky-vsechny-weby` → Google tabulka → CRM
- `wrangler.jsonc`, `.assetsignore`: nastavení Workeru (co se nepublikuje)
- `netlify.toml`, `netlify/`: stará verze na Netlify, smazat po přepnutí domény

Každý push do větve `main` nasadí web na Cloudflare (GitHub Action `Nasazení Cloudflare`, secret `CLOUDFLARE_API_TOKEN`).

## Jazykové verze (EN / CZ / PL / DE)

- Od 26. 10. 2026 je hlavní verze anglická na kořeni webu (`/`). Čeština je na `/cs/`.
- Zdroj textů je čeština: `tools/index.cs.html`. Texty upravuj tam.
- Překlady jsou v `tools/i18n.py` (klíč = přesný český text).
- Po každé změně spusť `python3 tools/build_i18n.py`. Vygeneruje `index.html` (EN), `cs/`, `pl/`, `de/`, `sitemap.xml` a `sitemap.txt`.
- Bloky `<!--cz-only-->…<!--/cz-only-->` jsou jen v češtině, `<!--en-only-->…<!--/en-only-->` jen v angličtině.
- České podstránky a blog jsou přesměrované na ladislavsuchanek.cz a str2g.com (netlify.toml).
