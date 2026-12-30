"""
Copia di sicurezza del database: scarica vinili, trekking e citazioni da Firebase in dati/backup.json.
Da lanciare prima di un commit, quando hai cambiato qualcosa dalla pagina admin
(py/scegli-foto.py lo fa già da solo):
    python py/backup.py

- Il sito usa questo file come riserva, se Firebase non risponde.
- È un JSON semplice, da importare anche in altri database:
    { "creato": "...", "vinili": { "<chiave>": { ... } }, "trekking": { ... }, "citazioni": { ... } }
- Visite e amministratori NON ci sono: il sito è pubblico e questo file lo può leggere chiunque.
- Se qualcosa va storto (rete assente, raccolta vuota) il file di prima resta com'è.
"""
import json
import os
import re
import sys
import urllib.request
from datetime import datetime

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CONFIG = os.path.join(SITO, "js", "firebase-config.js")
USCITA = os.path.join(SITO, "dati", "backup.json")
RACCOLTE = ("vinili", "trekking", "citazioni")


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
    for r in RACCOLTE:
        try:
            with urllib.request.urlopen(f"{base}/{r}.json", timeout=attesa) as risposta:
                dati = json.load(risposta)
        except Exception as e:
            raise ErroreBackup(f"Non riesco a leggere {r}: {e}\nIl backup di prima non è stato toccato.")
        if isinstance(dati, list):      # Firebase restituisce una lista se le chiavi sono 0, 1, 2...
            dati = {str(i): v for i, v in enumerate(dati) if v}
        if not dati:
            raise ErroreBackup(f"Su Firebase {r} è vuoto: per sicurezza il backup di prima non è stato toccato.")
        nuovo[r] = dati

    vecchio = {}
    if os.path.exists(USCITA):
        with open(USCITA, encoding="utf-8") as f:
            vecchio = json.load(f)
    if vecchio and all(vecchio.get(r) == nuovo[r] for r in RACCOLTE):
        return []

    righe = []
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


def main():
    try:
        righe = aggiorna()
    except ErroreBackup as e:
        sys.exit(str(e))
    print("\n".join(righe + ["Aggiornato dati/backup.json. Ora puoi fare il commit."]) if righe
          else "Il backup è già aggiornato: niente da cambiare.")


if __name__ == "__main__":
    main()
