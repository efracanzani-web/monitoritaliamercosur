#!/usr/bin/env python3
"""Apre la settimana nuova, se serve.

Uso: python3 scripts/new_week.py [AAAA-MM-GG]   (data di oggi se omessa)

Se news.json appartiene a una settimana ISO diversa da quella di oggi, la
settimana precedente resta in archivio (public/data/archive/AAAA-Www.json) e
news.json riparte vuoto per la settimana nuova (da lunedì a domenica).
Se la settimana è già quella giusta non fa nulla.
"""
import json
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "public" / "data"
NEWS = DATA / "news.json"
ARCH = DATA / "archive"


def main(day):
    y, w, _ = day.isocalendar()
    key = f"{y}-W{w:02d}"
    cur = json.loads(NEWS.read_text(encoding="utf-8"))
    if cur.get("week") == key:
        print(f"Settimana {key} già aperta ({len(cur.get('items', []))} notizie).")
        return
    (ARCH / f"{cur['week']}.json").write_text(json.dumps(cur, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    monday = day - timedelta(days=day.weekday())
    now = datetime.now(timezone(timedelta(hours=-3))).isoformat(timespec="seconds")
    new = {"week": key, "start": monday.isoformat(), "end": (monday + timedelta(days=6)).isoformat(),
           "updated": now, "summary": {"it": "", "es": "", "pt": ""}, "items": []}
    NEWS.write_text(json.dumps(new, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (ARCH / f"{key}.json").write_text(json.dumps(new, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    idx = json.loads((ARCH / "index.json").read_text(encoding="utf-8"))
    weeks = [k for k in idx.get("weeks", []) if k != key]
    idx["weeks"] = sorted(weeks + [key], reverse=True)
    (ARCH / "index.json").write_text(json.dumps(idx, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"Chiusa {cur['week']}, aperta {key} ({monday} → {monday + timedelta(days=6)}).")


if __name__ == "__main__":
    main(date.fromisoformat(sys.argv[1]) if len(sys.argv) > 1 else datetime.now(timezone(timedelta(hours=-3))).date())
