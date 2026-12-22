"""
Crea v2/dati/vinili/vinili.json (usato dalla versione 2 del sito): l'elenco di tutti i vinili in un unico file,
così la pagina Vinili fa UNA sola richiesta invece di chiedere a GitHub
l'elenco delle cartelle e poi un info.json per disco.

Da lanciare ogni volta che aggiungi o modifichi un vinile:
    python py/indice-vinili.py

Legge img/vinile/<cartella>/info.json e aggiunge per ogni disco:
  - "cartella": il nome della cartella
  - "cover":    il percorso della copertina (cover.jpg)
  - "retro":    il percorso del retro della copertina, se nella cartella c'è retro.jpg
  - "video":    lasciato solo se è un link YouTube o un file .mp4 che esiste davvero
"""
import json
import os

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CARTELLA_VINILI = os.path.join(SITO, "img", "vinile")
USCITA = os.path.join(SITO, "v2", "dati", "vinili", "vinili.json")


def video_valido(video):
    if not video:
        return ""
    if "youtube.com" in video or "youtu.be" in video:
        return video
    if video.lower().endswith(".mp4") and os.path.exists(os.path.join(SITO, video)):
        return video
    return ""


def main():
    vinili, problemi = [], []
    for cartella in sorted(os.listdir(CARTELLA_VINILI)):
        percorso = os.path.join(CARTELLA_VINILI, cartella)
        info = os.path.join(percorso, "info.json")
        if not os.path.isdir(percorso):
            continue
        if not os.path.exists(info):
            problemi.append(f"{cartella}: manca info.json")
            continue
        try:
            with open(info, encoding="utf-8") as f:
                dati = json.load(f)
        except Exception as e:
            problemi.append(f"{cartella}: info.json non valido ({e})")
            continue
        if not os.path.exists(os.path.join(percorso, "cover.jpg")):
            problemi.append(f"{cartella}: manca cover.jpg")

        dati["cartella"] = cartella
        dati["cover"] = f"img/vinile/{cartella}/cover.jpg"
        if os.path.exists(os.path.join(percorso, "retro.jpg")):
            dati["retro"] = f"img/vinile/{cartella}/retro.jpg"
        dati["video"] = video_valido(dati.get("video", ""))
        vinili.append(dati)

    vinili.sort(key=lambda d: (d.get("artista", "").lower(), d.get("anno", "")))
    os.makedirs(os.path.dirname(USCITA), exist_ok=True)
    with open(USCITA, "w", encoding="utf-8") as f:
        json.dump(vinili, f, ensure_ascii=False, indent=1)

    print(f"Creato {os.path.relpath(USCITA, SITO)} con {len(vinili)} vinili.")
    for p in problemi:
        print(f"  ⚠️ {p}")


if __name__ == "__main__":
    main()
