"""
Ottimizza le foto dei trekking per il sito.

Per ogni foto numerata (1.jpg, 2.jpg, ...) dentro img/trekking/<cartella>/ (anche nelle
sottocartelle dei viaggi, es. madeira/g01/):
  - salva una copia dell'originale nella cartella di BACKUP (fuori dal sito)
  - crea N.webp       : lato lungo 1600 px, qualità 75  (foto grande della galleria)
  - crea mini/N.webp  : lato lungo 320 px,  qualità 70  (miniatura della striscia)
  - cancella N.jpg dal sito (l'originale resta nel backup)

Si può rilanciare quando vuoi: le foto già convertite vengono saltate.
Flusso per un nuovo trekking:
  1. copia le foto nella cartella e lancia rinomina.py lì dentro (1.jpg, 2.jpg, ...)
  2. lancia questo script dalla cartella principale del sito:
       python py/ottimizza-foto.py
  3. nel JSON metti "numero_foto" = quante foto ci sono

Richiede Pillow:  pip install pillow
"""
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


def converti(percorso):
    cartella, nome = os.path.split(percorso)
    numero = os.path.splitext(nome)[0]
    grande = os.path.join(cartella, f"{numero}.webp")
    mini = os.path.join(cartella, "mini", f"{numero}.webp")

    # 1. backup dell'originale (prima di tutto)
    relativo = os.path.relpath(percorso, CARTELLA_FOTO)
    copia = os.path.join(BACKUP, relativo)
    if not os.path.exists(copia):
        os.makedirs(os.path.dirname(copia), exist_ok=True)
        shutil.copy2(percorso, copia)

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
    return os.path.getsize(copia), os.path.getsize(grande) + os.path.getsize(mini)


def main():
    foto = sorted(trova_foto())
    if not foto:
        print("Nessuna foto da convertire: è tutto già ottimizzato.")
        return
    print(f"Foto da convertire: {len(foto)}")
    print(f"Backup degli originali in: {BACKUP}\n")

    prima = dopo = errori = 0
    with ProcessPoolExecutor() as pool:
        for i, (p, risultato) in enumerate(zip(foto, pool.map(converti, foto, chunksize=4)), 1):
            prima += risultato[0]
            dopo += risultato[1]
            if i % 100 == 0 or i == len(foto):
                print(f"  {i}/{len(foto)}  ({prima / 1e6:.0f} MB -> {dopo / 1e6:.0f} MB)")

    print(f"\nFatto: {prima / 1e9:.2f} GB -> {dopo / 1e6:.0f} MB")


if __name__ == "__main__":
    try:
        main()
    except Exception as e:  # mostra l'errore in modo leggibile
        print(f"Errore: {e}", file=sys.stderr)
        sys.exit(1)
