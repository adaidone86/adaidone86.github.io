/**
 * Cartina 3D dell'Italia (e delle nazioni in NAZIONI) nella pagina Trekking (nessun servizio esterno: è un disegno SVG).
 * - regioni con almeno un'uscita: arancioni e rialzate; solo uscite "In programma": tratteggiate; le altre spente
 * - clic su una regione: si ingrandisce e cadono le puntine; clic su una puntina: la card dell'uscita esce girando in 3D, poi si clicca
 * - uscite in Spagna e Portogallo: un pulsante accanto alla cartina mostra quella nazione, con lo stesso funzionamento
 * - uscite in altre nazioni o ancora senza posizione: un pulsante che apre la pagina dell'uscita
 * - se la cartina non si carica, al suo posto compaiono tutte le card
 *
 * Confini: dati/trekking/regioni.json, spagna.json e portogallo.json (creati da py/cartina-regioni.py).
 * Posizioni: campi "lat" e "lon" dell'uscita (pagina admin); se mancano, dati/trekking/coordinate.json.
 * La regione di un'uscita si ricava dalla posizione: nuove regioni si accendono da sole.
 */
const Cartina = (() => {
    const SPESSORE = 75, RIALZO = 35;          // nelle unità della cartina
    const VISTA = [-250, -300, 9450, 10700];   // Italia intera: x, y, larghezza, altezza
    const LONTANO = 400;                       // oltre questa distanza dalla costa (circa 45 km) è fuori dall'Italia
    // "zona" (lon e lat minime, lon e lat massime): solo per sapere quali confini caricare
    const NAZIONI = [
        { nome: "Spagna", tutta: "Tutta la Spagna", della: "della Spagna", file: "spagna.json", zona: [-18.5, 27.3, 4.7, 44.1], fonte: ["Instituto Geográfico Nacional", "https://creativecommons.org/licenses/by/4.0/deed.it", "CC BY"] },
        { nome: "Portogallo", tutta: "Tutto il Portogallo", della: "del Portogallo", file: "portogallo.json", zona: [-31.6, 29.8, -5.9, 42.4], fonte: ["DG Território", "https://opendatacommons.org/licenses/odbl/1-0/", "ODbL"] }
    ];
    const NS = "http://www.w3.org/2000/svg";

    const esc = (t) => String(t ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
    const quante = (n) => `${n} ${n === 1 ? "uscita" : "uscite"}`;
    const numero = (v) => (v === null || v === undefined || v === "" ? NaN : Number(v));
    const inProgramma = (t) => t.stato === "p";
    const dataDi = (t) => (t.tipo === "viaggio" ? t.date?.da : t.data) || "";
    const indirizzo = (t) => `escursione.html?id=${encodeURIComponent(Dati.idTrek(t))}`;
    const fermo = matchMedia("(prefers-reduced-motion: reduce)");

    let creaCard, palco, svg, pannello, strato, fonte, fonteItalia, italia, mappa, regioni = [], nazioni = [], estero = [], senzaPosto = [], vista = VISTA, animazione = 0, aperta = null;

    // --- Geometria ---
    const inZona = ([lon0, lat0, lon1, lat1], lat, lon) => lon >= lon0 && lon <= lon1 && lat >= lat0 && lat <= lat1;
    function proietta(geo, lat, lon) {
        const b = (geo.riquadri || []).find(r => inZona(r.zona, lat, lon)) || geo;   // isole disegnate in un riquadro a parte
        return [(lon - b.lon0) * b.kx, (b.lat0 - lat) * b.ky];
    }
    function dentro(anello, x, y) {
        let si = false;
        for (let i = 0, j = anello.length - 2; i < anello.length; j = i, i += 2) {
            const [xi, yi, xj, yj] = [anello[i], anello[i + 1], anello[j], anello[j + 1]];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) si = !si;
        }
        return si;
    }
    /** La regione che contiene il punto (distanza 0) o la più vicina, se il punto è appena in mare; distanza in unità dell'Italia */
    function trovaRegione(m, x, y) {
        const regioni = m.regioni, scala = 850 / m.geo.ky;
        let vicina = null, minima = Infinity;
        for (const r of regioni) {
            if (r.anelli.some(a => dentro(a, x, y))) return [r, 0];
            for (const a of r.anelli) for (let i = 0; i < a.length; i += 2) {
                const d = Math.hypot(a[i] - x, a[i + 1] - y);
                if (d < minima) { minima = d; vicina = r; }
            }
        }
        return minima * scala <= LONTANO ? [vicina, minima * scala] : null;
    }
    const tracciato = (anelli) => anelli.map(a => {
        let d = `M${a[0]} ${a[1]}L`;
        for (let i = 2; i < a.length; i += 2) d += `${a[i]} ${a[i + 1]} `;
        return d + "Z";
    }).join("");

    // --- Disegno ---
    const creaMappa = (geo, altro) => ({ geo, vista: geo.vista || VISTA, regioni: geo.regioni.map(r => ({ ...r, uscite: [] })), ...altro });
    /** Mette nel riquadro la cartina di una nazione */
    function monta(m) {
        mappa = m;
        regioni = m.regioni;
        aperta = null;
        strato.replaceChildren();
        palco.classList.remove("ingrandita");
        svg.setAttribute("aria-label", `Cartina ${m.della} con le regioni dei miei trekking`);
        svg.innerHTML = `<defs>
            <pattern id="righe" width="150" height="150" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <rect width="150" height="150" fill="#cfcabd"/><rect width="60" height="150" fill="#f58a1f"/></pattern>
            ${regioni.map((r, i) => `<path id="reg-${i}" vector-effect="non-scaling-stroke" d="${tracciato(r.anelli)}"/>`).join("")}</defs>
            ${(m.geo.riquadri || []).map(({ cornice: [x, y, l, a] }) => `<rect class="riquadro" x="${x}" y="${y}" width="${l}" height="${a}" rx="120"/>`).join("")}
            <g class="ombra-italia">${regioni.map((r, i) => `<use href="#reg-${i}" x="60" y="${SPESSORE + 130}"/>`).join("")}</g>`;
        // Da nord a sud: chi sta davanti copre il fianco di chi sta dietro
        const nord = (r) => { const a = r.anelli[0]; let s = 0; for (let i = 1; i < a.length; i += 2) s += a[i]; return s / (a.length / 2); };
        regioni.map((r, i) => [r, i]).sort((a, b) => nord(a[0]) - nord(b[0])).forEach(([r, i]) => svg.append(creaRegione(r, i)));
        animazione++;   // ferma un'eventuale zoomata sulla cartina di prima
        impostaVista(m.vista);
        svg.animate([{ opacity: 0 }, { opacity: 1 }], { duration: fermo.matches ? 0 : 450 });
        fonte.innerHTML = m.fonte ? `Confini: <a href="https://www.geoboundaries.org" target="_blank" rel="noopener">geoBoundaries</a>
            su dati ${esc(m.fonte[0])}, <a href="${m.fonte[1]}" target="_blank" rel="noopener">${m.fonte[2]}</a>, semplificati.` : fonteItalia;
    }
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
    /** Mostra una nazione estera; se ha una sola regione camminata ci si avvicina da sola */
    function apriNazione(m) {
        monta(m);
        const accese = regioni.filter(r => r.uscite.length);
        if (accese.length > 1) return pannelloNazione();
        pannelloRegione(accese[0]);
        setTimeout(() => { if (mappa === m && !aperta) apri(accese[0]); }, fermo.matches ? 0 : 1100);
    }
    const tornaInItalia = () => { monta(italia); pannelloNazione(); };
    const unaSola = () => mappa !== italia && regioni.filter(r => r.uscite.length).length === 1;
    function chiudi() {
        if (unaSola()) return tornaInItalia();
        aperta = null;
        strato.replaceChildren();
        palco.classList.remove("ingrandita");
        regioni.forEach(x => x.el.classList.remove("scelta"));
        pannelloNazione();
        vaiA(mappa.vista);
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
        strato.querySelector(".carta")?.remove();

        // La card dell'uscita esce dalla puntina girando su sé stessa, poi si ferma
        const carta = document.createElement("div");
        carta.className = "carta";
        carta.innerHTML = `<div class="carta-corpo"><div class="carta-giro"><div class="carta-retro" aria-hidden="true"><i class="fa-solid fa-person-hiking"></i></div></div>
            <button type="button" class="carta-chiudi" aria-label="Chiudi la card"><i class="fa-solid fa-xmark"></i></button></div>`;
        const corpo = carta.firstElementChild, giro = corpo.firstElementChild, card = creaCard(u.trek);
        giro.prepend(card);
        strato.append(carta);
        const da = spillo.getBoundingClientRect(), a = corpo.getBoundingClientRect();
        giro.style.setProperty("--dx", `${da.left + da.width / 2 - a.left - a.width / 2}px`);
        giro.style.setProperty("--dy", `${da.top - a.top - a.height / 2}px`);
        // Finché gira non si può cliccare; il timer serve se il browser sospende l'animazione
        const ferma = () => {
            if (carta.classList.contains("ferma") || !carta.isConnected) return;
            giro.getAnimations().forEach(x => x.finish());   // se è in ritardo, dritta di fronte
            carta.classList.add("ferma");
            (card.matches("a") ? card : corpo.lastElementChild).focus({ preventScroll: true });
        };
        giro.addEventListener("animationend", ferma);
        setTimeout(ferma, fermo.matches ? 0 : 1900);
    }
    function chiudiCarta() {
        const carta = strato?.querySelector(".carta");
        if (!carta) return false;
        carta.remove();
        const spillo = strato.querySelector(".puntina.scelta");
        spillo?.classList.remove("scelta");
        spillo?.focus({ preventScroll: true });
        return true;
    }

    // --- Pannello accanto alla cartina ---
    const luoghi = (m) => {   // "Galizia, Spagna" -> "Galizia"
        const tutte = m.regioni.flatMap(r => r.uscite.map(u => u.trek)), nomi = [...new Set(tutte.map(t => String(t.luogo || t.titolo).split(",")[0]))];
        return nomi.length > 2 ? quante(tutte.length) : nomi.join(", ");
    };
    function pannelloNazione() {
        const qui = mappa === italia;
        const accese = regioni.filter(r => r.uscite.length)
            .sort((a, b) => (b.tipo === "visitata") - (a.tipo === "visitata") || b.uscite.length - a.uscite.length);
        pannello.innerHTML = `
            ${qui ? "" : `<button type="button" class="cartina-indietro" data-italia><i class="fa-solid fa-arrow-left"></i> Tutta l'Italia</button>`}
            <h3>${qui ? "Scegli una regione" : esc(mappa.nome)}</h3>
            <p>Quelle arancioni le ho già camminate: toccane una per vedere dove.</p>
            <div class="cartina-scelte">
                ${accese.map(r => `<button type="button" class="scelta-regione ${r.tipo}" data-regione="${esc(r.nome)}">
                    <strong>${esc(r.nome)}</strong><span>${r.tipo === "visitata" ? quante(r.uscite.filter(u => !inProgramma(u.trek)).length) : "in programma"}</span></button>`).join("")}
                ${qui ? `${nazioni.map((m, i) => `<button type="button" class="scelta-regione estero" data-nazione="${i}"><strong>✈️ ${esc(m.nome)}</strong><span>${esc(luoghi(m))}</span></button>`).join("")}
                ${estero.map(t => inProgramma(t)
                    ? `<span class="scelta-regione prevista"><strong>✈️ ${esc(t.luogo)}</strong><span>in programma</span></span>`
                    : `<a class="scelta-regione estero" href="${indirizzo(t)}"><strong>✈️ ${esc(t.luogo)}</strong><span>fuori dall'Italia</span></a>`).join("")}
                ${senzaPosto.map(t => inProgramma(t)
                    ? `<span class="scelta-regione prevista"><strong>${esc(t.titolo)}</strong><span>in programma</span></span>`
                    : `<a class="scelta-regione estero" href="${indirizzo(t)}"><strong>${esc(t.titolo)}</strong><span>${esc(dataDi(t))}</span></a>`).join("")}` : ""}
            </div>`;
    }
    function pannelloRegione(r) {
        pannello.innerHTML = `
            <button type="button" class="cartina-indietro"><i class="fa-solid fa-arrow-left"></i> ${unaSola() ? italia.tutta : mappa.tutta}</button>
            <h3>${mappa === italia ? "" : "✈️ "}${esc(r.nome)}${mappa === italia ? "" : `, ${esc(mappa.nome)}`}</h3>
            <ol class="cartina-elenco">${r.uscite.map((u, i) => `<li><button type="button" data-uscita="${i}">
                <strong>${esc(u.trek.titolo)}</strong><span>${inProgramma(u.trek) ? "in programma" : esc(dataDi(u.trek))}</span></button></li>`).join("")}</ol>`;
    }

    // --- Avvio (chiamato da script-trekking.js con l'elenco delle uscite) ---
    async function disegna(uscite, card) {
        creaCard = card;
        const sezione = document.getElementById("cartina");
        if (!sezione) return;
        try {
            const leggi = (f) => fetch(`dati/trekking/${f}`).then(x => { if (!x.ok) throw new Error(`${f}: ${x.status}`); return x.json(); });
            const [confini, posizioni] = await Promise.all([leggi("regioni.json"), leggi("coordinate.json")]);
            italia = creaMappa(confini, { nome: "Italia", tutta: "Tutta l'Italia", della: "dell'Italia" });
            const fuori = [];
            uscite.forEach(trek => {
                let lat = numero(trek.lat), lon = numero(trek.lon);
                if (!Number.isFinite(lat) || !Number.isFinite(lon)) [lat, lon] = posizioni[Dati.idTrek(trek)] || [NaN, NaN];
                if (!Number.isFinite(lat) || !Number.isFinite(lon)) return void senzaPosto.push(trek);
                const [x, y] = proietta(italia.geo, lat, lon), r = trovaRegione(italia, x, y);
                if (r) r[0].uscite.push({ trek, x, y }); else fuori.push({ trek, lat, lon });
            });
            // Fuori dall'Italia: si caricano solo i confini delle nazioni che servono (se mancano, resta il pulsante semplice)
            const mappe = (await Promise.all(NAZIONI.filter(n => fuori.some(u => inZona(n.zona, u.lat, u.lon)))
                .map(n => leggi(n.file).then(g => creaMappa(g, n)).catch(e => void console.warn("Cartina non disponibile:", e.message))))).filter(Boolean);
            fuori.forEach(({ trek, lat, lon }) => {
                const posti = mappe.map(m => { const [x, y] = proietta(m.geo, lat, lon), t = trovaRegione(m, x, y); return t && { r: t[0], d: t[1], x, y }; })
                    .filter(Boolean).sort((a, b) => a.d - b.d);
                if (posti[0]) posti[0].r.uscite.push({ trek, x: posti[0].x, y: posti[0].y }); else estero.push(trek);
            });
            nazioni = mappe.filter(m => m.regioni.some(r => r.uscite.length));

            palco = sezione.querySelector(".cartina-palco");
            pannello = sezione.querySelector(".cartina-pannello");
            svg = document.createElementNS(NS, "svg");
            fonte = document.getElementById("cartina-confini");
            fonteItalia = fonte.innerHTML;
            strato = document.createElement("div");
            strato.className = "cartina-puntine";
            palco.replaceChildren(svg, strato);
            monta(italia);

            strato.addEventListener("click", e => {
                if (e.target.closest(".carta-chiudi") || e.target.matches(".carta")) chiudiCarta();   // la ✕ o il velo intorno
                else { const p = e.target.closest(".puntina"); if (p) scegli(Number(p.dataset.n)); }
            });
            pannello.addEventListener("click", e => {
                const reg = e.target.closest("[data-regione]"), usc = e.target.closest("[data-uscita]"), naz = e.target.closest("[data-nazione]");
                if (naz) {
                    apriNazione(nazioni[Number(naz.dataset.nazione)]);
                    palco.scrollIntoView({ block: "nearest", behavior: fermo.matches ? "auto" : "smooth" });
                }
                else if (e.target.closest("[data-italia]")) tornaInItalia();
                else if (reg) apri(regioni.find(r => r.nome === reg.dataset.regione));
                else if (usc) {
                    scegli(Number(usc.dataset.uscita));
                    palco.scrollIntoView({ block: "nearest", behavior: fermo.matches ? "auto" : "smooth" }); // sul telefono la cartina sta sopra l'elenco
                }
                else if (e.target.closest(".cartina-indietro")) chiudi();
            });
            sezione.addEventListener("keydown", e => { if (e.key === "Escape" && !chiudiCarta()) { if (aperta) chiudi(); else if (mappa !== italia) tornaInItalia(); } });
            pannelloNazione();
        } catch (e) {
            console.warn("Cartina non disponibile:", e.message);
            const griglia = document.createElement("div");
            griglia.className = "trek-grid";
            griglia.append(...uscite.map(card));
            sezione.querySelector(".cartina").replaceWith(griglia);
            sezione.querySelector(".cartina-fonte").hidden = true;
        }
    }
    return { disegna };
})();
