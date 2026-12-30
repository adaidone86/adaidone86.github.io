"""
Ottimizza le foto dei trekking per il sito.

Per ogni foto numerata (1.jpg, 2.jpg, ...) dentro img/trekking/<cartella>/ (anche nelle
sottocartelle dei viaggi, es. madeira/g01/):
  - salva una copia dell'originale nella cartella di BACKUP (fuori dal sito)
  - crea N.webp       : lato lungo 1600 px, qualità 75  (foto grande della galleria)
  - crea mini/N.webp  : lato lungo 320 px,  qualità 70  (miniatura della striscia)
  - cancella N.jpg dal sito (l'originale resta nel backup)

Si può rilanciare quando vuoi: le foto già convertite vengono saltate.
Non sovrascrive mai una foto già pubblicata: se il numero è già usato da un'altra foto, la lascia
dov'è e lo segnala (di solito basta lanciare rinomina.py). Nemmeno gli originali nel backup vengono
sovrascritti: se il numero è occupato, il nuovo si salva come "N-2.jpg".
Flusso per un nuovo trekking:
  1. copia le foto nella cartella e lancia rinomina.py lì dentro (1.jpg, 2.jpg, ...)
  2. lancia questo script dalla cartella principale del sito:
       python py/ottimizza-foto.py
  3. nella pagina admin metti "Numero foto" = il numero dell'ultima foto

Richiede Pillow:  pip install pillow
"""
import filecmp
import os
import re
import shutil
import sys
from concurrent.futures import ProcessPoolExecutor

from PIL import Image, ImageOps

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARTELLA_FOTO = os.path.join(SITO, "img", "trekking")
BACKUP = os.path.join(os.path.dirname(SITO), "foto-originali", "trekking")

LATO_GRANDE, QUALITA_GRANDE = 1600, 75
LATO_MINI, QUALITA_MINI = 320, 70

FOTO_NUMERATA = re.compile(r"^\d+\.(jpe?g|png)$", re.IGNORECASE)


def trova_foto():
    for cartella, sottocartelle, files in os.walk(CARTELLA_FOTO):
        # non entrare nelle cartelle delle miniature
        sottocartelle[:] = [d for d in sottocartelle if d != "mini"]
        for nome in files:
            if FOTO_NUMERATA.match(nome):
                yield os.path.join(cartella, nome)


def salva_nel_backup(percorso, copia):
    """Copia l'originale nel backup senza toccare quelli che ci sono; restituisce dove si trova.

    Se la stessa foto è già nel backup con un altro numero (l'hai ripresa da lì) non la ricopia;
    se il numero è occupato da una foto diversa la salva come "N-2.jpg", "N-3.jpg", ...
    """
    cartella = os.path.dirname(copia)
    os.makedirs(cartella, exist_ok=True)
    peso = os.path.getsize(percorso)
    for voce in os.scandir(cartella):
        if voce.is_file() and voce.stat().st_size == peso and filecmp.cmp(percorso, voce.path, shallow=False):
            return voce.path
    base, estensione = os.path.splitext(copia)
    n = 2
    while os.path.exists(copia):
        copia = f"{base}-{n}{estensione}"
        n += 1
    shutil.copy2(percorso, copia)
    return copia


def converti(percorso):
    """Restituisce (peso prima, peso dopo, problema): se c'è un problema la foto non viene toccata."""
    try:
        return converti_foto(percorso)
    except Exception as e:
        return 0, 0, f"non convertita ({e})"


def converti_foto(percorso):
    cartella, nome = os.path.split(percorso)
    numero = os.path.splitext(nome)[0]
    grande = os.path.join(cartella, f"{numero}.webp")
    mini = os.path.join(cartella, "mini", f"{numero}.webp")

    # 1. backup dell'originale (prima di tutto)
    relativo = os.path.relpath(percorso, CARTELLA_FOTO)
    copia = os.path.join(BACKUP, relativo)
    stessa = os.path.exists(copia) and filecmp.cmp(percorso, copia, shallow=False)
    if not stessa:
        if os.path.exists(grande):
            return 0, 0, f"{numero}.webp esiste già ed è un'altra foto"
        copia = salva_nel_backup(percorso, copia)

    # 2. conversione
    with Image.open(percorso) as im:
        im = ImageOps.exif_transpose(im).convert("RGB")  # gira la foto come la vedi sul telefono

        g = im.copy()
        g.thumbnail((LATO_GRANDE, LATO_GRANDE), Image.LANCZOS)
        g.save(grande, "WEBP", quality=QUALITA_GRANDE, method=6)

        os.makedirs(os.path.dirname(mini), exist_ok=True)
        m = im.copy()
        m.thumbnail((LATO_MINI, LATO_MINI), Image.LANCZOS)
        m.save(mini, "WEBP", quality=QUALITA_MINI, method=6)

    # 3. via l'originale dal sito, solo se il backup e le due versioni esistono
    if os.path.exists(copia) and os.path.exists(grande) and os.path.exists(mini):
        os.remove(percorso)
    return os.path.getsize(copia), os.path.getsize(grande) + os.path.getsize(mini), None


def main():
    foto = sorted(trova_foto())
    problemi = []
    # Stesso numero con estensioni diverse (1.jpg e 1.png): diventerebbero lo stesso .webp
    senza_estensione = [os.path.splitext(p)[0].lower() for p in foto]
    doppie = {p for p, s in zip(foto, senza_estensione) if senza_estensione.count(s) > 1}
    problemi += [(p, "c'è un'altra foto con lo stesso numero e un'altra estensione") for p in sorted(doppie)]
    foto = [p for p in foto if p not in doppie]
    if not foto and not problemi:
        print("Nessuna foto da convertire: è tutto già ottimizzato.")
        return
    print(f"Foto da convertire: {len(foto)}")
    print(f"Backup degli originali in: {BACKUP}\n")

    prima = dopo = 0
    with ProcessPoolExecutor() as pool:
        for i, (p, risultato) in enumerate(zip(foto, pool.map(converti, foto, chunksize=4)), 1):
            prima += risultato[0]
            dopo += risultato[1]
            if risultato[2]:
                problemi.append((p, risultato[2]))
            if i % 100 == 0 or i == len(foto):
                print(f"  {i}/{len(foto)}  ({prima / 1e6:.0f} MB -> {dopo / 1e6:.0f} MB)")

    print(f"\nFatto: {prima / 1e9:.2f} GB -> {dopo / 1e6:.0f} MB")
    if problemi:
        print(f"\nATTENZIONE, {len(problemi)} foto lasciate dov'erano:")
        for p, motivo in problemi:
            print(f"  {os.path.relpath(p, SITO)}: {motivo}")
        print("Lancia py/rinomina.py sulla cartella e poi di nuovo questo script.")
        sys.exit(1)


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # mostra l'errore in modo leggibile
        print(f"Errore: {e}", file=sys.stderr)
        sys.exit(1)
