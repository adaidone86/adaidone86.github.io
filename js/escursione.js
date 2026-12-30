/**
 * ESCURSIONE.JS - La pagina di una singola uscita: escursione.html?id=<identificativo>
 *
 *  - testata con titolo, luogo, data, km, guida e racconto
 *  - "percorso": le foto come polaroid, alternate a destra e a sinistra,
 *    collegate da una traccia tratteggiata che si disegna mentre scorri,
 *    con un omino (🥾) che la percorre; nei viaggi ogni giorno è una tappa sul percorso
 *  - cliccando una polaroid si apre la foto grande (frecce, tasti ← →, swipe, Esc)
 *  - in fondo: uscita precedente e successiva
 *
 * Foto (generate da py/ottimizza-foto.py):  <cartella>/mini/N.webp (polaroid)  e  <cartella>/N.webp (grande).
 * Se una foto non è ancora ottimizzata si usa N.jpg; se manca, la polaroid sparisce.
 */
document.addEventListener("DOMContentLoaded", async () => {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const paragrafi = (t) => String(t ?? "").split(/\n\s*\n/).filter(p => p.trim() && p.trim() !== "-")
        .map(p => `<p>${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
    const comeLista = (x) => Array.isArray(x) ? x.filter(Boolean) : (x && typeof x === "object" ? Object.values(x) : []);
    const kmDislivello = (o) => { const k = o["km/dislivello"] ?? o.km_dislivello ?? ""; return k && k !== "-" ? k : ""; };
    const dataInizio = (t) => (t.tipo === "viaggio" ? t.date?.da : t.data) || "01/01/1970";
    const comeData = (s) => new Date(String(s).split('/').reverse().join('-'));
    const linkSicuro = (u) => /^https?:\/\//i.test(String(u || "")) ? u : "";

    // --- 1. Quale uscita? ---
    const id = new URLSearchParams(location.search).get("id") || "";
    let elenco = [];
    try {
        elenco = (await Dati.carica("trekking")).elenco.filter(t => t && t.titolo);
    } catch (e) {
        mostraErrore("Non riesco a caricare i trekking. Riprova tra poco.");
        return;
    }
    elenco.sort((a, b) => comeData(dataInizio(b)) - comeData(dataInizio(a)));
    const trek = elenco.find(t => Dati.idTrek(t) === id);
    if (!trek) {
        mostraErrore("Questa uscita non esiste (o ha cambiato nome).");
        return;
    }
    trek.tappe = comeLista(trek.tappe);

    // Quante foto ci sono davvero in ogni cartella: lo scrive py/scegli-foto.py. Senza quel file vale il numero nel database
    let conteggio = null;
    try {
        const r = await fetch("dati/trekking/foto.json", { cache: "no-cache" });
        if (r.ok) conteggio = await r.json();
    } catch (e) { /* si usa numero_foto */ }
    const numeroFoto = (x) => Number(conteggio ? conteggio[String(x.cartella_foto || "").replace(/\/+$/, "")] : x.numero_foto) || 0;
    const viaggio = trek.tipo === "viaggio" && trek.tappe.length > 0;

    // --- 2. Testata ---
    document.title = `${trek.titolo} — Antonino Daidone`;
    $("esc-titolo").textContent = trek.titolo;
    $("esc-tipo").textContent = viaggio ? "⛺ Viaggio a tappe" : "🏔️ Trekking giornaliero";
    $("esc-icona").innerHTML = `<i class="fa-solid ${esc(trek.icona || "fa-mountain")}"></i>`;

    // Quante foto si vedono al massimo: poche e belle, così la pagina si scorre volentieri fino in fondo.
    // Se nella cartella ce ne sono di più, le altre non compaiono.
    const MAX_FOTO = 12;          // uscita di un giorno
    const MAX_FOTO_GIORNO = 6;    // per ogni giorno di un viaggio
    const quanteFoto = (x, massimo) => Math.min(numeroFoto(x), massimo);

    const fotoTotali = viaggio
        ? trek.tappe.reduce((s, tp) => s + quanteFoto(tp, MAX_FOTO_GIORNO), 0)
        : quanteFoto(trek, MAX_FOTO);
    const dati = [];
    if (trek.luogo && trek.luogo !== "-") dati.push(`<li><i class="fa-solid fa-location-dot"></i> ${esc(trek.luogo)}</li>`);
    dati.push(`<li><i class="fa-regular fa-calendar"></i> ${viaggio ? `Dal ${esc(trek.date?.da)} al ${esc(trek.date?.al)}` : esc(trek.data)}</li>`);
    if (viaggio) dati.push(`<li><i class="fa-solid fa-route"></i> ${trek.tappe.length} giorni</li>`);
    else if (kmDislivello(trek)) dati.push(`<li><i class="fa-solid fa-person-hiking"></i> ${esc(kmDislivello(trek))}</li>`);
    if (fotoTotali) dati.push(`<li><i class="fa-solid fa-camera"></i> ${fotoTotali} foto</li>`);
    $("esc-dati").innerHTML = dati.join("");

    if (trek.guida_foto && trek.guida_foto !== "-") {
        const sito = linkSicuro(trek.guida_sito);
        const nome = trek.guida_nome && trek.guida_nome !== "-" ? trek.guida_nome : "Sito ufficiale";
        const dentro = `<img src="${esc(Dati.url(trek.guida_foto))}" alt=""><span><small>Organizzato da</small>${esc(nome)}</span>`;
        $("esc-guida").innerHTML = sito
            ? `<a class="esc-guida" href="${esc(sito)}" target="_blank" rel="noopener">${dentro}</a>`
            : `<span class="esc-guida">${dentro}</span>`;
    }
    $("esc-racconto").innerHTML = paragrafi(trek.descrizione || trek.descrizione_breve);

    // --- 3. Il percorso ---
    const contenitoreTappe = $("percorso-tappe");
    const foto = [];          // tutte le foto in ordine: { grande:[url], mini:[url], didascalia, el }
    let lato = 0;             // alterna destra / sinistra

    const nodi = [];
    nodi.push(`<div class="nodo punto partenza"><span>📍 Partenza</span></div>`);

    let gruppi = 0;
    const aggiungiFoto = (cartella, quante, etichetta) => {
        const base = Dati.url(cartella);
        const gruppo = gruppi++;
        for (let i = 1; i <= quante; i++) {
            const indice = foto.length;
            foto.push({
                gruppo, prima: i === 1,
                grande: [`${base}/${i}.webp`, `${base}/${i}.jpg`],
                mini: [`${base}/mini/${i}.webp`, `${base}/${i}.webp`, `${base}/${i}.jpg`],
                didascalia: `${etichetta} · ${i}/${quante}`
            });
            // Da 3° a 6°, sempre uguale per la stessa foto, e sempre verso il sentiero:
            // così lo tocca solo la punta in basso (vedi ricalcola)
            const aSinistra = lato++ % 2 === 1;
            const inclinazione = (3 + (indice * 37) % 4) * (aSinistra ? -1 : 1);
            nodi.push(`
                <figure class="nodo polaroid ${aSinistra ? "sinistra" : "destra"}" data-foto="${indice}" style="--giro:${inclinazione}deg">
                    <button class="pol-foto" aria-label="Apri la foto ${i}">
                        <img data-foto-img="${indice}" alt="${esc(trek.titolo)} - foto ${i}" loading="${i === 1 ? "eager" : "lazy"}" decoding="async" width="320" height="320">
                    </button>
                    <figcaption>${esc(etichetta)} · ${i}</figcaption>
                </figure>`);
        }
    };

    const FOTO_IN_ARRIVO = `<div class="nodo punto in-arrivo"><span>📸 Foto in arrivo</span></div>`;
    if (viaggio) {
        trek.tappe.forEach((tp, g) => {
            const km = kmDislivello(tp);
            nodi.push(`
                <div class="nodo giorno">
                    <span class="giorno-numero">${g + 1}</span>
                    <div class="giorno-scheda">
                        <span class="periodo">Giorno ${g + 1}${tp.giorno ? " · " + esc(tp.giorno) : ""}${km ? " · " + esc(km) : ""}</span>
                        <div class="giorno-testo">${paragrafi(tp.descrizione_tappa)}</div>
                    </div>
                </div>`);
            aggiungiFoto(tp.cartella_foto, quanteFoto(tp, MAX_FOTO_GIORNO), `Giorno ${g + 1}`);
        });
    } else {
        aggiungiFoto(trek.cartella_foto, quanteFoto(trek, MAX_FOTO), trek.luogo && trek.luogo !== "-" ? trek.luogo : trek.titolo);
    }
    if (!foto.length) nodi.push(FOTO_IN_ARRIVO);
    nodi.push(`<div class="nodo punto arrivo"><span>🏁 Arrivo</span></div>`);
    contenitoreTappe.innerHTML = nodi.join("");
    const arrivo = contenitoreTappe.querySelector(".arrivo");

    foto.forEach((f, i) => { f.el = contenitoreTappe.querySelector(`.polaroid[data-foto="${i}"]`); });

    // Foto delle polaroid: miniatura, poi le alternative; se manca del tutto la polaroid sparisce
    foto.forEach((f, i) => {
        const img = contenitoreTappe.querySelector(`[data-foto-img="${i}"]`);
        let tentativo = 0;
        img.onerror = () => {
            img.removeAttribute("srcset");   // se la versione scelta manca, si provano le alternative una per una
            tentativo++;
            if (tentativo < f.mini.length) img.src = f.mini[tentativo];
            else {
                // Le foto sono numerate da 1 senza buchi: se manca la prima, la cartella è vuota e spariscono tutte
                foto.filter(x => x === f || (f.prima && x.gruppo === f.gruppo)).forEach(x => { x.mancante = true; x.el.remove(); });
                if (foto.every(x => x.mancante) && !contenitoreTappe.querySelector(".in-arrivo")) {   // il numero di foto è scritto, ma i file non ci sono ancora
                    arrivo.insertAdjacentHTML("beforebegin", FOTO_IN_ARRIVO);
                    osserva.observe(arrivo.previousElementSibling);
                    $("esc-dati").querySelector(".fa-camera")?.closest("li").remove();
                }
                ricalcolaPresto();
            }
        };
        f.mostra = () => {
            // Il browser sceglie da solo: miniatura (320px) sul telefono, foto grande (1600px)
            // sulle polaroid grandi del desktop, così restano nitide
            img.sizes = "(max-width: 768px) 64vw, 440px";
            img.srcset = `${f.mini[0]} 320w, ${f.grande[0]} 1600w`;
            img.src = f.mini[0];
        };
        f.mostra();
        f.el.querySelector(".pol-foto").addEventListener("click", () => apriFoto(i));
    });

    // Comparsa delle tappe mentre scorri
    const osserva = new IntersectionObserver(voci => voci.forEach(v => {
        if (v.isIntersecting) { v.target.classList.add("visto"); osserva.unobserve(v.target); }
    }), { threshold: 0.15 });
    contenitoreTappe.querySelectorAll(".nodo").forEach(n => osserva.observe(n));

    // --- 4. La traccia: passa per i giorni e di fianco alle foto, che la toccano solo con una punta ---
    const percorso = $("percorso");
    const svg = $("traccia");
    const linea = $("traccia-linea");
    const ombra = $("traccia-ombra");
    const rivela = $("traccia-rivela");
    const omino = $("omino");
    let lunghezza = 0;

    /**
     * Il lato della polaroid verso il sentiero: l'angolo in alto e la punta in basso, che sporge di più.
     * Si calcola da misure e inclinazione, così non cambia durante le animazioni.
     * verso: da che parte sta il sentiero (1 = a destra della foto, -1 = a sinistra)
     */
    function latoInterno(polaroid) {
        let x = polaroid.offsetWidth / 2, y = polaroid.offsetHeight / 2;
        for (let e = polaroid; e && e !== percorso; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; }
        const verso = polaroid.classList.contains("sinistra") ? 1 : -1;
        const giro = parseFloat(polaroid.style.getPropertyValue("--giro")) * Math.PI / 180;
        const angolo = (dx, dy) => ({
            x: x + dx * Math.cos(giro) - dy * Math.sin(giro),
            y: y + dx * Math.sin(giro) + dy * Math.cos(giro)
        });
        const meta = verso * polaroid.offsetWidth / 2, alta = polaroid.offsetHeight / 2;
        return { alto: angolo(meta, -alta), punta: angolo(meta, alta), verso };
    }

    function ricalcola() {
        const box = percorso.getBoundingClientRect();
        const punti = [];
        let fotoPrima = null;   // la punta della foto precedente, se la tappa prima era una foto
        contenitoreTappe.querySelectorAll(".nodo").forEach(n => {
            if (!n.classList.contains("polaroid")) {
                const r = (n.querySelector(".giorno-numero, span") || n).getBoundingClientRect();
                punti.push({ x: r.left + r.width / 2 - box.left, y: r.top + r.height / 2 - box.top });
                fotoPrima = null;
                return;
            }
            const { alto, punta, verso } = latoInterno(n);
            const ultimo = punti[punti.length - 1];
            const raggio = omino.offsetWidth / 2;
            if (!ultimo || alto.y > ultimo.y) {
                punti.push({ x: alto.x + verso * (raggio + 11), y: ultimo ? Math.max(ultimo.y, alto.y - raggio / 2) : alto.y });   // scende di fianco alla foto
            } else if (fotoPrima) {
                // Foto affiancate: tra una punta e l'altra il sentiero fa un'ansa nello spazio vuoto di fronte
                punti.push({
                    x: fotoPrima.x + verso * box.width * 0.07,
                    y: (fotoPrima.y + punta.y - (fotoPrima.y - alto.y)) / 2
                });
            }
            fotoPrima = { x: punta.x + verso * 6, y: punta.y };
            punti.push(fotoPrima);
        });
        svg.setAttribute("width", box.width);
        svg.setAttribute("height", box.height);
        svg.setAttribute("viewBox", `0 0 ${box.width} ${box.height}`);
        if (punti.length < 2) return;

        // Curve morbide a "S" tra un punto e il successivo, come un sentiero disegnato
        let d = `M ${punti[0].x} ${punti[0].y}`;
        for (let i = 1; i < punti.length; i++) {
            const a = punti[i - 1], b = punti[i];
            const meta = (b.y - a.y) / 2;
            d += ` C ${a.x} ${a.y + meta}, ${b.x} ${b.y - meta}, ${b.x} ${b.y}`;
        }
        [linea, ombra, rivela].forEach(p => p.setAttribute("d", d));
        lunghezza = linea.getTotalLength();
        rivela.style.strokeDasharray = lunghezza;
        aggiornaScorrimento();
    }

    let timerRicalcolo;
    function ricalcolaPresto() { clearTimeout(timerRicalcolo); timerRicalcolo = setTimeout(ricalcola, 60); }

    // Mentre scorri: la traccia si disegna fino a poco sotto metà schermo e l'omino la segue
    let inAttesa = false;
    function aggiornaScorrimento() {
        inAttesa = false;
        if (!lunghezza) return;
        const box = percorso.getBoundingClientRect();
        const arrivo = window.innerHeight * 0.6 - box.top;
        const avanzamento = Math.max(0, Math.min(1, arrivo / box.height));
        // trova il punto della traccia all'altezza raggiunta (la traccia scende sempre)
        let lo = 0, hi = lunghezza;
        const yCercata = avanzamento * box.height;
        for (let k = 0; k < 22; k++) {
            const m = (lo + hi) / 2;
            if (linea.getPointAtLength(m).y < yCercata) lo = m; else hi = m;
        }
        const fatto = avanzamento >= 1 ? lunghezza : lo;
        rivela.style.strokeDashoffset = lunghezza - fatto;
        const p = linea.getPointAtLength(fatto);
        const dopo = linea.getPointAtLength(Math.min(lunghezza, fatto + 2));
        omino.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) scaleX(${dopo.x < p.x ? -1 : 1})`;
        omino.classList.toggle("fermo", fatto <= 0 || fatto >= lunghezza);
    }
    window.addEventListener("scroll", () => {
        if (!inAttesa) { inAttesa = true; requestAnimationFrame(aggiornaScorrimento); }
    }, { passive: true });
    window.addEventListener("resize", ricalcolaPresto);
    if ("ResizeObserver" in window) new ResizeObserver(ricalcolaPresto).observe(contenitoreTappe);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ricalcolaPresto);
    ricalcola();

    // --- 5. Foto grande ---
    const lightbox = $("lightbox");
    const lbImg = $("lb-img");

    // Niente "Salva immagine" dal menu né trascinamento. Scoraggia, non impedisce: per quello c'è la firma sulle foto
    // (py/ottimizza-foto.py). Il resto della pagina funziona come sempre.
    ["contextmenu", "dragstart"].forEach(tipo => document.addEventListener(tipo, (e) => {
        if (e.target.closest?.(".pol-foto, .lb-polaroid")) e.preventDefault();
    }));
    let attuale = -1, richiesta = 0;

    function carica(urls) {
        return new Promise((ok, ko) => {
            let k = 0;
            const prova = () => {
                if (k >= urls.length) return ko();
                const im = new Image();
                im.onload = () => ok(urls[k]);
                im.onerror = () => { k++; prova(); };
                im.src = urls[k];
            };
            prova();
        });
    }

    async function apriFoto(i) {
        if (i < 0 || i >= foto.length || foto[i].mancante) return;
        attuale = i;
        const mia = ++richiesta;
        $("lb-didascalia").textContent = foto[i].didascalia;
        lbImg.classList.add("in-arrivo");
        if (!Modal.isOpen(lightbox)) Modal.open(lightbox);
        try {
            const url = await carica(foto[i].grande);
            if (mia !== richiesta) return;
            lbImg.src = url;
            lbImg.alt = `${trek.titolo} - ${foto[i].didascalia}`;
            requestAnimationFrame(() => lbImg.classList.remove("in-arrivo"));
            const vicina = trovaFoto(i, 1);
            if (vicina >= 0) carica(foto[vicina].grande).catch(() => { });   // prepara la successiva
        } catch {
            foto[i].mancante = true;
            const altra = trovaFoto(i, 1);
            if (altra >= 0) apriFoto(altra); else Modal.close(lightbox);
        }
    }

    const trovaFoto = (da, dir) => {
        for (let j = da + dir; j >= 0 && j < foto.length; j += dir) if (!foto[j].mancante) return j;
        return -1;
    };
    const vai = (dir) => {
        let j = trovaFoto(attuale, dir);
        if (j < 0) j = dir > 0 ? trovaFoto(-1, 1) : trovaFoto(foto.length, -1);   // si ricomincia dall'altra parte
        if (j >= 0) apriFoto(j);
    };

    $("lb-prev").addEventListener("click", () => vai(-1));
    $("lb-next").addEventListener("click", () => vai(1));
    $("lb-chiudi").addEventListener("click", () => Modal.close(lightbox));
    document.addEventListener("keydown", (e) => {
        if (!Modal.isOpen(lightbox)) return;
        if (e.key === "ArrowRight") { e.preventDefault(); vai(1); }
        if (e.key === "ArrowLeft") { e.preventDefault(); vai(-1); }
    });
    let x0 = null;
    lightbox.addEventListener("touchstart", e => { x0 = e.touches[0].clientX; }, { passive: true });
    lightbox.addEventListener("touchend", e => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0;
        if (Math.abs(dx) > 40) vai(dx < 0 ? 1 : -1);
        x0 = null;
    }, { passive: true });

    // --- 6. Uscite vicine (senza quelle in programma, che non hanno pagina) ---
    const visitabili = elenco.filter(t => t.stato !== "p");
    const pos = visitabili.indexOf(trek);
    const link = (t, verso) => t ? `
        <a class="vicina ${verso}" href="escursione.html?id=${encodeURIComponent(Dati.idTrek(t))}">
            <small>${verso === "prec" ? "← Uscita più recente" : "Uscita precedente →"}</small>
            <strong>${esc(t.titolo)}</strong>
        </a>` : "";
    $("vicine").innerHTML = link(visitabili[pos - 1], "prec") + link(visitabili[pos + 1], "succ")
        + `<a class="btn btn-chiaro" href="trekking.html#cartina">Tutte le uscite</a>`;

    function mostraErrore(testo) {
        $("esc-titolo").textContent = "Uscita non trovata";
        $("esc-racconto").innerHTML = `<p>${esc(testo)}</p><p><a class="btn btn-serio" href="trekking.html">Torna a tutte le uscite</a></p>`;
        document.querySelector(".percorso-sezione").hidden = true;
    }
});
