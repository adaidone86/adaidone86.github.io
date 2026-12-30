"""
Prepara per il sito le foto che fai tu ai vinili: retro, etichette dei dischi, interno e cose extra.

  1. python py/foto-vinili.py          la prima volta crea ..\\foto-vinili con una cartella per ogni vinile
  2. metti le foto nella cartella del vinile, chiamandole così (jpg o png):
        retro.jpg            il retro della copertina
        disco-1a.jpg         l'etichetta al centro del disco 1, lato A (poi disco-1b, disco-2a, disco-2b…)
                             con lo stesso lato scritto nella tracklist
        interno.jpg          l'interno, se la copertina si apre
        extra-testi.jpg      una cosa extra: quello che scrivi dopo "extra-" è il nome che si legge sul sito
        logo.png             il logo della band: basta metterlo in uno solo dei suoi dischi (meglio con lo sfondo trasparente)
        fronte.jpg           facoltativa: al posto della copertina di adesso
  3. python py/foto-vinili.py          rimpicciolisce e ritaglia le foto, le mette in img/vinile/<cartella>
                                       e scrive dati/vinili/foto.json, da cui il sito sa quali ci sono

Le foto originali non vengono toccate. Dalle copie sparisce la posizione GPS.
Retro, fronte ed etichette vengono ritagliati quadrati al centro: inquadra dritto e riempi la foto.
"""
import json
import os
import re
import urllib.request

from PIL import Image, ImageOps

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
FOTO = os.path.join(os.path.dirname(SITO), "foto-vinili")
IMG = os.path.join(SITO, "img", "vinile")
ELENCO = os.path.join(SITO, "dati", "vinili", "foto.json")
DB = "https://sito-personale-f0240-default-rtdb.europe-west1.firebasedatabase.app/vinili.json"

# nome -> (lato più lungo in pixel, quadrata). Misure piccole apposta: bastano per il sito, non per una copia
MISURE = {"retro": (800, True), "fronte": (800, True), "disco": (420, True), "interno": (1000, False), "extra": (900, False), "logo": (480, False)}


def cartelle_vinili():
    try:
        dati = json.load(urllib.request.urlopen(DB, timeout=10))
    except Exception:
        with open(os.path.join(SITO, "dati", "backup.json"), encoding="utf-8") as f:
            dati = json.load(f)["vinili"]
    return sorted(v.get("cartella") or k for k, v in dati.items() if v)


def nome_sul_sito(file):
    """'Disco 1 A.JPG' -> 'disco-1a'; None se il nome non si capisce."""
    n = re.sub(r"[^a-z0-9]+", "-", os.path.splitext(file)[0].lower()).strip("-")
    if n in ("retro", "fronte", "interno", "logo"):
        return n
    m = re.fullmatch(r"disco-?(\d)-?([a-z])", n)
    if m:
        return f"disco-{m[1]}{m[2]}"
    return n if re.fullmatch(r"extra-.+", n) else None


def prepara(da, a, tipo):
    lato, quadrata = MISURE[tipo]
    with Image.open(da) as im:
        im = ImageOps.exif_transpose(im).convert("RGBA" if tipo == "logo" else "RGB")
        if quadrata:
            im = ImageOps.fit(im, (min(lato, *im.size),) * 2, Image.LANCZOS)
        else:
            im.thumbnail((lato, lato), Image.LANCZOS)
        im.save(a, "WEBP", quality=78, method=6)


def main():
    nuove, strane = 0, []
    for c in cartelle_vinili():
        os.makedirs(os.path.join(FOTO, c), exist_ok=True)
    for c in sorted(os.listdir(FOTO)):
        origine = os.path.join(FOTO, c)
        if not os.path.isdir(origine):
            continue
        for file in sorted(os.listdir(origine)):
            nome = nome_sul_sito(file)
            if not nome or not file.lower().endswith((".jpg", ".jpeg", ".png", ".webp")):
                strane.append(f"{c}/{file}")
                continue
            da, a = os.path.join(origine, file), os.path.join(IMG, c, nome + ".webp")
            if os.path.exists(a) and os.path.getmtime(a) >= os.path.getmtime(da):
                continue
            os.makedirs(os.path.dirname(a), exist_ok=True)
            prepara(da, a, nome.split("-")[0])
            nuove += 1
            print("  pronta", f"{c}/{nome}.webp")

    elenco = {}
    for c in sorted(os.listdir(IMG)):
        if not os.path.isdir(os.path.join(IMG, c)):
            continue
        nomi = sorted(f[:-5] for f in os.listdir(os.path.join(IMG, c)) if f.endswith(".webp"))
        v = {n: True for n in ("fronte", "retro", "interno", "logo") if n in nomi}
        dischi = [n[6:] for n in nomi if re.fullmatch(r"disco-\d[a-z]", n)]
        extra = [n[6:] for n in nomi if n.startswith("extra-")]
        if dischi:
            v["dischi"] = dischi
        if extra:
            v["extra"] = extra
        if v:
            elenco[c] = v
    os.makedirs(os.path.dirname(ELENCO), exist_ok=True)
    with open(ELENCO, "w", encoding="utf-8", newline="\n") as f:
        json.dump(elenco, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print(f"{nuove} foto preparate. Vinili con foto tue: {len(elenco)}. Le foto vanno in {FOTO}")
    if strane:
        print("Non ho capito questi file (guarda i nomi in cima a py/foto-vinili.py):", *strane, sep="\n  ")


if __name__ == "__main__":
    main()
