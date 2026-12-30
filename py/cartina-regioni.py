"""
Crea dati/trekking/regioni.json: i confini delle regioni, semplificati, per la cartina 3D della pagina Trekking.
Serve solo se un giorno cambiano i confini. Uso:
    python py/cartina-regioni.py limits_IT_regions.geojson
Il file dei confini viene da https://github.com/openpolis/geojson-italy (dati ISTAT, licenza CC BY).

I confini tra due regioni sono semplificati UNA volta sola e usati da entrambe: così non restano fessure.
Coordinate salvate: x = (lon - LON0) * KX,  y = (LAT0 - lat) * KY  (numeri interi, le stesse formule in js/cartina.js).
"""
import json
import math
import os
import sys

LON0, LAT0 = 6.5, 47.2
KX, KY = 743, 850           # 743 = 1000 * cos(42°); KY più basso di 1000: la cartina è vista inclinata
TOLLERANZA = 0.004          # gradi
AREA_MINIMA = 0.001         # gradi quadrati (circa 9 km²): le isole più piccole non si disegnano

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
USCITA = os.path.join(SITO, "dati", "trekking", "regioni.json")
NOMI = {"Valle d'Aosta/Vallée d'Aoste": "Valle d'Aosta", "Trentino-Alto Adige/Südtirol": "Trentino-Alto Adige"}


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


def main(percorso):
    with open(percorso, encoding="utf-8") as f:
        geo = json.load(f)
    regioni, vicini = [], {}
    for el in geo["features"]:
        nome = el["properties"]["reg_name"]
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
        regioni.append((NOMI.get(nome, nome), anelli))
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

    fuori = []
    for nome, anelli in regioni:
        righe = []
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
                righe.append([v for x, y in finito for v in (round((x - LON0) * KX), round((LAT0 - y) * KY))])
        righe.sort(key=len, reverse=True)
        fuori.append({"nome": nome, "anelli": righe})
    with open(USCITA, "w", encoding="utf-8", newline="") as f:
        json.dump({"lon0": LON0, "lat0": LAT0, "kx": KX, "ky": KY, "regioni": fuori}, f, ensure_ascii=False, separators=(",", ":"))
    print(sum(len(r) // 2 for x in fuori for r in x["anelli"]), "punti,", round(os.path.getsize(USCITA) / 1024), "KB")


if __name__ == "__main__":
    main(sys.argv[1])
