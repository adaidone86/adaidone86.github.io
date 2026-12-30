"""
Crea i confini semplificati per le cartine 3D della pagina Trekking. Serve solo se cambiano, o per una nazione nuova. Uso:
    python py/cartina-regioni.py italia     limits_IT_regions.geojson
    python py/cartina-regioni.py spagna     geoBoundaries-ESP-ADM1_simplified.geojson
    python py/cartina-regioni.py portogallo geoBoundaries-PRT-ADM1_simplified.geojson
Italia: https://github.com/openpolis/geojson-italy (dati ISTAT, licenza CC BY).
Spagna (IGN, CC BY 4.0) e Portogallo (DG Territorio, ODbL 1.0): https://www.geoboundaries.org
Per una nazione nuova: aggiungerla qui in NAZIONI e in NAZIONI di js/cartina.js.

I confini tra due regioni sono semplificati UNA volta sola e usati da entrambe: così non restano fessure.
Coordinate salvate: x = (lon - LON0) * KX,  y = (LAT0 - lat) * KY  (numeri interi, le stesse formule in js/cartina.js).
"""
import json
import math
import os
import sys

# "base" = LON0, LAT0, KX, KY. Italia: 743 = 1000 * cos(42°); KY più basso di 1000: la cartina è vista inclinata
# "riquadri": isole lontane, disegnate accanto alla terraferma con una base tutta loro
NAZIONI = {
    "italia": {"file": "regioni.json", "campo": "reg_name", "base": (6.5, 47.2, 743, 850),
               "nomi": {"Valle d'Aosta/Vallée d'Aoste": "Valle d'Aosta", "Trentino-Alto Adige/Südtirol": "Trentino-Alto Adige"}},
    "spagna": {"file": "spagna.json", "campo": "shapeName", "base": (-9.3, 43.8, 660, 732),
               "vista": [-225, -1250, 9450, 10700],
               "riquadri": {"Canarie": (-18.555, 38.846, 760, 732)},
               "nomi": {"Ciudad Autónoma de Melilla": "Melilla", "Ciudad Autónoma de Ceuta": "Ceuta", "País Vasco/Euskadi": "Paesi Baschi",
                        "Comunidad Foral de Navarra": "Navarra", "Región de Murcia": "Murcia", "Comunidad de Madrid": "Madrid",
                        "Galicia": "Galizia", "Comunitat Valenciana": "Comunità Valenciana", "Cataluña/Catalunya": "Catalogna",
                        "Castilla-La Mancha": "Castiglia-La Mancia", "Castilla y León": "Castiglia e León", "Illes Balears": "Baleari",
                        "Principado de Asturias": "Asturie", "Aragón": "Aragona", "Andalucía": "Andalusia", "Canarias": "Canarie"}},
    "portogallo": {"file": "portogallo.json", "campo": "shapeName", "base": (-12.459, 42.15, 1453, 1600),
                   "vista": [-165, -1190, 9450, 10700],
                   "riquadri": {"Madeira": (-17.624, 35.93, 1980, 2000), "Azzorre": (-31.44, 41.136, 587, 640)},
                   "nomi": {"Região Autónoma da Madeira": "Madeira", "Região Autónoma dos Açores": "Azzorre", "LISBOA": "Lisbona"}},
}
TOLLERANZA = 0.004          # gradi
MARGINE = 260               # spazio tra le isole e la cornice del riquadro
AREA_MINIMA = 0.001         # gradi quadrati (circa 9 km²): le isole più piccole non si disegnano

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def nome_giusto(nome, nomi):
    try:
        nome = nome.encode("latin-1").decode("utf-8")   # il file del Portogallo ha gli accenti rovinati
    except UnicodeError:
        pass
    if nome in nomi:
        return nomi[nome]
    return " ".join(p if p in ("do", "da", "de") else p.capitalize() for p in nome.lower().split()) if nome.isupper() else nome


def area(p):
    return abs(sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1]))) / 2


def semplifica(p):
    """Douglas-Peucker: toglie i punti che si scostano meno della tolleranza."""
    tieni = {0, len(p) - 1}
    pila = [(0, len(p) - 1)]
    while pila:
        i, j = pila.pop()
        (ax, ay), (bx, by) = p[i], p[j]
        lung = math.hypot(bx - ax, by - ay)
        peggio, k = 0, None
        for n in range(i + 1, j):
            x, y = p[n]
            d = abs((bx - ax) * (ay - y) - (ax - x) * (by - ay)) / lung if lung else math.hypot(x - ax, y - ay)
            if d > peggio:
                peggio, k = d, n
        if peggio > TOLLERANZA:
            tieni |= {k}
            pila += [(i, k), (k, j)]
    return [p[n] for n in sorted(tieni)]


def main(nazione, percorso):
    conf = NAZIONI[nazione]
    uscita = os.path.join(SITO, "dati", "trekking", conf["file"])
    with open(percorso, encoding="utf-8") as f:
        geo = json.load(f)
    regioni, vicini = [], {}
    for el in geo["features"]:
        nome = nome_giusto(el["properties"][conf["campo"]], conf["nomi"])
        g = el["geometry"]
        poligoni = g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]
        anelli = []
        for pol in poligoni:
            for a in pol:
                a = [(round(x, 5), round(y, 5)) for x, y, *_ in a]
                a = [q for n, q in enumerate(a) if n == 0 or q != a[n - 1]]
                if a[0] == a[-1]:
                    a.pop()
                if len(a) > 3 and area(a) >= AREA_MINIMA:
                    anelli.append(a)
        if not anelli:
            continue
        regioni.append((nome, anelli))
        for a in anelli:
            for q, r in zip(a, a[1:] + a[:1]):
                vicini.setdefault(q, set()).add(r)
                vicini.setdefault(r, set()).add(q)

    memoria = {}
    def arco(p):
        chiave = tuple(p) if (p[0], p[1]) <= (p[-1], p[-2]) else tuple(reversed(p))
        if chiave not in memoria:
            memoria[chiave] = semplifica(list(chiave))
        s = memoria[chiave]
        return s if chiave == tuple(p) else s[::-1]

    fuori, riquadri = [], []
    for nome, anelli in regioni:
        righe = []
        lon0, lat0, kx, ky = conf.get("riquadri", {}).get(nome, conf["base"])
        for a in anelli:
            nodi = [n for n, q in enumerate(a) if len(vicini[q]) > 2]   # dove si incontrano più confini
            if len(nodi) < 2:
                n0 = nodi[0] if nodi else a.index(min(a))
                lontano = max(range(len(a)), key=lambda n: math.dist(a[n], a[n0]))
                nodi = sorted({n0, lontano})
            finito = []
            for n, m in zip(nodi, nodi[1:] + [nodi[0] + len(a)]):
                finito += arco([a[k % len(a)] for k in range(n, m + 1)])[:-1]
            if len(finito) > 2:
                righe.append([v for x, y in finito for v in (round((x - lon0) * kx), round((lat0 - y) * ky))])
        righe.sort(key=len, reverse=True)
        fuori.append({"nome": nome, "anelli": righe})
        if nome in conf.get("riquadri", {}):
            xs, ys = [v for r in righe for v in r[::2]], [v for r in righe for v in r[1::2]]
            punti = [q for a in anelli for q in a]
            riquadri.append({"lon0": lon0, "lat0": lat0, "kx": kx, "ky": ky,
                             "zona": [round(f(q[i] for q in punti) + s, 2) for f, s in ((min, -0.3), (max, 0.3)) for i in (0, 1)],
                             "cornice": [min(xs) - MARGINE, min(ys) - MARGINE, max(xs) - min(xs) + 2 * MARGINE, max(ys) - min(ys) + 2 * MARGINE]})
    lon0, lat0, kx, ky = conf["base"]
    dati = {"lon0": lon0, "lat0": lat0, "kx": kx, "ky": ky}
    if "vista" in conf:
        dati |= {"vista": conf["vista"], "riquadri": riquadri}
    with open(uscita, "w", encoding="utf-8", newline="") as f:
        json.dump({**dati, "regioni": fuori}, f, ensure_ascii=False, separators=(",", ":"))
    print(sum(len(r) // 2 for x in fuori for r in x["anelli"]), "punti,", round(os.path.getsize(uscita) / 1024), "KB")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
