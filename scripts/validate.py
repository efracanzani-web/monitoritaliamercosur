#!/usr/bin/env python3
"""Controlla l'edizione della settimana prima della pubblicazione.

Uso: python3 scripts/validate.py [public/data/news.json]
Esce con codice 1 e un elenco di errori se qualcosa non va.
"""
import json
import re
import sys
from pathlib import Path

LANGS = ["it", "es", "pt"]
SECTIONS = {"pol", "eco", "imp", "ana"}
COUNTRIES = {"IT", "UE", "AR", "BR", "UY", "PY"}
SECTORS = {"agro", "ind", "auto", "ener", "serv"}
FLOW_TYPES = {"exp", "inv", "all"}
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
WEEK = re.compile(r"^\d{4}-W\d{2}$")
ROOT = Path(__file__).resolve().parent.parent


def check_news(path):
    errors = []
    data = json.loads(Path(path).read_text(encoding="utf-8"))
    for key in ("week", "start", "end", "updated", "summary", "items"):
        if key not in data:
            errors.append(f"manca il campo '{key}'")
    if errors:
        return errors
    if not WEEK.match(data["week"]):
        errors.append("week deve essere AAAA-Www (es. 2026-W51)")
    for k in ("start", "end"):
        if not DATE.match(data[k]):
            errors.append(f"{k} deve essere AAAA-MM-GG")
    items = data["items"]
    if items:
        for lg in LANGS:
            text = (data["summary"].get(lg) or "").strip()
            if not text:
                errors.append(f"summary.{lg} (le 3 righe della settimana) vuoto")
            elif len(text.split()) > 70:
                errors.append(f"summary.{lg} troppo lungo ({len(text.split())} parole, max 70)")
    leads = [i for i in items if i.get("lead")]
    if items and len(leads) != 1:
        errors.append(f"serve esattamente una notizia di apertura (lead), trovate {len(leads)}")
    ids, urls = set(), set()
    for n, it in enumerate(items, 1):
        tag = it.get("id", f"#{n}")
        for key in ("id", "section", "countries", "source", "date", "url", "title", "summary"):
            if key not in it:
                errors.append(f"{tag}: manca '{key}'")
        if it.get("id") in ids:
            errors.append(f"{tag}: id duplicato")
        ids.add(it.get("id"))
        if it.get("url") in urls:
            errors.append(f"{tag}: url duplicato")
        urls.add(it.get("url"))
        if it.get("section") not in SECTIONS:
            errors.append(f"{tag}: section non valida '{it.get('section')}' (pol, eco, imp, ana)")
        if not str(it.get("url", "")).startswith("http"):
            errors.append(f"{tag}: url non valido")
        bad = [c for c in it.get("countries", []) if c not in COUNTRIES]
        if bad or not it.get("countries"):
            errors.append(f"{tag}: countries deve contenere solo {sorted(COUNTRIES)}")
        bad = [s for s in it.get("sectors", []) if s not in SECTORS]
        if bad:
            errors.append(f"{tag}: settori non validi {bad}")
        if it.get("section") == "imp":
            f = it.get("flow") or {}
            if f.get("from") not in COUNTRIES or f.get("to") not in COUNTRIES or f.get("type") not in FLOW_TYPES:
                errors.append(f"{tag}: le notizie 'imp' richiedono flow {{from, to, type: exp|inv|all}}")
        if not DATE.match(str(it.get("date", ""))):
            errors.append(f"{tag}: data non valida")
        for field in ("title", "summary"):
            block = it.get(field, {})
            for lg in LANGS:
                text = (block.get(lg) or "").strip()
                if not text:
                    errors.append(f"{tag}: {field}.{lg} vuoto")
                elif field == "summary" and len(text.split()) > 75:
                    errors.append(f"{tag}: summary.{lg} troppo lungo ({len(text.split())} parole, max 75)")
    arch = ROOT / "public" / "data" / "archive" / f"{data['week']}.json"
    if not arch.exists():
        errors.append(f"manca la copia in archivio: {arch.relative_to(ROOT)}")
    elif json.loads(arch.read_text(encoding="utf-8")) != data:
        errors.append(f"la copia in archivio {arch.name} non coincide con news.json")
    idx = json.loads((ROOT / "public" / "data" / "archive" / "index.json").read_text(encoding="utf-8"))
    if data["week"] not in idx.get("weeks", []):
        errors.append("la settimana non è in archive/index.json")
    return errors


if __name__ == "__main__":
    errs = check_news(sys.argv[1] if len(sys.argv) > 1 else ROOT / "public" / "data" / "news.json")
    if errs:
        print("ERRORI:")
        print("\n".join(" - " + e for e in errs))
        sys.exit(1)
    print("OK")
