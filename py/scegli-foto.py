"""
Scegli con un clic le foto dei trekking da mettere sul sito. Si usa solo sul PC:

    python py/scegli-foto.py

Apre una pagina nel browser con tutte le foto di ogni uscita. Clicchi quelle da tenere, le metti
in ordine e premi "Prepara per il sito": le foto finiscono ridotte e numerate in img/trekking/...
Per chiudere: Ctrl+C nel terminale.

- L'archivio (cartella ARCHIVIO) viene solo letto: niente viene spostato, rinominato o cancellato.
- Le scelte si salvano da sole in ../scelte-foto.json, fuori dal sito: puoi smettere e riprendere.
- Se nella cartella del sito c'erano foto messe a mano, vengono spostate in ../foto-tolte, non perse.

Le uscite si leggono da Firebase (e intanto si aggiorna dati/backup.json); senza rete vale il backup.
Si abbinano alle cartelle dell'archivio con la data all'inizio del nome (2025-03-08 - ...). Le cartelle
senza uscita compaiono in fondo, con un pulsante che apre la pagina admin già compilata.
Il numero di foto lo scrive da solo in dati/trekking/foto.json.  Richiede Pillow.
"""
import hashlib
import importlib.util
import json
import mimetypes
import os
import re
import shutil
import sys
import tempfile
import threading
import time
import webbrowser
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlparse

from PIL import Image, ImageOps

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ARCHIVIO = os.environ.get("ARCHIVIO_TREKKING") or os.path.join(
    os.path.expanduser("~"), "OneDrive", "Desktop", "Personale", "Foto", "Trekking")
SCELTE = os.path.join(os.path.dirname(SITO), "scelte-foto.json")
TOLTE = os.path.join(os.path.dirname(SITO), "foto-tolte")
CACHE = os.path.join(tempfile.gettempdir(), "scegli-foto-anteprime")
PORTA = int(os.environ.get("PORTA_FOTO") or 8790)

# Gli stessi limiti di js/escursione.js: se li cambi lì, cambiali anche qui
MAX_FOTO, MAX_FOTO_GIORNO = 12, 6

ESTENSIONI = (".jpg", ".jpeg", ".png", ".webp")
PUBBLICATA = re.compile(r"^\d+\.(webp|jpe?g|png)$", re.IGNORECASE)


def script(nome):
    """Carica un altro script di py/ (il trattino nel nome non permette un import normale)."""
    spec = importlib.util.spec_from_file_location(nome.replace("-", "_"), os.path.join(SITO, "py", nome + ".py"))
    modulo = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(modulo)
    return modulo


sys.dont_write_bytecode = True      # niente cartella __pycache__ dentro il sito
misure = script("ottimizza-foto")   # misure, qualità e conteggio delle foto
copia_db = script("backup")

blocco = threading.RLock()


def lungo(percorso):
    """Su Windows i percorsi oltre 260 caratteri si aprono solo con questo prefisso."""
    percorso = os.path.abspath(percorso)
    return "\\\\?\\" + percorso if os.name == "nt" and not percorso.startswith("\\\\?\\") else percorso


# ------------------------------------------------------------------ uscite e scelte
def leggi_data(testo):
    try:
        return datetime.strptime(str(testo).strip(), "%d/%m/%Y")
    except ValueError:
        return None


def nomi_archivio():
    return sorted(e.name for e in os.scandir(lungo(ARCHIVIO)) if e.is_dir())


def cartelle_archivio(giorno, nomi):
    """Cartelle il cui nome comincia con la data; se non ce n'è, il giorno prima o quello dopo."""
    if not giorno:
        return []
    for scarto in (0, 1, -1):
        cerca = (giorno + timedelta(days=scarto)).strftime("%Y-%m-%d")
        trovate = [n for n in nomi if n.startswith(cerca)]
        if trovate:
            return trovate
    # Un ponte in una cartella sola, "2026-12-(05-08) - …": vale per tutti i giorni tra i due
    ponti = ((n, re.match(r"(\d{4}-\d\d)-\((\d\d)-(\d\d)\)", n)) for n in nomi)
    return [n for n, m in ponti if m and m.group(1) == giorno.strftime("%Y-%m") and int(m.group(2)) <= giorno.day <= int(m.group(3))]


def aggiorna_dati():
    """Porta nel backup le ultime modifiche fatte dall'admin. Restituisce un avviso se Firebase non risponde."""
    try:
        for riga in copia_db.aggiorna(attesa=8):
            print("Backup aggiornato -", riga, flush=True)
        return ""
    except Exception as e:
        print(e, flush=True)
        return "Firebase non risponde: uso le uscite dell'ultimo backup."


def carica_uscite():
    nomi = nomi_archivio()
    with open(os.path.join(SITO, "dati", "backup.json"), encoding="utf-8") as f:
        trekking = json.load(f)["trekking"]
    uscite = []
    for chiave, t in trekking.items():
        viaggio = isinstance(t.get("date"), dict) and t.get("tappe")
        giorno = leggi_data(t["date"].get("da") if viaggio else t.get("data"))
        if viaggio:
            gruppi = [{"cartella": tp.get("cartella_foto") or "", "etichetta": f"Giorno {i}",
                       "limite": MAX_FOTO_GIORNO, "giorno": tp.get("giorno") or ""}
                      for i, tp in enumerate(t["tappe"], 1)]
        else:
            gruppi = [{"cartella": t.get("cartella_foto") or "", "etichetta": "", "limite": MAX_FOTO, "giorno": ""}]
        uscite.append({"id": chiave, "titolo": t.get("titolo", chiave), "data": giorno.strftime("%d/%m/%Y") if giorno else "",
                       "_ordine": giorno or datetime.min, "stato": t.get("stato", ""), "archivio": cartelle_archivio(giorno, nomi),
                       "gruppi": [g for g in gruppi if cartella_sito(g["cartella"])]})
    uscite.sort(key=lambda u: u.pop("_ordine"), reverse=True)
    usate = {n for u in uscite for n in u["archivio"]}
    for nome in reversed([n for n in nomi if n not in usate]):
        m = re.match(r"(\d{4})-(\d\d)-(\d\d)[\d\s-]*(.*)", nome)
        titolo = re.sub(r"^trekking\s*-\s*", "", m.group(4), flags=re.IGNORECASE) if m else nome
        uscite.append({"id": "cartella:" + nome, "titolo": re.sub(r"\s+", " ", titolo).strip() or nome, "mancante": True,
                       "data": f"{m.group(3)}/{m.group(2)}/{m.group(1)}" if m else "", "stato": "", "archivio": [nome], "gruppi": []})
    return uscite


def periodo(uscita):
    """Primo e ultimo giorno di una cartella senza uscita: più giorni solo se in ognuno dei due ci sono almeno 5 foto."""
    inizio = leggi_data(uscita["data"])
    conta = {}
    for f in foto_uscita(uscita):
        giorno = leggi_data(f["giorno"])
        if giorno and inizio and timedelta(0) <= giorno - inizio <= timedelta(days=30):
            conta[giorno] = conta.get(giorno, 0) + 1
    pieni = sorted(g for g, n in conta.items() if n >= 5)
    da = inizio.strftime("%Y-%m-%d") if inizio else ""
    return {"da": da, "al": pieni[-1].strftime("%Y-%m-%d") if pieni else da}


def cartella_sito(cartella):
    """Percorso sul disco di una cartella foto del sito, solo se sta davvero dentro img/trekking."""
    base = os.path.join(SITO, "img", "trekking")
    percorso = os.path.normpath(os.path.join(SITO, cartella or ""))
    return percorso if percorso.startswith(base + os.sep) else None


def leggi_scelte():
    dati = {"scelte": {}, "pubblicate": {}, "ignorate": []}
    try:
        with open(SCELTE, encoding="utf-8") as f:
            dati.update(json.load(f))
    except FileNotFoundError:
        pass
    return dati


def scrivi_scelte(dati):
    with open(SCELTE + ".tmp", "w", encoding="utf-8") as f:
        json.dump(dati, f, ensure_ascii=False, indent=1)
    os.replace(SCELTE + ".tmp", SCELTE)


# ------------------------------------------------------------------ foto dell'archivio
def quando(percorso, nome):
    """Momento dello scatto: dati della foto, poi il nome (IMG_20250704_103840, IMG-20250704-WA0001)."""
    try:
        with Image.open(percorso) as im:
            exif = im.getexif()
            testo = exif.get_ifd(0x8769).get(0x9003) or exif.get(0x0132)
        return datetime.strptime(str(testo).strip("\x00 "), "%Y:%m:%d %H:%M:%S"), True
    except Exception:
        pass
    m = re.search(r"(20\d\d)(\d\d)(\d\d)[_-]?(\d{6})?", nome)
    if m:
        try:
            return datetime.strptime("".join(m.group(1, 2, 3)) + (m.group(4) or "235959"), "%Y%m%d%H%M%S"), bool(m.group(4))
        except ValueError:
            pass
    return None, False


elenchi = {}   # id dell'uscita -> (cartelle lette, foto)


def foto_uscita(uscita):
    with blocco:
        if uscita["id"] in elenchi:
            return elenchi[uscita["id"]][1]
    trovate, viste = [], set()
    base = lungo(ARCHIVIO)
    for cartella in uscita["archivio"]:
        for radice, sotto, files in os.walk(os.path.join(base, cartella)):
            sotto.sort()
            for nome in sorted(files):
                if not nome.lower().endswith(ESTENSIONI):
                    continue
                percorso = os.path.join(radice, nome)
                doppia = (nome.lower(), os.path.getsize(percorso))   # la stessa foto in due cartelle si mostra una volta
                if doppia in viste:
                    continue
                viste.add(doppia)
                trovate.append((percorso, nome))
    with ThreadPoolExecutor(8) as pool:
        momenti = list(pool.map(lambda x: quando(*x), trovate))
    foto = []
    for (percorso, nome), (momento, ora) in zip(trovate, momenti):
        rel = os.path.relpath(percorso, base).replace("\\", "/")
        foto.append({"p": rel, "giorno": momento.strftime("%d/%m/%Y") if momento else "",
                     "ora": momento.strftime("%H:%M") if momento and ora else "",
                     "_o": (momento or datetime.max, rel)})
    foto.sort(key=lambda f: f.pop("_o"))
    with blocco:
        elenchi[uscita["id"]] = (uscita["archivio"], foto)
    return foto


def foto_archivio(rel):
    """Percorso di una foto dell'archivio; None se l'indirizzo esce dalla cartella o non è una foto."""
    base = os.path.abspath(ARCHIVIO)
    percorso = os.path.normpath(os.path.join(base, rel or ""))
    if not percorso.startswith(base + os.sep) or not percorso.lower().endswith(ESTENSIONI):
        return None
    percorso = lungo(percorso)
    return percorso if os.path.isfile(percorso) else None


def anteprima(percorso, lato):
    s = os.stat(percorso)
    nome = hashlib.sha1(f"{percorso}|{s.st_size}|{s.st_mtime_ns}|{lato}".encode()).hexdigest() + ".jpg"
    copia = os.path.join(CACHE, nome)
    if not os.path.exists(copia):
        os.makedirs(CACHE, exist_ok=True)
        with Image.open(percorso) as im:
            im.draft("RGB", (lato, lato))   # i JPG si aprono già rimpiccioliti: molto più veloce
            im = ImageOps.exif_transpose(im).convert("RGB")
            im.thumbnail((lato, lato), Image.LANCZOS)
            provvisorio = f"{copia}.{threading.get_ident()}"
            im.save(provvisorio, "JPEG", quality=80)
        os.replace(provvisorio, copia)
    with open(copia, "rb") as f:
        return f.read()


# ------------------------------------------------------------------ pubblicazione
def file_pubblicati(cartella):
    if not os.path.isdir(cartella):
        return {}
    return {e.name: e.stat().st_size for e in os.scandir(cartella) if e.is_file() and PUBBLICATA.match(e.name)}


def riprova(azione, *argomenti):
    """IntelliJ, OneDrive o l'antivirus possono tenere aperto un file per un attimo: si riprova per 5 secondi."""
    for tentativo in range(20):
        try:
            return azione(*argomenti)
        except PermissionError:
            if tentativo == 19:
                raise ValueError(f"Un altro programma sta usando {os.path.basename(argomenti[-1])}: chiudilo e riprova.")
            time.sleep(0.25)


def riduci(origine, lavoro, numero):
    # Le foto ricevute su WhatsApp (IMG-20240317-WA0086.jpg) di solito le ha scattate un'altra persona: firma senza ©
    mia = not re.search(r"-WA\d+", os.path.basename(origine))
    with Image.open(origine) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")
        im.info.clear()   # niente posizione GPS né altri dati nascosti nelle foto del sito
        for lato, qualita, cartella in ((misure.LATO_GRANDE, misure.QUALITA_GRANDE, lavoro),
                                        (misure.LATO_MINI, misure.QUALITA_MINI, os.path.join(lavoro, "mini"))):
            copia = im.copy()
            copia.thumbnail((lato, lato), Image.LANCZOS)
            misure.firma(copia, mia).save(os.path.join(cartella, f"{numero}.webp"), "WEBP", quality=qualita, method=6)


def pubblica(cartella):
    """Riduce le foto scelte e le mette nel sito, numerate da 1. Prima prepara tutto, poi sostituisce."""
    destinazione = cartella_sito(cartella)
    dati = leggi_scelte()
    scelte = dati["scelte"].get(cartella, [])
    if not destinazione or not scelte:
        raise ValueError("Non hai scelto nessuna foto.")
    origini = [foto_archivio(p) for p in scelte]
    mancanti = [p for p, o in zip(scelte, origini) if not o]
    if mancanti:
        raise ValueError("Non trovo più nell'archivio: " + ", ".join(mancanti))

    lavoro = tempfile.mkdtemp(prefix="scegli-foto-")
    try:
        os.makedirs(os.path.join(lavoro, "mini"))
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(lambda x: riduci(x[1], lavoro, x[0]), enumerate(origini, 1)))

        presenti = file_pubblicati(destinazione)
        messe_da_qui = dati["pubblicate"].get(cartella, {}).get("file", {})
        a_mano = [n for n, peso in presenti.items() if messe_da_qui.get(n) != peso]
        if a_mano:   # non le ha messe questo strumento: si spostano, non si cancellano
            tolte = os.path.join(TOLTE, datetime.now().strftime("%Y-%m-%d_%H%M%S"), *cartella.split("/")[2:])
            os.makedirs(tolte)
            for n in a_mano:
                riprova(shutil.copy2, os.path.join(destinazione, n), os.path.join(tolte, n))
                riprova(os.remove, os.path.join(destinazione, n))
        mini = os.path.join(destinazione, "mini")
        os.makedirs(mini, exist_ok=True)
        nuovi = {f"{i}.webp" for i in range(1, len(scelte) + 1)}
        for cartella_da, cartella_a in ((lavoro, destinazione), (os.path.join(lavoro, "mini"), mini)):
            for n in nuovi:   # prima si scrivono le nuove, poi si tolgono quelle in più: mai buchi
                riprova(shutil.copyfile, os.path.join(cartella_da, n), os.path.join(cartella_a, n))
            for n in set(file_pubblicati(cartella_a)) - nuovi:
                riprova(os.remove, os.path.join(cartella_a, n))
        dati["pubblicate"][cartella] = {"foto": scelte, "file": file_pubblicati(destinazione)}
        scrivi_scelte(dati)
        misure.aggiorna_conteggio()
        return {"pubblicate": scelte, "spostate": len(a_mano)}
    finally:
        shutil.rmtree(lavoro, ignore_errors=True)


# ------------------------------------------------------------------ pagina
class Pagina(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    uscite, avviso = [], ""

    def log_message(self, *a):
        pass

    def rispondi(self, corpo, tipo="application/json; charset=utf-8", stato=200, tieni=False):
        if not isinstance(corpo, bytes):
            corpo = json.dumps(corpo, ensure_ascii=False).encode("utf-8")
        self.send_response(stato)
        self.send_header("Content-Type", tipo)
        self.send_header("Content-Length", str(len(corpo)))
        self.send_header("Cache-Control", "max-age=86400" if tieni else "no-store")
        self.end_headers()
        try:
            self.wfile.write(corpo)
        except ConnectionError:
            pass   # hai cambiato uscita mentre caricava

    def da_qui(self):
        """Risponde solo a questa pagina: nessun altro sito aperto nel browser può usarla."""
        host = f"localhost:{self.server.server_port}"
        origine = self.headers.get("Origin")
        return self.headers.get("Host") == host and origine in (None, f"http://{host}")

    def file_sito(self, percorso):
        """Il sito così com'è sul PC, sotto /sito/: serve per l'anteprima e per la pagina admin."""
        relativo = os.path.normpath(unquote(percorso) or "index.html")
        intero = os.path.normpath(os.path.join(SITO, relativo))
        if not intero.startswith(SITO + os.sep) or relativo.startswith(".") or not os.path.isfile(intero):
            return self.rispondi({"errore": "non trovato"}, stato=404)
        tipo = {".js": "text/javascript", ".webp": "image/webp", ".woff2": "font/woff2", ".svg": "image/svg+xml"}.get(
            os.path.splitext(intero)[1].lower()) or mimetypes.guess_type(intero)[0] or "application/octet-stream"
        with open(intero, "rb") as f:
            self.rispondi(f.read(), tipo + ("; charset=utf-8" if tipo.startswith("text/") else ""))

    def do_GET(self):
        if not self.da_qui():
            return self.rispondi({"errore": "non permesso"}, stato=403)
        url = urlparse(self.path)
        q = {k: v[0] for k, v in parse_qs(url.query).items()}
        try:
            if url.path == "/":
                with open(os.path.join(SITO, "py", "scegli-foto.html"), "rb") as f:
                    return self.rispondi(f.read(), "text/html; charset=utf-8")
            if url.path.startswith("/sito/"):
                return self.file_sito(url.path[6:])
            if url.path == "/api/uscite":
                with blocco:
                    if "aggiorna" in q:
                        Pagina.avviso = aggiorna_dati()
                        Pagina.uscite = carica_uscite()
                        for u in self.uscite:   # se le cartelle abbinate sono cambiate, l'elenco delle foto si rilegge
                            if elenchi.get(u["id"], (u["archivio"],))[0] != u["archivio"]:
                                del elenchi[u["id"]]
                dati = leggi_scelte()
                return self.rispondi({"avviso": self.avviso, "uscite": [{**u, "ignorata": u["archivio"][0] in dati["ignorate"] if u.get("mancante") else False, "gruppi": [{**g, "scelte": dati["scelte"].get(g["cartella"], []),
                                                        "pubblicate": dati["pubblicate"].get(g["cartella"], {}).get("foto", [])}
                                                       for g in u["gruppi"]]} for u in self.uscite]})
            if url.path == "/api/periodo":
                uscita = next((u for u in self.uscite if u["id"] == q.get("u") and u.get("mancante")), None)
                return self.rispondi(periodo(uscita) if uscita else {})
            if url.path == "/api/foto":
                uscita = next((u for u in self.uscite if u["id"] == q.get("u")), None)
                return self.rispondi(foto_uscita(uscita) if uscita else [])
            if url.path in ("/mini", "/grande"):
                percorso = foto_archivio(q.get("p"))
                if percorso:
                    return self.rispondi(anteprima(percorso, 360 if url.path == "/mini" else 1600), "image/jpeg", tieni=True)
            self.rispondi({"errore": "non trovato"}, stato=404)
        except Exception as e:
            self.rispondi({"errore": str(e)}, stato=500)

    def do_POST(self):
        lunghezza = int(self.headers.get("Content-Length") or 0)
        corpo = self.rfile.read(min(lunghezza, 1_000_000))
        if not self.da_qui() or self.headers.get("Content-Type") != "application/json":
            return self.rispondi({"errore": "non permesso"}, stato=403)
        try:
            dati = json.loads(corpo)
            if self.path == "/api/ignora":
                nome = next(u for u in self.uscite if u["id"] == dati["id"] and u.get("mancante"))["archivio"][0]
                with blocco:
                    tutto = leggi_scelte()
                    tutto["ignorate"] = [n for n in tutto["ignorate"] if n != nome] + ([nome] if dati["ignora"] else [])
                    scrivi_scelte(tutto)
                return self.rispondi({"ok": True})
            gruppo = next(g for u in self.uscite for g in u["gruppi"] if g["cartella"] == dati["cartella"])
            with blocco:
                if self.path == "/api/scelte":
                    foto = list(dict.fromkeys(dati["foto"]))
                    if len(foto) > gruppo["limite"] or not all(foto_archivio(p) for p in foto):
                        raise ValueError("Scelta non valida.")
                    tutto = leggi_scelte()
                    tutto["scelte"][gruppo["cartella"]] = foto
                    scrivi_scelte(tutto)
                    return self.rispondi({"ok": True})
                if self.path == "/api/pubblica":
                    return self.rispondi(pubblica(gruppo["cartella"]))
            self.rispondi({"errore": "non trovato"}, stato=404)
        except StopIteration:
            self.rispondi({"errore": "Uscita non trovata."}, stato=400)
        except Exception as e:
            self.rispondi({"errore": str(e)}, stato=400)


def main():
    if not os.path.isdir(ARCHIVIO):
        sys.exit(f"Non trovo la cartella delle foto: {ARCHIVIO}")
    print("Leggo le uscite da Firebase…", flush=True)
    Pagina.avviso = aggiorna_dati()
    misure.aggiorna_conteggio()
    Pagina.uscite = carica_uscite()
    server = ThreadingHTTPServer(("127.0.0.1", PORTA), Pagina)
    server.daemon_threads = True
    indirizzo = f"http://localhost:{PORTA}/"   # "localhost" e non 127.0.0.1: così resta l'accesso alla pagina admin
    print(f"Pagina aperta su {indirizzo}\nPer chiudere premi Ctrl+C.", flush=True)
    senza = [u["titolo"] for u in Pagina.uscite if not u["archivio"]]
    if senza:
        print("Uscite senza cartella nell'archivio:", ", ".join(senza), flush=True)
    if "--non-aprire" not in sys.argv:
        threading.Timer(0.5, webbrowser.open, [indirizzo]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("Chiuso. Le scelte sono salvate.")


if __name__ == "__main__":
    main()
