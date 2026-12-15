"""Check activities.json before it goes live. Exit code 1 = something is wrong."""
import json
import re
import sys
from datetime import date

ALLOWED_CATS = {"Tennis", "Padel", "Events", "Jeugd", "Andere"}
DATE = re.compile(r"^\d{4}-\d{2}-\d{2}$")
TIME = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")

errors = []
try:
    with open("activities.json", encoding="utf-8") as f:
        data = json.load(f)
except json.JSONDecodeError as e:
    print(f"activities.json is geen geldige JSON: {e}")
    sys.exit(1)

if not isinstance(data, list):
    print("activities.json moet een lijst [ ... ] zijn.")
    sys.exit(1)

seen = set()
for i, a in enumerate(data, 1):
    where = f"activiteit {i} ({a.get('name', '?') if isinstance(a, dict) else '?'})"
    if not isinstance(a, dict):
        errors.append(f"{where}: is geen object {{ ... }}")
        continue
    if not a.get("id"):
        errors.append(f"{where}: 'id' ontbreekt")
    elif a["id"] in seen:
        errors.append(f"{where}: dubbele id {a['id']}")
    seen.add(a.get("id"))
    if not str(a.get("name", "")).strip():
        errors.append(f"{where}: 'name' ontbreekt")
    for key in ("date", "endDate"):
        v = a.get(key)
        if key == "endDate" and not v:
            continue
        if not v or not DATE.match(v):
            errors.append(f"{where}: '{key}' moet JJJJ-MM-DD zijn, nu: {v!r}")
            continue
        try:
            date.fromisoformat(v)
        except ValueError:
            errors.append(f"{where}: '{key}' bestaat niet: {v}")
    if a.get("date") and a.get("endDate") and DATE.match(a["date"]) and DATE.match(a["endDate"]) and a["endDate"] < a["date"]:
        errors.append(f"{where}: 'endDate' ligt voor 'date'")
    if a.get("time") and not TIME.match(a["time"]):
        errors.append(f"{where}: 'time' moet UU:MM zijn, nu: {a['time']!r}")
    for c in a.get("categories") or []:
        if c not in ALLOWED_CATS:
            errors.append(f"{where}: onbekende categorie {c!r} (toegestaan: {', '.join(sorted(ALLOWED_CATS))})")

if errors:
    print("Fouten in activities.json:")
    print("\n".join(" - " + e for e in errors))
    sys.exit(1)
print(f"OK: {len(data)} activiteiten")
