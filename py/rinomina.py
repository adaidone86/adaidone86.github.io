"""
Rinomina le foto di una cartella in 1.jpg, 2.jpg, 3.jpg, ...

Copia questo script nella cartella delle foto e lancialo lì (oppure passa la
cartella come argomento:  python rinomina.py img/trekking/nuovo-trekking).

- L'ordine è quello "naturale": IMG_2 viene prima di IMG_10
  (l'ordine alfabetico semplice metteva IMG_10 prima di IMG_2)
- Tutte le foto diventano .jpg minuscolo (.JPG, .jpeg, .JPEG -> .jpg);
  le .png restano .png
- Non sovrascrive mai niente: rinomina prima con nomi temporanei, poi con quelli finali
- Se nella cartella ci sono già foto ottimizzate (1.webp, 2.webp, ...) continua dal numero
  successivo: così si possono aggiungere foto a un trekking già pubblicato
- Tocca solo le immagini (non lo script stesso, né file come desktop.ini)

Dopo, dalla cartella principale del sito:  python py/ottimizza-foto.py
"""
import os
import re
import sys

ESTENSIONI = {".jpg": ".jpg", ".jpeg": ".jpg", ".png": ".png"}


def ordine_naturale(nome):
    return [int(p) if p.isdigit() else p.lower() for p in re.split(r"(\d+)", nome)]


def ultima_ottimizzata(cartella):
    """Il numero più alto tra le foto già convertite in .webp (0 se non ce ne sono)."""
    numeri = [int(m.group(1)) for m in (re.fullmatch(r"(\d+)\.webp", f, re.IGNORECASE) for f in os.listdir(cartella)) if m]
    return max(numeri, default=0)


def rinomina_file(cartella):
    nome_script = os.path.basename(__file__)
    foto = [f for f in os.listdir(cartella)
            if os.path.isfile(os.path.join(cartella, f))
            and f != nome_script
            and os.path.splitext(f)[1].lower() in ESTENSIONI]
    foto.sort(key=ordine_naturale)

    print(f"Trovate {len(foto)} foto da rinominare in {cartella}")
    gia_presenti = ultima_ottimizzata(cartella)
    if gia_presenti:
        print(f"Ci sono già foto ottimizzate fino alla {gia_presenti}: le nuove partono da {gia_presenti + 1}")
    print()

    # 1. nomi temporanei (evita di sovrascrivere un file che si chiama già "2.jpg")
    temporanei = []
    for i, nome in enumerate(foto):
        tmp = f"__tmp_rinomina_{i}{os.path.splitext(nome)[1]}"
        os.rename(os.path.join(cartella, nome), os.path.join(cartella, tmp))
        temporanei.append((nome, tmp))

    # 2. nomi finali
    for numero, (originale, tmp) in enumerate(temporanei, gia_presenti + 1):
        estensione = ESTENSIONI[os.path.splitext(tmp)[1].lower()]
        nuovo = f"{numero}{estensione}"
        os.rename(os.path.join(cartella, tmp), os.path.join(cartella, nuovo))
        print(f"Rinominato: {originale}  -->  {nuovo}")

    print(f"\nOperazione completata! Dopo ottimizza-foto.py, nella pagina admin metti \"Numero foto\": {gia_presenti + len(foto)}")


if __name__ == "__main__":
    cartella = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.abspath(__file__))
    rinomina_file(os.path.abspath(cartella))
