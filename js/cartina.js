/**
 * Cartina 3D dell'Italia nella pagina Trekking (nessun servizio esterno: è un disegno SVG).
 * - regioni con almeno un'uscita: arancioni e rialzate; solo uscite "In programma": tratteggiate; le altre spente
 * - clic su una regione: si ingrandisce e cadono le puntine; clic su una puntina: cartellino con il link all'uscita
 * - uscite fuori dall'Italia (es. Madeira): un pulsante accanto alla cartina
 *
 * Confini: dati/trekking/regioni.json (creato da py/cartina-regioni.py).
 * Posizioni: campi "lat" e "lon" dell'uscita (pagina admin); se mancano, dati/trekking/coordinate.json.
 * La regione di un'uscita si ricava dalla posizione: nuove regioni si accendono da sole.
 */
const Cartina = (() => {
    const SPESSORE = 75, RIALZO = 35;          // nelle unità della cartina
    const VISTA = [-250, -300, 9450, 10700];   // Italia intera: x, y, larghezza, altezza
    const LONTANO = 400;                       // oltre questa distanza dalla costa (circa 45 km) è fuori dall'Italia
    const NS = "http://www.w3.org/2000/svg";

    const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const quante = (n) => `${n} ${n === 1 ? "uscita" : "uscite"}`;
    const numero = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));
    const inProgramma = (t) => t.stato === "p";
    const dataDi = (t) => (t.tipo === "viaggio" ? t.date?.da : t.data) || "";
    const indirizzo = (t) => `escursione.html?id=${encodeURIComponent(Dati.idTrek(t))}`;
    const fermo = matchMedia("(prefers-reduced-motion: reduce)");

    let palco, svg, pannello, strato, geo, regioni = [], estero = [], vista = VISTA, animazione = 0, aperta = null;

    // --- Geometria ---
    const proietta = (lat, lon) => [(lon - geo.lon0) * geo.kx, (geo.lat0 - lat) * geo.ky];
    function dentro(anello, x, y) {
        let si = false;
        for (let i = 0, j = anello.length - 2; i < anello.length; j = i, i += 2) {
            const [xi, yi, xj, yj] = [anello[i], anello[i + 1], anello[j], anello[j + 1]];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) si = !si;
        }
        return si;
    }
    function trovaRegione(x, y) {
        let vicina = null, minima = Infinity;
        for (const r of regioni) {
            if (r.anelli.some(a => dentro(a, x, y))) return r;
            for (const a of r.anelli) for (let i = 0; i < a.length; i += 2) {
                const d = Math.hypot(a[i] - x, a[i + 1] - y);
                if (d < minima) { minima = d; vicina = r; }
            }
        }
        return minima <= LONTANO ? vicina : null; // sulla costa un punto può cadere appena in mare
    }
    const tracciato = (anelli) => anelli.map(a => {
        let d = `M${a[0]} ${a[1]}L`;
        for (let i = 2; i < a.length; i += 2) d += `${a[i]} ${a[i + 1]} `;
        return d + "Z";
    }).join("");

    // --- Disegno ---
    function creaRegione(r, i) {
        const fatte = r.uscite.filter(t => !inProgramma(t.trek)).length;
        r.tipo = fatte ? "visitata" : r.uscite.length ? "prevista" : "spenta";
        const alto = r.tipo === "visitata" ? RIALZO : 0;
        const passi = r.tipo === "spenta" ? 4 : 14;
        const g = document.createElementNS(NS, "g");
        g.setAttribute("class", `regione ${r.tipo}`);
        let lati = "";
        for (let n = passi; n > 0; n--) lati += `<use href="#reg-${i}" y="${Math.round(-alto + (SPESSORE + alto) * n / passi)}"/>`;
        g.innerHTML = `<title>${esc(r.nome)}${r.uscite.length ? ` · ${fatte ? quante(fatte) : "in programma"}` : ""}</title>
            <g class="lati">${lati}</g><use class="faccia" href="#reg-${i}" y="${-alto}"/>`;
        if (r.uscite.length) {
            g.setAttribute("role", "button");
            g.setAttribute("tabindex", "0");
            g.addEventListener("click", () => apri(r));
            g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); apri(r); } });
        }
        r.alto = alto;
        r.el = g;
        return g;
    }

    function impostaVista(v) { vista = v; svg.setAttribute("viewBox", v.map(n => Math.round(n)).join(" ")); }
    function vaiA(arrivo, fine) {
        const giro = ++animazione, da = vista, DURATA = 750;
        let finito = false;
        const chiudi = () => { if (finito || giro !== animazione) return; finito = true; impostaVista(arrivo); if (fine) fine(); };
        if (fermo.matches) return chiudi();
        const inizio = performance.now();
        const passo = (ora) => {
            if (finito || giro !== animazione) return;
            const p = Math.min(1, Math.max(0, (ora - inizio) / DURATA));
            const e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2;
            impostaVista(arrivo.map((n, i) => da[i] + (n - da[i]) * e));
            if (p < 1) requestAnimationFrame(passo); else chiudi();
        };
        requestAnimationFrame(passo);
        setTimeout(chiudi, DURATA + 300); // scheda del browser in secondo piano: l'animazione si ferma, la vista no
    }
    function inquadra(r) {
        const xs = [], ys = [];
        const principale = r.anelli[0];
        for (let i = 0; i < principale.length; i += 2) { xs.push(principale[i]); ys.push(principale[i + 1]); }
        r.uscite.forEach(u => { xs.push(u.x); ys.push(u.y); });
        const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys) - r.alto, Math.max(...ys) + SPESSORE];
        const rapporto = VISTA[2] / VISTA[3];
        let l = (x1 - x0) * 1.14, a = (y1 - y0) * 1.2;
        if (l / a > rapporto) a = l / rapporto; else l = a * rapporto;
        return [(x0 + x1 - l) / 2, (y0 + y1 - a) / 2, l, a];
    }

    // --- Navigazione ---
    function apri(r) {
        if (aperta === r) return;
        aperta = r;
        strato.replaceChildren();
        palco.classList.add("ingrandita");
        regioni.forEach(x => x.el.classList.toggle("scelta", x === r));
        pannelloRegione(r);
        vaiA(inquadra(r), () => puntine(r));
    }
    function chiudi() {
        aperta = null;
        strato.replaceChildren();
        palco.classList.remove("ingrandita");
        regioni.forEach(x => x.el.classList.remove("scelta"));
        pannelloItalia();
        vaiA(VISTA);
    }

    function puntine(r) {
        strato.innerHTML = r.uscite.map((u, i) => `
            <button type="button" class="puntina${inProgramma(u.trek) ? " vuota" : ""}" data-n="${i}" aria-label="${esc(u.trek.titolo)}"
                style="left:${(u.x - vista[0]) / vista[2] * 100}%; top:${(u.y - r.alto - vista[1]) / vista[3] * 100}%; animation-delay:${Math.min(i * 45, 900)}ms"></button>`).join("");
    }
    function scegli(i) {
        const u = aperta?.uscite[i];
        const spillo = strato.querySelector(`[data-n="${i}"]`);
        if (!u || !spillo) return;
        strato.querySelectorAll(".puntina").forEach(p => p.classList.toggle("scelta", p === spillo));
        strato.querySelector(".cartellino")?.remove();
        const t = u.trek, c = document.createElement("div");
        c.className = "cartellino";
        c.innerHTML = `<button type="button" class="cartellino-chiudi" aria-label="Chiudi"><i class="fa-solid fa-xmark"></i></button>
            <strong>${esc(t.titolo)}</strong><span>${esc([dataDi(t), t.luogo !== "-" && t.luogo].filter(Boolean).join(" · "))}</span>
            ${inProgramma(t) ? `<em>In programma</em>` : `<a href="${indirizzo(t)}">Apri l'uscita <i class="fa-solid fa-arrow-right"></i></a>`}`;
        strato.append(c);
        // Sopra la puntina, o sotto se in alto non c'è posto; mai fuori dai bordi
        const x = spillo.offsetLeft, y = spillo.offsetTop, l = c.offsetWidth, a = c.offsetHeight;
        c.style.left = Math.max(6, Math.min(x - l / 2, palco.clientWidth - l - 6)) + "px";
        c.style.top = (y - a - 40 > 6 ? y - a - 40 : y + 12) + "px";
    }

    // --- Pannello accanto alla cartina ---
    function pannelloItalia() {
        const accese = regioni.filter(r => r.uscite.length)
            .sort((a, b) => (b.tipo === "visitata") - (a.tipo === "visitata") || b.uscite.length - a.uscite.length);
        pannello.innerHTML = `
            <h3>Scegli una regione</h3>
            <p>Quelle arancioni le ho già camminate: toccane una per vedere dove.</p>
            <div class="cartina-scelte">
                ${accese.map(r => `<button type="button" class="scelta-regione ${r.tipo}" data-regione="${esc(r.nome)}">
                    <strong>${esc(r.nome)}</strong><span>${r.tipo === "visitata" ? quante(r.uscite.filter(u => !inProgramma(u.trek)).length) : "in programma"}</span></button>`).join("")}
                ${estero.map(t => inProgramma(t)
                    ? `<span class="scelta-regione prevista"><strong>✈️ ${esc(t.luogo)}</strong><span>in programma</span></span>`
                    : `<a class="scelta-regione estero" href="${indirizzo(t)}"><strong>✈️ ${esc(t.luogo)}</strong><span>fuori dall'Italia</span></a>`).join("")}
            </div>`;
    }
    function pannelloRegione(r) {
        pannello.innerHTML = `
            <button type="button" class="cartina-indietro"><i class="fa-solid fa-arrow-left"></i> Tutta l'Italia</button>
            <h3>${esc(r.nome)}</h3>
            <ol class="cartina-elenco">${r.uscite.map((u, i) => `<li><button type="button" data-uscita="${i}">
                <strong>${esc(u.trek.titolo)}</strong><span>${inProgramma(u.trek) ? "in programma" : esc(dataDi(u.trek))}</span></button></li>`).join("")}</ol>`;
    }

    // --- Avvio (chiamato da script-trekking.js con l'elenco delle uscite) ---
    async function disegna(uscite) {
        const sezione = document.getElementById("cartina");
        if (!sezione) return;
        try {
            const leggi = (f) => fetch(`dati/trekking/${f}`).then(x => { if (!x.ok) throw new Error(`${f}: ${x.status}`); return x.json(); });
            const [confini, posizioni] = await Promise.all([leggi("regioni.json"), leggi("coordinate.json")]);
            geo = confini;
            regioni = geo.regioni.map(r => ({ ...r, uscite: [] }));
            uscite.forEach(trek => {
                let lat = numero(trek.lat), lon = numero(trek.lon);
                if (!Number.isFinite(lat) || !Number.isFinite(lon)) [lat, lon] = posizioni[Dati.idTrek(trek)] || [NaN, NaN];
                if (!Number.isFinite(lat) || !Number.isFinite(lon)) return; // senza posizione: resta solo nelle card
                const [x, y] = proietta(lat, lon), r = trovaRegione(x, y);
                if (r) r.uscite.push({ trek, x, y }); else estero.push(trek);
            });

            palco = sezione.querySelector(".cartina-palco");
            pannello = sezione.querySelector(".cartina-pannello");
            svg = document.createElementNS(NS, "svg");
            svg.setAttribute("aria-label", "Cartina dell'Italia con le regioni dei miei trekking");
            svg.innerHTML = `<defs>
                <pattern id="righe" width="150" height="150" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="150" height="150" fill="#cfcabd"/><rect width="60" height="150" fill="#f58a1f"/></pattern>
                ${regioni.map((r, i) => `<path id="reg-${i}" vector-effect="non-scaling-stroke" d="${tracciato(r.anelli)}"/>`).join("")}</defs>
                <g class="ombra-italia">${regioni.map((r, i) => `<use href="#reg-${i}" x="60" y="${SPESSORE + 130}"/>`).join("")}</g>`;
            // Da nord a sud: chi sta davanti copre il fianco di chi sta dietro
            const nord = (r) => { const a = r.anelli[0]; let s = 0; for (let i = 1; i < a.length; i += 2) s += a[i]; return s / (a.length / 2); };
            regioni.map((r, i) => [r, i]).sort((a, b) => nord(a[0]) - nord(b[0])).forEach(([r, i]) => svg.append(creaRegione(r, i)));
            strato = document.createElement("div");
            strato.className = "cartina-puntine";
            impostaVista(VISTA);
            palco.replaceChildren(svg, strato);

            strato.addEventListener("click", e => {
                if (e.target.closest(".cartellino-chiudi")) {
                    strato.querySelector(".cartellino").remove();
                    strato.querySelectorAll(".scelta").forEach(p => p.classList.remove("scelta"));
                } else { const p = e.target.closest(".puntina"); if (p) scegli(Number(p.dataset.n)); }
            });
            pannello.addEventListener("click", e => {
                const reg = e.target.closest("[data-regione]"), usc = e.target.closest("[data-uscita]");
                if (reg) apri(regioni.find(r => r.nome === reg.dataset.regione));
                else if (usc) {
                    scegli(Number(usc.dataset.uscita));
                    palco.scrollIntoView({ block: "nearest", behavior: fermo.matches ? "auto" : "smooth" }); // sul telefono la cartina sta sopra l'elenco
                }
                else if (e.target.closest(".cartina-indietro")) chiudi();
            });
            sezione.addEventListener("keydown", e => { if (e.key === "Escape" && aperta) chiudi(); });
            pannelloItalia();
        } catch (e) {
            console.warn("Cartina non disponibile:", e.message);
            sezione.hidden = true; // le card sotto funzionano comunque
        }
    }
    return { disegna };
})();
