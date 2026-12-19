#!/usr/bin/env python3
"""Genera il report mensile in PDF del Monitor Italia–Mercosur (IT, ES, PT).

Uso:
    python3 scripts/monthly_pdf.py AAAA-MM

Legge tutte le settimane in public/data/archive/ e prende le notizie con data
nel mese indicato. Produce:
    public/mensile/AAAA-MM/monitor-italia-mercosur-AAAA-MM-<lingua>.pdf
e aggiorna public/data/mensile.json (letto dal Worker che invia il PDF agli iscritti).

I file in /mensile/ non sono pubblici: il Worker li serve solo con il codice
personale di un iscritto confermato.
"""
import html
import json
import re
import sys
from datetime import date, datetime
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
ARCHIVE = DATA / "archive"
OUT = ROOT / "public" / "mensile"
INDEX = DATA / "mensile.json"
LANGS = ["it", "es", "pt"]
SECTION_ORDER = ["pol", "eco", "imp", "ana"]

MONTHS = {
    "it": ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre"],
    "es": ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
    "pt": ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"],
}
SECTIONS = {
    "it": {"pol": "Politica e istituzioni", "eco": "Economia e commercio", "imp": "Imprese", "ana": "Analisi"},
    "es": {"pol": "Política e instituciones", "eco": "Economía y comercio", "imp": "Empresas", "ana": "Análisis"},
    "pt": {"pol": "Política e instituições", "eco": "Economia e comércio", "imp": "Empresas", "ana": "Análise"},
}
FLOW = {"it": {"exp": "export", "inv": "investimento", "all": "alleanza"},
        "es": {"exp": "exportación", "inv": "inversión", "all": "alianza"},
        "pt": {"exp": "exportação", "inv": "investimento", "all": "aliança"}}
UI = {
    "it": {"brand": "Monitor Italia–Mercosur", "tagline": "L'Italia nell'accordo UE–Mercosur: imprese, istituzioni e notizie",
           "kicker": "Report mensile", "stats": "{n} notizie · {s} sezioni", "status": "Stato dell'accordo", "figs": "Cifre",
           "contents": "In questo numero", "read": "Fonte", "page": "Pagina",
           "note": "Le sintesi sono redatte dal Monitor Italia–Mercosur; gli articoli completi appartengono alle rispettive testate. I link rimandano agli originali."},
    "es": {"brand": "Monitor Italia–Mercosur", "tagline": "Italia en el acuerdo UE–Mercosur: empresas, instituciones y noticias",
           "kicker": "Informe mensual", "stats": "{n} noticias · {s} secciones", "status": "Estado del acuerdo", "figs": "Cifras",
           "contents": "En este número", "read": "Fuente", "page": "Página",
           "note": "Las síntesis son redactadas por el Monitor Italia–Mercosur; los artículos completos pertenecen a cada medio. Los enlaces llevan a los originales."},
    "pt": {"brand": "Monitor Itália–Mercosul", "tagline": "A Itália no acordo UE–Mercosul: empresas, instituições e notícias",
           "kicker": "Relatório mensal", "stats": "{n} notícias · {s} seções", "status": "Estado do acordo", "figs": "Números",
           "contents": "Nesta edição", "read": "Fonte", "page": "Página",
           "note": "As sínteses são redigidas pelo Monitor Itália–Mercosul; os artigos completos pertencem a cada veículo. Os links levam aos originais."},
}

LOGO = ('<svg viewBox="0 0 108 84" width="78"><path d="M14 72 A40 40 0 0 1 30.4 39.6" fill="none" stroke="#009246" stroke-width="10"/>'
        '<path d="M33.5 37.3 A40 40 0 0 1 74.5 37.3" fill="none" stroke="#d6dbe2" stroke-width="10"/>'
        '<path d="M77.6 39.6 A40 40 0 0 1 94 72" fill="none" stroke="#CE2B37" stroke-width="10"/>'
        '<line x1="54" y1="72" x2="76" y2="46" stroke="#0C2A4D" stroke-width="4.5" stroke-linecap="round"/><circle cx="54" cy="72" r="6.5" fill="#0C2A4D"/></svg>')

CSS = """
@page { size: A4; margin: 18mm 17mm 20mm; }
* { box-sizing: border-box; }
body { margin: 0; color: #16202c; font: 10pt/1.5 "Liberation Sans", "DejaVu Sans", sans-serif; }
.cover { page-break-after: always; }
.band { background: #0C2A4D; height: 9mm; margin-bottom: 2mm; }
.tri { display: flex; height: 1.6mm; margin-bottom: 10mm; } .tri span { flex: 1; }
.brand { display: flex; align-items: center; gap: 5mm; }
.brand .k { font-size: 9pt; letter-spacing: .28em; color: #5b6573; }
.brand .n { font: 700 28pt/1 "Liberation Serif", serif; color: #0C2A4D; }
.tag { color: #5b6573; font-size: 10.5pt; margin-top: 3mm; }
.kicker { margin-top: 9mm; color: #185FA5; font-weight: 700; font-size: 11pt; }
.month { font: 700 36pt/1.05 "Liberation Serif", serif; margin: 3mm 0 5mm; color: #0C2A4D; }
.stats { font-size: 12pt; border-top: 2px solid #0C2A4D; padding-top: 4mm; }
h2.h { font: 700 9pt/1 "Liberation Sans", sans-serif; text-transform: uppercase; letter-spacing: .1em; color: #185FA5; margin: 6mm 0 2.5mm; }
.st { display: grid; grid-template-columns: 1fr 1fr; gap: 2mm; }
.st div { background: #f3f5f8; padding: 2.5mm 3mm; font-size: 9pt; } .st b { display: block; font-size: 10.5pt; }
.ok { color: #0C447C; } .wait { color: #8a4b0b; }
.fg { display: grid; grid-template-columns: repeat(4, 1fr); gap: 2mm; }
.fg div { border-top: 2px solid #0C2A4D; padding-top: 2mm; font-size: 8.5pt; } .fg b { display: block; font: 700 18pt/1.1 "Liberation Serif", serif; color: #0C2A4D; }
.toc div { display: flex; justify-content: space-between; border-bottom: 1px solid #dde2e8; padding: 1.4mm 0; }
.note { margin-top: 5mm; font-size: 8pt; color: #5b6573; }
section.sec { page-break-before: always; }
section.sec:first-of-type { page-break-before: auto; }
h2.sec { font: 700 18pt/1.2 "Liberation Serif", serif; color: #0C2A4D; margin: 0 0 4mm; padding-bottom: 2mm; border-bottom: 2px solid #0C2A4D; break-after: avoid; }
article { padding: 3.5mm 0 4mm; border-bottom: 1px solid #dde2e8; break-inside: avoid; }
article .meta { font-size: 8.3pt; color: #185FA5; font-weight: 700; }
article h3 { font: 700 13pt/1.25 "Liberation Serif", serif; margin: 1.2mm 0 1.5mm; }
article p { margin: 0 0 1.5mm; }
article .src { font-size: 8.3pt; color: #5b6573; } article a { color: #185FA5; text-decoration: none; word-break: break-all; }
"""


def month_label(month, lg):
    y, m = map(int, month.split("-"))
    name = MONTHS[lg][m - 1]
    name = name[0].upper() + name[1:]
    return f"{name} de {y}" if lg in ("es", "pt") else f"{name} {y}"


def fmt_day(iso, lg):
    d = date.fromisoformat(iso)
    mo = MONTHS[lg][d.month - 1]
    return f"{d.day} de {mo} de {d.year}" if lg in ("es", "pt") else f"{d.day} {mo} {d.year}"


def load_month(month):
    seen, items = set(), []
    for f in sorted(ARCHIVE.glob("*-W*.json")):
        for it in json.loads(f.read_text(encoding="utf-8")).get("items", []):
            if it["date"].startswith(month) and it["id"] not in seen:
                seen.add(it["id"])
                items.append(it)
    return items


def build_html(month, items, site, lg):
    e = html.escape
    ui, sec = UI[lg], SECTIONS[lg]
    pick = lambda o: (o or {}).get(lg) or (o or {}).get("it", "")
    groups = {s: sorted([i for i in items if i["section"] == s], key=lambda x: x["date"], reverse=True) for s in SECTION_ORDER}
    used = [s for s in SECTION_ORDER if groups[s]]
    status = "".join(f'<div>{e(pick(s["l"]))}<b class="{"ok" if s["c"] == "ok" else "wait"}">{e(pick(s["v"]))}</b></div>' for s in site.get("status", []))
    figs = "".join(f'<div><b>{e(f["v"])}</b>{e(pick(f["l"]))}<br><span style="color:#5b6573">{e(f["s"])}</span></div>' for f in site.get("figs", []))
    toc = "".join(f"<div><span>{e(sec[s])}</span><span>{len(groups[s])}</span></div>" for s in used)
    cover = f"""<section class="cover"><div class="band"></div>
<div class="tri"><span style="background:#009246"></span><span style="background:#e5e5e5"></span><span style="background:#CE2B37"></span></div>
<div class="brand">{LOGO}<div><div class="k">MONITOR</div><div class="n">{e(ui['brand'].replace('Monitor ', ''))}</div></div></div>
<div class="tag">{e(ui['tagline'])}</div>
<div class="kicker">{e(ui['kicker'])}</div>
<div class="month">{e(month_label(month, lg))}</div>
<div class="stats">{e(ui['stats'].format(n=len(items), s=len(used)))}</div>
<h2 class="h">{e(ui['status'])}</h2><div class="st">{status}</div>
<h2 class="h">{e(ui['figs'])}</h2><div class="fg">{figs}</div>
<h2 class="h">{e(ui['contents'])}</h2><div class="toc">{toc}</div>
<p class="note">{e(ui['note'])}</p></section>"""
    body = []
    for s in used:
        arts = []
        for it in groups[s]:
            meta = sec[s] + " · " + (f'{it["flow"]["from"]} → {it["flow"]["to"]} · {FLOW[lg][it["flow"]["type"]]}' if it.get("flow") else " · ".join(it.get("countries", [])))
            arts.append(f"""<article><div class="meta">{e(meta)}</div><h3>{e(pick(it['title']))}</h3><p>{e(pick(it['summary']))}</p>
<div class="src">{e(fmt_day(it['date'], lg))} · {e(ui['read'])}: {e(it['source'])} · <a href="{e(it['url'])}">{e(it['url'])}</a></div></article>""")
        body.append(f'<section class="sec"><h2 class="sec">{e(sec[s])}</h2>{"".join(arts)}</section>')
    return f"""<!DOCTYPE html><html lang="{lg}"><head><meta charset="utf-8"><title>{e(ui['brand'])} · {e(month_label(month, lg))}</title>
<style>{CSS}</style></head><body>{cover}{''.join(body)}</body></html>"""


def main(month):
    if not re.fullmatch(r"\d{4}-\d{2}", month):
        sys.exit("Uso: python3 scripts/monthly_pdf.py AAAA-MM")
    items = load_month(month)
    if not items:
        sys.exit(f"Nessuna notizia in archivio per {month}")
    site = json.loads((DATA / "site.json").read_text(encoding="utf-8"))
    outdir = OUT / month
    outdir.mkdir(parents=True, exist_ok=True)
    files = {}
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        for lg in LANGS:
            page.set_content(build_html(month, items, site, lg), wait_until="load")
            name = f"monitor-italia-mercosur-{month}-{lg}.pdf"
            footer = (f'<div style="width:100%;font:7.5pt Liberation Sans,sans-serif;color:#5b6573;padding:0 17mm;display:flex;justify-content:space-between">'
                      f'<span>{html.escape(UI[lg]["brand"])} · {html.escape(month_label(month, lg))} · monitoritaliamercosur.org</span>'
                      f'<span>{UI[lg]["page"]} <span class="pageNumber"></span>/<span class="totalPages"></span></span></div>')
            page.pdf(path=str(outdir / name), format="A4", print_background=True, display_header_footer=True,
                     header_template="<div></div>", footer_template=footer,
                     margin={"top": "18mm", "bottom": "20mm", "left": "17mm", "right": "17mm"})
            files[lg] = f"/mensile/{month}/{name}"
            print(outdir / name)
        browser.close()
    idx = json.loads(INDEX.read_text(encoding="utf-8")) if INDEX.exists() else {"months": []}
    idx["months"] = [m for m in idx["months"] if m["month"] != month]
    idx["months"].append({"month": month, "stories": len(items), "files": files,
                          "generated": datetime.now().astimezone().isoformat(timespec="minutes")})
    idx["months"].sort(key=lambda m: m["month"], reverse=True)
    INDEX.write_text(json.dumps(idx, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{month}: {len(items)} notizie -> {INDEX}")


if __name__ == "__main__":
    main(sys.argv[1] if len(sys.argv) > 1 else "")
