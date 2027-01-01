"""
Copia di sicurezza del database: scarica vinili, trekking, passioni e citazioni da Firebase in dati/backup.json.
Da lanciare prima di un commit, quando hai cambiato qualcosa dalla pagina admin
(py/scegli-foto.py lo fa già da solo):
    python py/backup.py

- Il sito usa questo file come riserva, se Firebase non risponde.
- È un JSON semplice, da importare anche in altri database:
    { "creato": "...", "vinili": { "<chiave>": { ... } }, "trekking": { ... }, "citazioni": { ... } }
- Le foto delle passioni, caricate dalla pagina admin, diventano file: img/passioni/<chiave>-f1.jpg
- Visite e amministratori NON ci sono: il sito è pubblico e questo file lo può leggere chiunque.
- Se qualcosa va storto (rete assente, raccolta vuota) il file di prima resta com'è.
"""
import base64
import json
import os
import re
import sys
import urllib.request
from datetime import datetime

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(SITO, "js", "firebase-config.js")
USCITA = os.path.join(SITO, "dati", "backup.json")
RACCOLTE = ("vinili", "trekking", "passioni", "citazioni")
FACOLTATIVE = ("passioni",)      # se vuote o non ancora leggibili (regole vecchie) resta la copia di prima
FOTO_PASSIONI = os.path.join(SITO, "img", "passioni")


class ErroreBackup(Exception):
    pass


def indirizzo():
    with open(CONFIG, encoding="utf-8") as f:
        codice = re.sub(r"/\*.*?\*/|^\s*//.*?$", "", f.read(), flags=re.S | re.M)   # senza i commenti (hanno un esempio)
    trovato = re.search(r'databaseURL"?\s*:\s*"([^"]+)"', codice)
    if not trovato:
        raise ErroreBackup("In js/firebase-config.js non trovo databaseURL.")
    return trovato.group(1).rstrip("/")


def aggiorna(attesa=20):
    """Scarica le raccolte e, se è cambiato qualcosa, riscrive il backup. Restituisce le righe da mostrare."""
    base = indirizzo()
    nuovo = {}
    vecchio = {}
    if os.path.exists(USCITA):
        with open(USCITA, encoding="utf-8") as f:
            vecchio = json.load(f)
    for r in RACCOLTE:
        try:
            with urllib.request.urlopen(f"{base}/{r}.json", timeout=attesa) as risposta:
                dati = json.load(risposta)
        except Exception as e:
            if r in FACOLTATIVE and getattr(e, "code", 0) == 401:
                nuovo[r] = vecchio.get(r, {})
                continue
            raise ErroreBackup(f"Non riesco a leggere {r}: {e}\nIl backup di prima non è stato toccato.")
        if isinstance(dati, list):      # Firebase restituisce una lista se le chiavi sono 0, 1, 2...
            dati = {str(i): v for i, v in enumerate(dati) if v}
        if not dati and r in FACOLTATIVE:
            dati = vecchio.get(r, {})
        if not dati and r not in FACOLTATIVE:
            raise ErroreBackup(f"Su Firebase {r} è vuoto: per sicurezza il backup di prima non è stato toccato.")
        nuovo[r] = dati

    righe = salva_foto_passioni(base, nuovo["passioni"], attesa)
    if vecchio and all(vecchio.get(r, {}) == nuovo[r] for r in RACCOLTE):
        return righe

    for r in RACCOLTE:
        prima, ora = vecchio.get(r, {}), nuovo[r]
        cambiate = sum(1 for k in ora if k in prima and ora[k] != prima[k])
        righe.append(f"{r}: {len(ora)} voci (+{len(ora.keys() - prima.keys())} nuove, {cambiate} cambiate, -{len(prima.keys() - ora.keys())} tolte)")

    provvisorio = USCITA + ".tmp"
    with open(provvisorio, "w", encoding="utf-8", newline="\n") as f:
        json.dump({"creato": datetime.now().astimezone().isoformat(timespec="seconds"), **nuovo}, f, ensure_ascii=False, indent=1)
        f.write("\n")
    os.replace(provvisorio, USCITA)
    return righe


def salva_foto_passioni(base, passioni, attesa):
    """Scrive in img/passioni/ le foto caricate dalla pagina admin e toglie quelle che non servono più."""
    buone, scritte = set(), 0
    for chiave, p in passioni.items():
        quali = [k for k, f in (p.get("foto") or {}).items() if f and f.get("c") and k in ("f1", "f2", "f3")]
        if not quali or not re.fullmatch(r"[\w-]+", chiave):
            continue
        try:
            with urllib.request.urlopen(f"{base}/passioni_foto/{chiave}.json", timeout=attesa) as risposta:
                foto = json.load(risposta) or {}
        except Exception as e:
            raise ErroreBackup(f"Non riesco a leggere le foto di {chiave}: {e}\nIl backup di prima non è stato toccato.")
        for k in quali:
            nome = f"{chiave}-{k}.jpg"
            buone.add(nome)
            testa, _, corpo = str(foto.get(k) or "").partition(",")
            if testa != "data:image/jpeg;base64":
                continue
            dati, file = base64.b64decode(corpo), os.path.join(FOTO_PASSIONI, nome)
            if os.path.exists(file):
                with open(file, "rb") as f:
                    if f.read() == dati:
                        continue
            os.makedirs(FOTO_PASSIONI, exist_ok=True)
            with open(file, "wb") as f:
                f.write(dati)
            scritte += 1
    vecchie = [n for n in (os.listdir(FOTO_PASSIONI) if os.path.isdir(FOTO_PASSIONI) else [])
               if re.fullmatch(r"[\w-]+-f[123]\.jpg", n) and n not in buone]
    for n in vecchie:
        os.remove(os.path.join(FOTO_PASSIONI, n))
    return [f"foto delle passioni: {scritte} scritte, {len(vecchie)} tolte"] if scritte or vecchie else []


def main():
    try:
        righe = aggiorna()
    except ErroreBackup as e:
        sys.exit(str(e))
    print("\n".join(righe + ["Aggiornato dati/backup.json. Ora puoi fare il commit."]) if righe
          else "Il backup è già aggiornato: niente da cambiare.")


if __name__ == "__main__":
    main()
