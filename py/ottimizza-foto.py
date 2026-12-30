"""
Ottimizza le foto dei trekking per il sito.

Per ogni foto numerata (1.jpg, 2.jpg, ...) dentro img/trekking/<cartella>/ (anche nelle
sottocartelle dei viaggi, es. madeira/g01/):
  - salva una copia dell'originale nella cartella di BACKUP (fuori dal sito)
  - crea N.webp       : lato lungo 1600 px, qualità 75  (foto grande della galleria)
  - crea mini/N.webp  : lato lungo 320 px,  qualità 70  (miniatura della striscia)
  - scrive la firma (FIRMA) sopra tutte e due
  - cancella N.jpg dal sito (l'originale resta nel backup)

Si può rilanciare quando vuoi: le foto già convertite vengono saltate.
Non sovrascrive mai una foto già pubblicata: se il numero è già usato da un'altra foto, la lascia
dov'è e lo segnala (di solito basta lanciare rinomina.py). Nemmeno gli originali nel backup vengono
sovrascritti: se il numero è occupato, il nuovo si salva come "N-2.jpg".
Flusso per un nuovo trekking:
  1. copia le foto nella cartella e lancia rinomina.py lì dentro (1.jpg, 2.jpg, ...)
  2. lancia questo script dalla cartella principale del sito:
       python py/ottimizza-foto.py
Quante foto ha ogni cartella lo scrive da solo in dati/trekking/foto.json, che il sito legge.

Richiede Pillow:  pip install pillow
"""
import filecmp
import json
import os
import re
import shutil
import sys
from concurrent.futures import ProcessPoolExecutor

from PIL import Image, ImageDraw, ImageFont, ImageOps

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARTELLA_FOTO = os.path.join(SITO, "img", "trekking")
BACKUP = os.path.join(os.path.dirname(SITO), "foto-originali", "trekking")
CONTEGGIO = os.path.join(SITO, "dati", "trekking", "foto.json")

LATO_GRANDE, QUALITA_GRANDE = 1600, 75
LATO_MINI, QUALITA_MINI = 320, 70

# La firma sopra le foto: grande e leggera di traverso, piccola e leggibile in basso a destra
FIRMA, FIRMA_SITO = "Antonino Daidone", "adaidone86.github.io"
FORZA_FIRMA = 46   # da 0 (invisibile) a 255 (piena): quanto si vede quella di traverso

FOTO_NUMERATA = re.compile(r"^\d+\.(jpe?g|png)$", re.IGNORECASE)


def carattere(misura):
    for nome in ("segoeuib.ttf", "arialbd.ttf", "DejaVuSans-Bold.ttf"):
        try:
            return ImageFont.truetype(nome, misura)
        except OSError:
            pass
    return ImageFont.load_default(misura)


def firma(im, mia=True):
    """Restituisce la foto con la firma. mia=False: senza ©, per le foto scattate da altri."""
    largo, alto = im.size
    lato = max(largo, alto)
    velo = Image.new("RGBA", im.size, (0, 0, 0, 0))

    # di traverso, al centro: tagliare un angolo non basta a toglierla
    grande = carattere(max(12, round(min(largo, alto) * 0.105)))
    x0, y0, x1, y1 = grande.getbbox(FIRMA)
    margine = max(2, lato // 200)
    riga = Image.new("RGBA", (x1 - x0 + 2 * margine, y1 - y0 + 2 * margine), (0, 0, 0, 0))
    ImageDraw.Draw(riga).text((margine - x0, margine - y0), FIRMA, font=grande, fill=(255, 255, 255, FORZA_FIRMA),
                              stroke_width=max(1, lato // 800), stroke_fill=(0, 0, 0, FORZA_FIRMA // 2))
    riga = riga.rotate(24, expand=True, resample=Image.BICUBIC)
    velo.alpha_composite(riga, (max(0, (largo - riga.width) // 2), max(0, (alto - riga.height) // 2)))

    # in basso a destra (sulle miniature sarebbe illeggibile)
    if lato > 600:
        piccolo = carattere(round(lato * 0.017))
        testo = f"{'© ' if mia else ''}{FIRMA} · {FIRMA_SITO}"
        ImageDraw.Draw(velo).text((largo - lato * 0.015, alto - lato * 0.012), testo, font=piccolo, anchor="rb",
                                  fill=(255, 255, 255, 215), stroke_width=max(1, lato // 800), stroke_fill=(0, 0, 0, 120))
    return Image.alpha_composite(im.convert("RGBA"), velo).convert("RGB")


def aggiorna_conteggio():
    """Conta le foto pronte (1.webp, 2.webp, ... senza buchi) di ogni cartella e le scrive in foto.json."""
    conteggio = {}
    for cartella, sottocartelle, files in os.walk(CARTELLA_FOTO):
        sottocartelle[:] = sorted(d for d in sottocartelle if d != "mini")
        presenti, n = set(files), 0
        while f"{n + 1}.webp" in presenti:
            n += 1
        if n:
            conteggio[os.path.relpath(cartella, SITO).replace("\\", "/")] = n
    testo = json.dumps(conteggio, ensure_ascii=False, indent=1, sort_keys=True) + "\n"
    try:
        with open(CONTEGGIO, encoding="utf-8") as f:
            if f.read() == testo:
                return conteggio
    except FileNotFoundError:
        pass
    with open(CONTEGGIO + ".tmp", "w", encoding="utf-8", newline="\n") as f:
        f.write(testo)
    os.replace(CONTEGGIO + ".tmp", CONTEGGIO)
    return conteggio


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
        firma(g).save(grande, "WEBP", quality=QUALITA_GRANDE, method=6)

        os.makedirs(os.path.dirname(mini), exist_ok=True)
        m = im.copy()
        m.thumbnail((LATO_MINI, LATO_MINI), Image.LANCZOS)
        firma(m).save(mini, "WEBP", quality=QUALITA_MINI, method=6)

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
        aggiorna_conteggio()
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

    aggiorna_conteggio()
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
