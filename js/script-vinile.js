/**
 * Pagina Vinili.
 *  - LA CESTA: i dischi stanno in piedi uno dietro l'altro, come nelle ceste dei negozi.
 *    Si sfogliano con la rotellina, trascinando, con le frecce o con i pulsanti del cartellino:
 *    il disco davanti si piega in avanti e scopre quello dietro.
 *  - IL GIRADISCHI (un piccolo gioco): cliccando il disco davanti lo si "tira fuori" e si apre
 *    la scheda. Clic sulla copertina: il disco esce; lo trascini sul piatto e il piatto gira;
 *    trascini il braccio sul disco e compaiono le canzoni; clic su una canzone: la puntina
 *    scende sulla traccia e parte l'anteprima (le note volano). "Salta" va dritto alle canzoni.
 *  - Filtri per genere e ricerca lavorano insieme.
 *
 * I dati arrivano da Firebase (se configurato) oppure da dati/backup.json (Dati.carica).
 */
(function () {
    let allAlbums = [];
    let mostrati = [];        // i dischi nella cesta, con i filtri attuali
    let attuale = 0;          // indice del disco davanti
    let genereAttivo = "all";
    let testoRicerca = "";

    // Audio
    let audioCorrente = null;
    let bottoneCorrente = null;
    let richiestaAudio = 0;   // un clic più recente annulla le ricerche iTunes ancora in corso
    let richiestaModal = 0;   // idem per il contenuto del modal

    const VISIBILI_DIETRO = 10;   // quanti dischi si vedono dietro quello davanti
    const VISIBILI_DAVANTI = 2;   // quanti dischi già sfogliati restano visibili, piegati in avanti

    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    // =====================================================================
    // 1. LA CESTA
    // =====================================================================
    function riempiCesta(albums) {
        mostrati = albums;
        attuale = 0;
        const cesta = $("cesta-dischi");
        if (!cesta) return;

        if (!albums.length) {
            cesta.innerHTML = `<div class="cesta-vuota">Nessun vinile trovato 🤷</div>`;
            aggiornaCartellino();
            return;
        }
        cesta.innerHTML = albums.map((d, i) => `
            <button class="vinile" data-i="${i}" role="option" tabindex="-1" aria-label="${esc(d.album)} di ${esc(d.artista)}">
                <img src="${esc(coverDi(d))}" alt="" ${i < 14 ? "" : 'loading="lazy"'} decoding="async" width="300" height="300">
            </button>`).join("");
        disponi();
    }

    // Posiziona ogni disco in base alla distanza da quello davanti
    function disponi() {
        const dischi = document.querySelectorAll("#cesta-dischi .vinile");
        dischi.forEach((el, i) => {
            const k = i - attuale;          // 0 = davanti, >0 dietro, <0 già sfogliato
            el.classList.toggle("davanti", k === 0);
            el.classList.toggle("sfogliato", k < 0);
            el.style.setProperty("--k", k);
            el.style.zIndex = String(200 - k);
            el.style.visibility = (k > VISIBILI_DIETRO || k < -VISIBILI_DAVANTI) ? "hidden" : "visible";
            el.setAttribute("aria-selected", String(k === 0));
        });
        aggiornaCartellino();
    }

    function aggiornaCartellino() {
        const d = mostrati[attuale];
        $("cart-conta").textContent = mostrati.length ? `${attuale + 1} / ${mostrati.length}` : "0 dischi";
        $("cart-album").textContent = d ? d.album : "Nessun vinile";
        $("cart-artista").textContent = d ? d.artista : "Prova un altro genere o un'altra ricerca.";
        $("cart-dettagli").innerHTML = d
            ? [d.anno, d.genere, ...formato(d)].filter(Boolean).map((v, i) => `<span class="${i === 1 ? "forte" : ""}">${esc(v)}</span>`).join("")
            : "";
        $("cart-ascolta").disabled = !d;
        $("cart-guarda").disabled = !d;
        $("cart-prec").disabled = attuale <= 0;
        $("cart-succ").disabled = attuale >= mostrati.length - 1;
    }

    function vai(passo) {
        const nuovo = Math.max(0, Math.min(mostrati.length - 1, attuale + passo));
        if (nuovo === attuale) return false;
        attuale = nuovo;
        disponi();
        return true;
    }

    function initCesta() {
        const cesta = $("cesta");
        if (!cesta) return;

        // Rotellina: un disco per "scatto"; ai due estremi la pagina scorre normalmente
        let ultimaRotella = 0;
        cesta.addEventListener("wheel", (e) => {
            const verso = Math.sign(e.deltaY || e.deltaX);
            if (!verso) return;
            const aiBordi = (verso > 0 && attuale >= mostrati.length - 1) || (verso < 0 && attuale <= 0);
            if (aiBordi) return;
            e.preventDefault();
            const ora = Date.now();
            if (ora - ultimaRotella < 160) return;
            ultimaRotella = ora;
            vai(verso);
        }, { passive: false });

        // Trascinare: tirare verso di sé (giù) o verso sinistra sfoglia avanti;
        // tirare SU il disco davanti lo solleva dalla cesta per guardarlo da vicino
        let inizio = null, trascinato = false, sulDavanti = false;
        cesta.addEventListener("pointerdown", (e) => {
            inizio = { x: e.clientX, y: e.clientY };
            trascinato = false;
            sulDavanti = !!e.target.closest(".vinile.davanti");
        });
        window.addEventListener("pointermove", (e) => {
            if (!inizio) return;
            const dy = e.clientY - inizio.y, dx = e.clientX - inizio.x;
            if (sulDavanti && dy < -40 && Math.abs(dy) > Math.abs(dx)) {
                inizio = null;
                trascinato = true;
                alza();
                return;
            }
            const spinta = Math.abs(dy) > Math.abs(dx) ? dy : -dx;
            if (Math.abs(spinta) > 45) {
                if (vai(spinta > 0 ? 1 : -1)) trascinato = true;
                inizio = { x: e.clientX, y: e.clientY };
            }
        });
        window.addEventListener("pointerup", () => { inizio = null; });

        // Clic: sul disco davanti lo tira fuori, su uno dietro lo porta davanti
        cesta.addEventListener("click", (e) => {
            if (trascinato) { trascinato = false; return; }
            const v = e.target.closest(".vinile");
            if (!v) return;
            const i = Number(v.dataset.i);
            if (i === attuale) tiraFuori();
            else { attuale = i; disponi(); }
        });

        // Tastiera (con la cesta selezionata)
        cesta.addEventListener("keydown", (e) => {
            if (["ArrowRight", "ArrowDown"].includes(e.key)) { e.preventDefault(); vai(1); }
            else if (["ArrowLeft", "ArrowUp"].includes(e.key)) { e.preventDefault(); vai(-1); }
            else if (e.key === "Home") { e.preventDefault(); attuale = 0; disponi(); }
            else if (e.key === "End") { e.preventDefault(); attuale = Math.max(0, mostrati.length - 1); disponi(); }
            else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tiraFuori(); }
        });

        $("cart-prec").addEventListener("click", () => vai(-1));
        $("cart-succ").addEventListener("click", () => vai(1));
        $("cart-ascolta").addEventListener("click", tiraFuori);
        $("cart-guarda").addEventListener("click", alza);
        initIspeziona();
    }

    // =====================================================================
    // 1b. IL DISCO SOLLEVATO: si gira col mouse/dito per vedere fronte e retro
    // =====================================================================
    let ispezionato = -1;                 // indice del disco sollevato (-1 = nessuno)
    let rotazione = { x: 0, y: 0 };

    // --- Le foto fatte da me: dati/vinili/foto.json dice quali ci sono (lo scrive py/foto-vinili.py) ---
    let fotoMie = {};
    const cartellaDi = (d) => d.cartella || d.id || "";
    const mieDi = (d) => fotoMie[cartellaDi(d)] || {};
    const percorsoFoto = (d, nome) => Dati.url(`img/vinile/${cartellaDi(d)}/${nome}.webp`);
    const coverDi = (d) => mieDi(d).fronte ? percorsoFoto(d, "fronte") : Dati.url(d.cover);
    const retroDi = (d) => mieDi(d).retro ? percorsoFoto(d, "retro") : (d.retro ? Dati.url(d.retro) : "");
    // L'etichetta al centro del disco: la foto di quel lato, altrimenti la copertina
    const etichettaVera = (d, n, lato) => (mieDi(d).dischi || []).includes(`${n}${lato}`.toLowerCase());
    const etichettaDi = (d, n, lato) => etichettaVera(d, n, lato) ? percorsoFoto(d, `disco-${n}${lato}`.toLowerCase()) : coverDi(d);
    const quantiDischi = (d) => Math.max(1, Number(d.dischi) || 1, ...(d.tracklist || []).map(t => Number(t.disco) || 1));
    const NOMI_COPERTINA = { apribile: "Copertina apribile", cofanetto: "Cofanetto" };
    const formato = (d) => [quantiDischi(d) > 1 ? `${quantiDischi(d)} dischi` : "", NOMI_COPERTINA[d.copertina] || ""].filter(Boolean);

    function apriFoto(src, nome) {
        $("foto-grande-img").src = src;
        $("foto-grande-img").alt = nome;
        $("foto-grande-nome").textContent = nome;
        $("foto-grande").showModal();
    }
    /** In fondo alla scheda: tipo di copertina e foto di quello che c'è dentro */
    function disegnaDentro(d) {
        const foto = (mieDi(d).interno ? [["interno", "Interno della copertina"]] : [])
            .concat((mieDi(d).extra || []).map(x => [`extra-${x}`, (x.charAt(0).toUpperCase() + x.slice(1)).replace(/-/g, " ")]));
        const box = $("dentro");
        box.hidden = !foto.length && !formato(d).length;
        box.innerHTML = `<h4>📦 Dentro la copertina</h4>
            ${formato(d).length ? `<div class="etichette">${formato(d).map(t => `<span>${esc(t)}</span>`).join("")}</div>` : ""}
            ${foto.length ? `<div class="dentro-foto">${foto.map(([file, nome]) => `
                <button type="button" data-foto="${esc(percorsoFoto(d, file))}" data-nome="${esc(nome)}"><img src="${esc(percorsoFoto(d, file))}" alt="" loading="lazy"><span>${esc(nome)}</span></button>`).join("")}</div>` : ""}`;
    }

    // Il retro: l'immagine vera se c'è ("retro" nei dati), altrimenti uno disegnato con la tracklist
    function retroHTML(d) {
        if (retroDi(d)) return `<img src="${esc(retroDi(d))}" alt="">`;
        const gruppi = new Map();
        (d.tracklist || []).forEach(b => {
            const chiave = b.lato ? `${b.disco ?? 1}|${b.lato}` : "1|A";
            if (!gruppi.has(chiave)) gruppi.set(chiave, { disco: b.disco ?? 1, lato: b.lato || "A", brani: [] });
            gruppi.get(chiave).brani.push(b);
        });
        const piuDischi = new Set([...gruppi.values()].map(g => g.disco)).size > 1;
        const lati = [...gruppi.values()].map(g => `
            <span class="rf-lato"><b>${piuDischi ? `Disco ${esc(g.disco)} · ` : ""}Lato ${esc(g.lato)}</b>
                ${g.brani.map(b => `<span class="rf-brano">${esc(b.n)}. ${esc(b.titolo)}</span>`).join("")}
            </span>`).join("");
        return `<span class="retro-finto">
            <span class="rf-testa"><b>${esc(d.album)}</b><span>${esc(d.artista)}${d.anno ? ` · ${esc(d.anno)}` : ""}</span></span>
            <span class="rf-lati">${lati || `<span class="rf-brano">Tracklist non disponibile</span>`}</span>
            <span class="rf-piede"><span>33⅓ RPM · STEREO</span><span>🍌 collezione di Antonino</span></span>
        </span>`;
    }

    function ruota(x, y, conTransizione) {
        rotazione = { x, y };
        const disco = $("ispeziona-disco");
        disco.classList.toggle("libero", !conTransizione);
        disco.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`;
    }

    // Anima il palco dalla posizione del disco nella cesta al centro (o al contrario)
    function animaDaCesta(el, verso) {
        const palco = $("ispeziona-palco");
        const da = el.getBoundingClientRect();
        palco.style.transition = "none";
        palco.style.transform = "none";
        const a = palco.getBoundingClientRect();
        const posCesta = `translate(${da.left + da.width / 2 - (a.left + a.width / 2)}px, ${da.top + da.height / 2 - (a.top + a.height / 2)}px) scale(${da.width / a.width})`;
        if (verso === "su") {
            palco.style.transform = posCesta;
            void palco.offsetWidth;
            palco.style.transition = "";
            palco.style.transform = "none";
        } else {
            void palco.offsetWidth;
            palco.style.transition = "";
            palco.style.transform = posCesta;
        }
    }

    function alza() {
        const d = mostrati[attuale];
        const el = document.querySelector(`#cesta-dischi .vinile[data-i="${attuale}"]`);
        if (!d || !el || ispezionato >= 0) return;
        ispezionato = attuale;
        $("ispeziona-fronte").src = coverDi(d);
        $("ispeziona-disco").dataset.copertina = d.copertina || "singola";   // cambia lo spessore
        $("ispeziona-apri").hidden = !mieDi(d).interno;
        $("ispeziona-fronte").alt = `Copertina di ${d.album}`;
        $("ispeziona-retro").innerHTML = retroHTML(d);
        ruota(0, 0, false);
        const box = $("ispeziona");
        box.hidden = false;
        document.body.classList.add("ispezione-aperta");
        animaDaCesta(el, "su");
        el.classList.add("alzato");
        requestAnimationFrame(() => box.classList.add("aperto"));
        setTimeout(() => $("ispeziona-disco").focus({ preventScroll: true }), 50);
    }

    // Rimette giù il disco: con l'animazione verso la cesta, o di colpo (prima di aprire il giradischi)
    function abbassa(diColpo) {
        if (ispezionato < 0) return;
        const box = $("ispeziona");
        const el = document.querySelector(`#cesta-dischi .vinile[data-i="${ispezionato}"]`);
        const fine = () => {
            box.hidden = true;
            box.classList.remove("aperto");
            document.body.classList.remove("ispezione-aperta");
            if (el) el.classList.remove("alzato");
            $("ispeziona-palco").style.transform = "none";
        };
        ispezionato = -1;
        if (diColpo || !el) return fine();
        ruota(0, 0, true);
        box.classList.remove("aperto");
        animaDaCesta(el, "giu");
        setTimeout(fine, 450);
        $("cesta").focus({ preventScroll: true });
    }

    function ascoltaIspezionato() {
        const d = mostrati[ispezionato];
        if (!d) return;
        abbassa(true);
        openVinylModal(d);
    }

    function initIspeziona() {
        const box = $("ispeziona");
        const disco = $("ispeziona-disco");
        let presa = null;
        disco.addEventListener("pointerdown", (e) => {
            e.preventDefault();
            disco.setPointerCapture(e.pointerId);
            presa = { x: e.clientX, y: e.clientY, rot: { ...rotazione }, mosso: false };
        });
        disco.addEventListener("pointermove", (e) => {
            if (!presa) return;
            const dx = e.clientX - presa.x, dy = e.clientY - presa.y;
            if (Math.hypot(dx, dy) > 6) presa.mosso = true;
            if (!presa.mosso) return;
            ruota(Math.max(-45, Math.min(45, presa.rot.x - dy * 0.4)), presa.rot.y + dx * 0.6, false);
        });
        const lascia = (e) => {
            if (!presa) return;
            const { mosso } = presa;
            presa = null;
            if (!mosso && e.type === "pointerup") ascoltaIspezionato();   // un clic: al giradischi
        };
        disco.addEventListener("pointerup", lascia);
        disco.addEventListener("pointercancel", lascia);
        // Da tastiera: Invio/spazio ascolta, frecce girano
        disco.addEventListener("keydown", (e) => {
            if (e.key === "Enter" || e.key === " ") { e.preventDefault(); ascoltaIspezionato(); }
            else if (e.key === "ArrowLeft") { e.preventDefault(); ruota(rotazione.x, rotazione.y - 30, true); }
            else if (e.key === "ArrowRight") { e.preventDefault(); ruota(rotazione.x, rotazione.y + 30, true); }
            else if (e.key === "ArrowUp") { e.preventDefault(); ruota(Math.min(45, rotazione.x + 15), rotazione.y, true); }
            else if (e.key === "ArrowDown") { e.preventDefault(); ruota(Math.max(-45, rotazione.x - 15), rotazione.y, true); }
        });

        $("ispeziona-gira").addEventListener("click", () => ruota(0, Math.round(rotazione.y / 180) * 180 + 180, true));
        $("ispeziona-apri").addEventListener("click", () => {
            const d = mostrati[ispezionato];
            if (d) apriFoto(percorsoFoto(d, "interno"), "Interno della copertina");
        });
        $("ispeziona-ascolta").addEventListener("click", ascoltaIspezionato);
        // La foto in grande si chiude con la ✕, con Esc o cliccando fuori; la scheda sotto resta aperta
        const grande = $("foto-grande");
        grande.addEventListener("click", (e) => { if (e.target.tagName !== "IMG") grande.close(); });
        grande.addEventListener("keydown", (e) => e.stopPropagation());
        $("dentro").addEventListener("click", (e) => {
            const b = e.target.closest("[data-foto]");
            if (b) apriFoto(b.dataset.foto, b.dataset.nome);
        });
        $("ispeziona-giu").addEventListener("click", () => abbassa(false));
        // Clic sullo sfondo o Esc: il disco torna nella cesta
        box.addEventListener("click", (e) => { if (e.target === box) abbassa(false); });
        document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ispezionato >= 0) abbassa(false); });
    }

    // Il disco davanti si alza un attimo, poi si apre la scheda col giradischi
    function tiraFuori() {
        const d = mostrati[attuale];
        if (!d) return;
        const el = document.querySelector(`#cesta-dischi .vinile[data-i="${attuale}"]`);
        if (el) {
            el.classList.add("tirato");
            setTimeout(() => el.classList.remove("tirato"), 700);
        }
        setTimeout(() => openVinylModal(d), 280);
    }

    // =====================================================================
    // 2. FILTRI: genere + ricerca insieme
    // =====================================================================
    function applicaFiltri() {
        const testo = testoRicerca.toLowerCase().trim();
        const filtrati = allAlbums.filter(d => {
            const genere = (d.genere || "").toLowerCase();
            if (genereAttivo !== "all" && !genere.includes(genereAttivo)) return false;
            if (!testo) return true;
            return [d.artista, d.album, d.genere, d.anno].some(v => String(v || "").toLowerCase().includes(testo));
        });
        riempiCesta(filtrati);
    }

    function initFiltri() {
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                genereAttivo = (btn.dataset.genre || "all").toLowerCase();
                document.querySelectorAll('.filter-btn').forEach(b => b.classList.toggle('active', b === btn));
                applicaFiltri();
            });
        });

        const ricerca = $('vinyl-search');
        if (ricerca) {
            let timer;
            ricerca.addEventListener('input', () => {
                clearTimeout(timer);
                timer = setTimeout(() => { testoRicerca = ricerca.value; applicaFiltri(); }, 150);
            });
        }
    }

    // =====================================================================
    // 2b. "SUL MIO PIATTO": la carta che gira e pesca un disco a caso
    // =====================================================================
    function initPiatto() {
        const carta = $("piatto-carta");
        if (!carta) return;
        // Solo le canzoni con la spunta "Usa nella carta" (admin, scheda Canzoni). Se non ce n'è nessuna, la carta gira e torna alla frase iniziale
        const scelte = allAlbums.flatMap(disco => Object.values(disco.canzoni || {})
            .filter(c => c && !c.nascosta && (c.titolo || c.testo || c.traduzione)).map(canzone => ({ disco, canzone })));
        let pescato = null, ultimoVerso = -1, gira = false, mazzo = [];
        const acaso = (l) => l[Math.floor(Math.random() * l.length)];

        // Il logo (foto "logo" di py/foto-vinili.py) vale per tutti i dischi dello stesso artista
        const logoDi = (d) => { const x = allAlbums.find(a => a.artista === d.artista && mieDi(a).logo); return x ? percorsoFoto(x, "logo") : ""; };
        // Un mazzo mescolato: prima di rivedere una canzone escono tutte le altre
        const pesca = () => {
            if (!mazzo.length) {
                mazzo = scelte.length > 1 ? scelte.filter(s => s !== pescato) : [...scelte];
                for (let i = mazzo.length - 1; i > 0; i--) { const k = Math.floor(Math.random() * (i + 1)); [mazzo[i], mazzo[k]] = [mazzo[k], mazzo[i]]; }
            }
            return mazzo.pop();
        };
        const faccia = ({ disco: d, canzone }) => {
            const logo = logoDi(d);
            // Testo e traduzione, scritti nell'admin: la riga 1 dell'uno sta sopra la riga 1 dell'altra, e così via
            const righe = (t) => String(t || "").split("\n").map(r => r.trim()).filter(Boolean);
            // Se la traduzione è sulla stessa riga ("originale – traduzione"), la divide qui
            const coppie = righe(canzone.testo).map(r => canzone.traduzione ? [r] : r.split(/\s+[–—]\s+/));
            const versi = coppie.map(c => c[0]), tradotti = canzone.traduzione ? righe(canzone.traduzione) : coppie.map(c => c.slice(1).join(" – "));
            // È un pezzo preso dalla canzone, non tutto il testo: «… sopra e …» in fondo li mette il CSS (.piatto-versi).
            // Qui si tolgono virgolette e puntini già scritti all'inizio e alla fine, per non averli doppi
            const citazione = (l) => l.map((r, i) => {
                if (!r) return r;
                if (i === 0) r = r.replace(/^[\s«"“”.…]+/, "");
                if (i === l.length - 1) r = r.replace(/[\s»"“”.,;…]+$/, "");
                return r;
            });
            const originale = citazione(versi), traduzione = citazione(versi.length ? tradotti.slice(0, versi.length) : tradotti);
            // Originale in grassetto, italiano in corsivo: ognuno ha il suo stile anche se l'altro manca
            const strofa = versi.length
                ? originale.map((v, i) => `<li>${esc(v)}${traduzione[i] ? `<small>${esc(traduzione[i])}</small>` : ""}</li>`)
                : traduzione.map(t => `<li class="solo-italiano">${esc(t)}</li>`);
            return `<div class="piatto-chi">
                    ${logo ? `<img class="piatto-logo" src="${esc(logo)}" alt="${esc(d.artista)}">` : `<b class="piatto-nome">${esc(d.artista)}</b>`}
                </div>
                <div class="piatto-testo">
                    <b class="piatto-brano">${esc(canzone.titolo || d.album)}</b><hr>
                    ${strofa.length ? `<ul class="piatto-versi">${strofa.join("")}</ul>`
                        : `<p class="piatto-attesa"><i class="fa-solid fa-pen-nib" aria-hidden="true"></i> Testo in arrivo…<small>Sto ancora scegliendo le righe che preferisco.</small></p>`}
                </div>`;
        };

        // La carta ha sempre la stessa misura: si usano le lettere più grandi che ci stanno (sotto i 13px il testo si scorre)
        function adattaTesto() {
            const testo = carta.querySelector(".piatto-versi");
            if (!testo) return;
            const ciSta = () => testo.scrollHeight <= testo.clientHeight + 1;
            testo.classList.remove("scorre");
            for (let px = 24; px >= 13; px -= 0.5) {
                testo.style.fontSize = px + "px";
                if (ciSta()) return;
            }
            testo.classList.add("scorre");
        }
        window.addEventListener("resize", adattaTesto);

        // "Inizio": la carta gira e torna alla frase che si vede appena aperta la pagina
        const inizio = $("piatto-inizio"), fraseIniziale = $("piatto-faccia").innerHTML;

        async function giraCarta(daCapo = false) {
            if (gira) return;
            gira = true;
            pescato = daCapo ? null : pesca();
            // Pronta prima del giro, così il logo non compare in ritardo
            const pronta = new Image();
            const logo = pescato ? logoDi(pescato.disco) : "";
            if (logo) pronta.src = logo;
            const attesa = !logo ? null : Promise.race([pronta.decode().catch(() => {}), new Promise(r => setTimeout(r, 700))]);
            // su, giù, destra, sinistra: mai due volte di seguito la stessa
            const versi = [["X", 1], ["X", -1], ["Y", 1], ["Y", -1]];
            ultimoVerso = acaso([0, 1, 2, 3].filter(v => v !== ultimoVerso));
            const [asse, segno] = versi[ultimoVerso];
            const giro = (da, a, easing) => {
                if (!carta.animate || document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return Promise.resolve();
                const animazione = carta.animate([{ transform: `rotate${asse}(${da * segno}deg)` }, { transform: `rotate${asse}(${a * segno}deg)` }],
                    { duration: 280, easing, fill: "forwards" });
                // Il browser può fermare le animazioni (pagina in secondo piano): dopo un attimo si va avanti lo stesso
                return Promise.race([animazione.finished.catch(() => {}), new Promise(r => setTimeout(r, 450))]);
            };
            await Promise.all([giro(0, 90, "ease-in"), attesa]);
            if (pescato) {
                $("piatto-faccia").className = "piatto-faccia pescata";
                $("piatto-faccia").innerHTML = faccia(pescato);
                adattaTesto();
            } else {
                $("piatto-faccia").className = "piatto-faccia";
                $("piatto-faccia").innerHTML = fraseIniziale;
                if (document.activeElement === inizio) carta.focus({ preventScroll: true });
            }
            inizio.hidden = !pescato;
            await giro(-90, 0, "cubic-bezier(0.2, 0.9, 0.3, 1.2)");
            carta.getAnimations?.().forEach(a => a.cancel());
            gira = false;
        }
        carta.addEventListener("click", () => giraCarta());
        inizio.addEventListener("click", (e) => { e.stopPropagation(); giraCarta(true); });
        carta.addEventListener("keydown", (e) => {
            if (e.target !== carta || (e.key !== "Enter" && e.key !== " ")) return;
            e.preventDefault();
            giraCarta();
        });
    }

    // =====================================================================
    // 3. CARICAMENTO DATI
    // =====================================================================
    async function caricaCollezione() {
        const loader = $('loader-container');
        try {
            const [{ elenco }, mie] = await Promise.all([
                Dati.carica('vinili'),
                fetch("dati/vinili/foto.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : {}).catch(() => ({}))
            ]);
            fotoMie = mie;
            const comeLista = (x) => Array.isArray(x) ? x.filter(Boolean) : (x && typeof x === "object" ? Object.values(x) : []);
            allAlbums = elenco
                .filter(d => d && d.album)
                .map(d => ({ ...d, tracklist: comeLista(d.tracklist) }))
                .sort((a, b) => String(a.artista || "").localeCompare(String(b.artista || ""), "it")
                             || String(a.anno || "").localeCompare(String(b.anno || "")));
            initPiatto();
            applicaFiltri();
            document.querySelector(".negozio")?.classList.add("pronto");
        } catch (error) {
            console.error("Errore caricamento vinili:", error);
            if (loader) loader.innerHTML = `<p class="errore-caricamento">Non riesco a caricare i vinili. Riprova tra poco.</p>`;
            return;
        }
        if (loader) loader.style.display = "none";
    }

    // =====================================================================
    // 4. LA SCHEDA CON IL GIRADISCHI: un piccolo gioco, in andata e ritorno
    //    Dove sta il disco (pos):
    //      dentro -> clic sulla copertina -> meta (esce a metà)
    //      meta   -> trascinalo fuori      -> mano (in primo piano: qui si gira lato A / lato B)
    //      mano   -> trascinalo sul piatto -> piatto
    //    Sul giradischi:
    //      pulsante ⏻ -> acceso/spento (il disco gira solo se acceso)
    //      braccio sul disco + acceso -> compaiono le canzoni; clic su una canzone -> la puntina scende e suona
    //    Tutto si può fare al contrario (puntina a riposo, spegni, disco via, nella copertina, nella cesta).
    //    "Salta" porta subito alle canzoni.
    // =====================================================================
    const LARGHEZZA_SCENA = 760;   // la scena è disegnata a questa misura e poi rimpicciolita se serve

    // Misure della scena (in pixel della scena, vedi vinili.css: vanno cambiate insieme)
    const DISCO_CENTRO = { x: 35 + 145, y: 45 + 145 };    // centro del disco dentro la copertina
    const PIATTO_CENTRO = { x: 550, y: 190 };
    const POS_DISCO = {
        dentro: { x: 0, y: 0 },
        meta: { x: 150, y: 0 },      // mezzo fuori dalla copertina
        mano: { x: 200, y: 0 },      // in primo piano, al centro (in CSS è anche un po' più grande)
        piatto: { x: 370, y: 0 }
    };
    const PERNO_BRACCIO = { x: 712, y: 62 };
    const ANGOLO_RIPOSO = -4, ANGOLO_SUL_DISCO = 17, ANGOLO_MAX = 33, ANGOLO_INIZIO = 20, ANGOLO_FINE = 31;

    const gioco = {
        pos: "dentro",        // dentro | meta | mano | piatto
        acceso: false,        // giradischi acceso
        braccioSu: false,     // true = puntina appoggiata sul disco
        suona: false,         // una canzone sta suonando
        uscito: false,        // il disco è già uscito almeno una volta (per "Rimettilo nella cesta")
        titolo: ""
    };
    let posDisco = { ...POS_DISCO.dentro };
    let angolo = ANGOLO_RIPOSO;
    let lati = [];          // { disco, lato, ul } uno per lato del disco
    let latoAttivo = 0;
    let discoAperto = null; // il vinile della scheda aperta
    let occupato = false;   // la scena sta cambiando disco da sola: per un attimo non si tocca niente
    let prossimo = -1;      // il lato scelto durante lo scambio
    let turnoScambio = 0;   // chiudendo la scheda, lo scambio in corso si ferma
    let avviso = "";        // messaggio una tantum (sostituisce il suggerimento fino al prossimo cambio)

    function adattaScena() {
        const cornice = $("scena-cornice");
        if (!cornice) return;
        const scala = Math.min(1, cornice.clientWidth / LARGHEZZA_SCENA);
        cornice.style.setProperty("--scala", scala);
    }
    window.addEventListener("resize", adattaScena);

    const canzoniVisibili = () => gioco.pos === "piatto" && gioco.braccioSu && gioco.acceso;

    function nomeStato() {
        if (gioco.pos === "dentro") return "copertina";
        if (gioco.pos === "meta") return "fuori";
        if (gioco.pos === "mano") return "mano";
        if (gioco.suona) return "suona";
        return gioco.braccioSu ? "braccio" : "piatto";
    }

    function suggerimento() {
        const altro = altroLato() >= 0;
        switch (nomeStato()) {
            case "copertina":
                return gioco.uscito
                    ? "📦 Il disco è di nuovo nella sua copertina: puoi rimetterlo nella cesta o tirarlo fuori ancora"
                    : "👆 Clicca la copertina per tirare fuori il disco";
            case "fuori":
                return "✋ Trascina il disco fuori dalla copertina · 👆 oppure clicca la copertina per rimetterlo dentro";
            case "mano":
                return altro
                    ? "🔄 Ce l'hai in mano: giralo per scegliere il lato (o clicca il disco), poi trascinalo sul giradischi"
                    : "✋ Ce l'hai in mano: trascinalo sul giradischi (o rimettilo nella copertina)";
            case "piatto":
                return gioco.acceso
                    ? "🎚️ Il disco gira: trascina la puntina sul disco · oppure spegni e togli il disco"
                    : "⏻ Accendi il giradischi col pulsante in basso · oppure trascina via il disco";
            case "braccio":
                if (gioco.acceso && !lati[latoAttivo]?.ul) return "🤷 Di questo disco non ho ancora scritto le canzoni · per toglierlo riporta prima la puntina a riposo";
                return gioco.acceso
                    ? "🎵 Scegli una canzone qui sotto · per togliere il disco riporta prima la puntina a riposo"
                    : "⏻ La puntina è sul disco: accendi il giradischi per sentire le canzoni";
            default:
                return `🎶 In ascolto: ${gioco.titolo}`;
        }
    }

    // Aggiorna tutto quello che si vede in base allo stato del gioco
    function aggiorna(messaggio) {
        const scena = $("scena");
        scena.dataset.stato = nomeStato();
        scena.classList.toggle("acceso", gioco.acceso);
        scena.classList.toggle("gira", gioco.acceso && gioco.pos === "piatto");
        const btn = $("accensione");
        btn.setAttribute("aria-pressed", String(gioco.acceso));
        btn.title = gioco.acceso ? "Spegni il giradischi" : "Accendi il giradischi";
        $("braccio").classList.toggle("giu", gioco.suona);

        avviso = messaggio || "";
        $("suggerimento").textContent = avviso || suggerimento();

        const stato = nomeStato();
        $("salta").hidden = occupato || canzoniVisibili();
        scena.classList.toggle("scambio", occupato);
        $("riponi").hidden = occupato || !(stato === "copertina" && gioco.uscito);
        $("gira-disco").hidden = occupato || !(stato === "mano" && altroLato() >= 0);
        const lista = document.querySelector("#vinyl-modal .modal-tracklist");
        if (lista) lista.classList.toggle("bloccata", !canzoniVisibili());
    }

    function mettiDisco(pos) {
        posDisco = { ...pos };
        $("scena-disco").style.transform = `translate(${pos.x}px, ${pos.y}px)`;
    }
    function spostaDisco(dove) {
        gioco.pos = dove;
        if (dove !== "dentro") gioco.uscito = true;
        mettiDisco(POS_DISCO[dove]);
    }

    function mettiBraccio(a) {
        angolo = a;
        $("braccio").style.setProperty("--angolo", `${a}deg`);
    }

    // Da coordinate del mouse/dito a coordinate della scena (che può essere rimpicciolita)
    function puntoScena(e) {
        const r = $("scena").getBoundingClientRect();
        const scala = r.width / LARGHEZZA_SCENA;
        return { x: (e.clientX - r.left) / scala, y: (e.clientY - r.top) / scala };
    }

    function preparaGioco() {
        turnoScambio++;
        occupato = false;
        prossimo = -1;
        fermaAudio();
        disegnaLati();
        $("scena-disco").classList.remove("trascinando");
        $("braccio").classList.remove("trascinando", "giu");
        Object.assign(gioco, { pos: "dentro", acceso: false, braccioSu: false, suona: false, uscito: false, titolo: "" });
        mettiDisco(POS_DISCO.dentro);
        mettiBraccio(ANGOLO_RIPOSO);
        aggiorna();
        // Chi ha chiesto meno animazioni salta direttamente alle canzoni
        if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) salta();
    }

    function salta() {
        spostaDisco("piatto");
        gioco.acceso = true;
        gioco.braccioSu = true;
        mettiBraccio(ANGOLO_INIZIO);
        aggiorna();
    }

    function accendiSpegni() {
        if (occupato) return;
        gioco.acceso = !gioco.acceso;
        if (!gioco.acceso && gioco.suona) fermaAudio();   // spento: la musica si ferma
        aggiorna();
    }

    // ---- I lati del disco ----
    function altroLato() {
        const att = lati[latoAttivo];
        if (!att) return -1;
        return lati.findIndex((l, i) => i !== latoAttivo && l.disco === att.disco);
    }

    // Un disco solo: Lato A | Lato B. Più dischi: prima il disco (con la sua etichetta), poi il lato di quel disco
    function disegnaLati() {
        const box = $("lati");
        const scelto = lati[prossimo >= 0 ? prossimo : latoAttivo];
        const dischi = [...new Set(lati.map(l => l.disco))];
        const fuoco = box.contains(document.activeElement) ? document.activeElement.dataset : null;   // per chi usa la tastiera
        const quante = (n) => lati.filter(l => l.disco === n).reduce((t, l) => t + (l.ul ? l.ul.children.length : 0), 0);
        box.hidden = lati.length < 2;
        const facce = lati.map((l, i) => ({ l, i })).filter(({ l }) => l.disco === scelto?.disco);
        box.innerHTML = (dischi.length > 1 ? `<div class="scelta-dischi" role="group" aria-label="Scegli il disco">${dischi.map(n => {
            const c = quante(n);
            return `<button type="button" class="scelta-disco" data-disco="${n}" aria-pressed="${n === scelto.disco}">
                <span class="mini-disco"><img src="${esc(etichettaDi(discoAperto, n, lati.find(l => l.disco === n).lato))}" alt=""></span>
                <span><b>Disco ${n}</b><small>${c ? `${c} ${c === 1 ? "canzone" : "canzoni"}` : "senza lista"}</small></span></button>`;
        }).join("")}</div>` : "") + (facce.length > 1 ? `<div class="scelta-lato" role="group" aria-label="Scegli il lato">${facce.map(({ l, i }) =>
            `<button type="button" class="lato-btn${l === scelto ? " attivo" : ""}" data-lato="${i}" aria-pressed="${l === scelto}">Lato ${esc(l.lato)}</button>`).join("")}</div>` : "");
        if (fuoco) box.querySelector(fuoco.disco ? `[data-disco="${fuoco.disco}"]` : `[data-lato="${fuoco.lato}"]`)?.focus({ preventScroll: true });
    }

    function impostaLato(i) {
        latoAttivo = i;
        lati.forEach((l, k) => { if (l.ul) l.ul.hidden = k !== i; });
        const n = lati[i].disco, lettera = lati[i].lato;
        $("lato-lettera").textContent = lettera;
        $("lato-lettera").hidden = etichettaVera(discoAperto, n, lettera);   // sulla foto vera il lato c'è già
        $("scena-etichetta").src = etichettaDi(discoAperto, n, lettera);
        disegnaRiserve(n);
        const titolo = $("lato-titolo");
        if (titolo) {
            const piuDischi = new Set(lati.map(l => l.disco)).size > 1;
            titolo.textContent = `· ${piuDischi ? `Disco ${lati[i].disco}, ` : ""}Lato ${lati[i].lato}`;
        }
        disegnaLati();
    }

    // Doppi e cofanetti: gli altri dischi escono dietro a quello in uso; un clic su uno di loro lo sceglie
    const MAX_RISERVE = 3;
    function disegnaRiserve(inUso) {
        const altri = Array.from({ length: quantiDischi(discoAperto) }, (_, k) => k + 1).filter(n => n !== inUso).slice(0, MAX_RISERVE);
        $("dischi-riserva").innerHTML = altri.map((n, k) => {
            const { lato } = lati.find(l => l.disco === n);
            return `<button type="button" class="riserva" data-disco="${n}" style="--posto:${altri.length - k}" title="Disco ${n}" aria-label="Prendi il disco ${n}">
                <span class="disco-giro"><span class="etichetta"><img src="${esc(etichettaDi(discoAperto, n, lato))}" alt=""></span></span></button>`;
        }).join("");
    }

    // Il disco si ribalta (si vede girare) e a metà giro cambia lato
    function ribalta(i, messaggio) {
        const r = $("disco-ribalta");
        r.classList.remove("ribalta");
        void r.offsetWidth;
        r.classList.add("ribalta");
        setTimeout(() => { impostaLato(i); aggiorna(messaggio || `🔄 Ecco il lato ${lati[i].lato}: ora trascinalo sul giradischi`); }, 300);
        setTimeout(() => r.classList.remove("ribalta"), 650);
    }

    /** Un clic su un disco: il suo primo lato (se è già quello in uso, resta il lato di adesso) */
    function scegliDisco(n) {
        const scelto = lati[prossimo >= 0 ? prossimo : latoAttivo];
        if (scelto && scelto.disco === n) return;
        scegliLato(lati.findIndex(l => l.disco === n));
    }

    // Cambiare disco o lato si può sempre: i passaggi (puntina, copertina, giro) li fa la scena da sola,
    // e alla fine tutto torna com'era: se si stavano guardando le canzoni, compaiono quelle nuove.
    async function scegliLato(i) {
        if (!lati[i]) return;
        if (occupato) { prossimo = i; disegnaLati(); return; }   // conta l'ultimo clic
        if (i === latoAttivo) return;
        const { disco, lato } = lati[i];
        const stessoDisco = disco === lati[latoAttivo].disco;
        if (gioco.pos === "dentro") {
            impostaLato(i);
            return aggiorna(`💿 Pronto il disco ${disco}, lato ${lato}: clicca la copertina per tirarlo fuori`);
        }
        if (gioco.pos === "mano" && stessoDisco) return ribalta(i);

        const turno = ++turnoScambio;
        const fermo = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const pausa = async (ms) => { await new Promise(r => setTimeout(r, fermo ? 0 : ms)); return turno === turnoScambio; };
        const da = gioco.pos, conPuntina = gioco.braccioSu && da === "piatto";
        const messaggio = stessoDisco ? `🔄 Giro il disco sul lato ${lato}…` : `💿 Metto via il disco ${lati[latoAttivo].disco} e prendo il ${disco}…`;
        occupato = true;
        prossimo = i;
        disegnaLati();
        richiestaAudio++;   // annulla anche una ricerca ancora in corso
        fermaAudio();
        if (conPuntina) {
            gioco.braccioSu = false;
            mettiBraccio(ANGOLO_RIPOSO);
            aggiorna(messaggio);
            if (!await pausa(450)) return;
        }
        if (!stessoDisco && da !== "meta") {   // rientra passando dietro la copertina, non davanti
            spostaDisco("meta");
            aggiorna(messaggio);
            if (!await pausa(450)) return;
        }
        spostaDisco(stessoDisco ? "mano" : "dentro");
        aggiorna(messaggio);
        if (!await pausa(stessoDisco ? 700 : 450)) return;
        if (stessoDisco) {
            ribalta(i, messaggio);
            if (!await pausa(700)) return;
        } else {
            impostaLato(i);
            spostaDisco("meta");   // il disco nuovo si sfila dalla copertina
            aggiorna(messaggio);
            if (!await pausa(550)) return;
        }
        spostaDisco(stessoDisco && da === "meta" ? "mano" : da);
        aggiorna(messaggio);
        if (!await pausa(conPuntina ? 700 : 350)) return;
        if (conPuntina) {
            gioco.braccioSu = true;
            mettiBraccio(ANGOLO_INIZIO);
        }
        const poi = prossimo;
        occupato = false;
        prossimo = -1;
        disegnaLati();
        aggiorna();
        if (poi !== i) scegliLato(poi);
    }

    function initGioco() {
        // Clic sulla copertina: il disco esce a metà, oppure (se è a metà) rientra
        $("scena-copertina").addEventListener("click", () => {
            if (occupato) return;
            if (gioco.pos === "dentro") spostaDisco("meta");
            else if (gioco.pos === "meta") spostaDisco("dentro");
            else return;
            aggiorna();
        });

        // Trascinare il disco: copertina -> in mano -> piatto, e ritorno
        const disco = $("scena-disco");
        let presa = null;
        disco.addEventListener("pointerdown", (e) => {
            if (occupato || !["meta", "mano", "piatto"].includes(gioco.pos)) return;
            if (gioco.pos === "piatto" && gioco.braccioSu) {
                aggiorna("✋ La puntina è ancora sul disco: riportala a riposo prima di togliere il disco");
                return;
            }
            e.preventDefault();
            disco.setPointerCapture(e.pointerId);
            presa = { punto: puntoScena(e), pos: { ...posDisco }, mosso: false };
            disco.classList.add("trascinando");
        });
        disco.addEventListener("pointermove", (e) => {
            if (!presa) return;
            const p = puntoScena(e);
            const dx = p.x - presa.punto.x, dy = p.y - presa.punto.y;
            if (Math.hypot(dx, dy) > 6) presa.mosso = true;
            mettiDisco({ x: presa.pos.x + dx, y: presa.pos.y + dy });
        });
        const lasciaDisco = () => {
            if (!presa) return;
            const { mosso } = presa;
            presa = null;
            disco.classList.remove("trascinando");
            // Un clic (senza trascinare) sul disco in mano lo gira sull'altro lato
            if (!mosso) {
                mettiDisco(POS_DISCO[gioco.pos]);
                const j = altroLato();
                if (gioco.pos === "mano" && j >= 0) scegliLato(j);
                return;
            }
            const cx = DISCO_CENTRO.x + posDisco.x, cy = DISCO_CENTRO.y + posDisco.y;
            const vicinoPiatto = Math.hypot(cx - PIATTO_CENTRO.x, cy - PIATTO_CENTRO.y) < 120;
            const vicinoCopertina = cx < DISCO_CENTRO.x + 110;   // lasciato sopra la copertina
            if (vicinoPiatto) spostaDisco("piatto");             // si incastra sul perno
            else if (vicinoCopertina) spostaDisco("meta");       // torna mezzo dentro la copertina
            else spostaDisco("mano");                            // resta in mano, in primo piano
            aggiorna();
        };
        disco.addEventListener("pointerup", lasciaDisco);
        disco.addEventListener("pointercancel", lasciaDisco);

        // Trascinare il braccio: sul disco per le canzoni, a riposo per poter togliere il disco
        const braccio = $("braccio");
        let tieneBraccio = false;
        braccio.addEventListener("pointerdown", (e) => {
            if (occupato || gioco.pos !== "piatto") return;
            e.preventDefault();
            braccio.setPointerCapture(e.pointerId);
            tieneBraccio = true;
            if (gioco.suona) fermaAudio();
            braccio.classList.add("trascinando");
        });
        braccio.addEventListener("pointermove", (e) => {
            if (!tieneBraccio) return;
            const p = puntoScena(e);
            const a = Math.atan2(PERNO_BRACCIO.x - p.x, p.y - PERNO_BRACCIO.y) * 180 / Math.PI;
            mettiBraccio(Math.max(ANGOLO_RIPOSO, Math.min(ANGOLO_MAX, a)));
        });
        const lasciaBraccio = () => {
            if (!tieneBraccio) return;
            tieneBraccio = false;
            braccio.classList.remove("trascinando");
            gioco.braccioSu = angolo >= ANGOLO_SUL_DISCO;
            mettiBraccio(gioco.braccioSu ? Math.min(Math.max(angolo, ANGOLO_INIZIO), ANGOLO_FINE) : ANGOLO_RIPOSO);
            aggiorna();
        };
        braccio.addEventListener("pointerup", lasciaBraccio);
        braccio.addEventListener("pointercancel", lasciaBraccio);

        $("accensione").addEventListener("click", accendiSpegni);
        $("salta").addEventListener("click", salta);
        $("dischi-riserva").addEventListener("click", (e) => {
            const b = e.target.closest(".riserva");
            if (b) scegliDisco(Number(b.dataset.disco));
        });
        $("gira-disco").addEventListener("click", () => { const j = altroLato(); if (j >= 0) scegliLato(j); });
        $("riponi").addEventListener("click", () => Modal.close($("vinyl-modal")));
        $("lati").addEventListener("click", (e) => {
            const b = e.target.closest("button");
            if (b) b.dataset.disco ? scegliDisco(Number(b.dataset.disco)) : scegliLato(Number(b.dataset.lato));
        });
    }

    // La puntina scende sulla traccia giusta: le prime vicino al bordo, le ultime verso il centro
    function puntinaGiu(indice, totale, titolo) {
        const quota = totale > 1 ? indice / (totale - 1) : 0;
        mettiBraccio(ANGOLO_INIZIO + quota * (ANGOLO_FINE - ANGOLO_INIZIO));
        gioco.suona = true;
        gioco.titolo = titolo;
        aggiorna();
    }
    function puntinaSu() {
        if (!gioco.suona) return;
        gioco.suona = false;
        aggiorna();
    }

    function openVinylModal(disco) {
        const modal = $('vinyl-modal');
        if (!modal) return;

        fermaAudio();
        const richiesta = ++richiestaModal;
        const cover = coverDi(disco);
        discoAperto = disco;

        $('modal-title').textContent = disco.album;
        $('modal-artist').textContent = [disco.artista, disco.anno].filter(Boolean).join(" · ");
        $('modal-description').textContent = disco.descrizione || "Nessun aneddoto disponibile.";
        $('scena-cover').src = cover;
        $('scena-cover').alt = `Copertina di ${disco.album}`;
        disegnaDentro(disco);

        // Tracklist (nascosta finché la puntina non è sul disco) e lati
        const infoContainer = document.querySelector('.modal-info');
        const vecchia = infoContainer.querySelector('.modal-tracklist');
        if (vecchia) vecchia.remove();
        const tracklist = creaTracklist(disco);
        if (tracklist) infoContainer.appendChild(tracklist);
        // Anche i dischi di cui non ho ancora scritto le canzoni si possono prendere
        for (let n = 1; n <= quantiDischi(disco); n++) if (!lati.some(l => l.disco === n)) lati.push({ disco: n, lato: "A", ul: null });
        lati.sort((a, b) => a.disco - b.disco);
        impostaLato(0);

        // Video (se c'è un link YouTube o un .mp4): sotto la scheda
        const video = $('modal-video');
        const youtube = ottieniEmbedYouTube(disco.video);
        if (youtube) {
            video.innerHTML = `<iframe src="${esc(youtube)}" title="Video" allow="autoplay; encrypted-media" allowfullscreen></iframe>`;
            video.hidden = false;
        } else if (disco.video && disco.video.toLowerCase().endsWith('.mp4')) {
            video.innerHTML = `<video controls muted loop playsinline><source src="${esc(Dati.url(disco.video))}" type="video/mp4"></video>`;
            video.hidden = false;
        } else {
            video.innerHTML = "";
            video.hidden = true;
        }

        modal.scrollTop = 0;
        Modal.open(modal, {
            onClose: () => {
                if (richiesta !== richiestaModal) return;
                fermaAudio();
                richiestaAudio++;   // annulla eventuali ricerche audio ancora in corso
                setTimeout(() => {
                    if (richiesta === richiestaModal && !Modal.isOpen(modal)) video.innerHTML = "";
                }, 300);
            }
        });

        adattaScena();
        preparaGioco();
    }

    // Tracklist divisa per lato: disco e lato si scelgono dalla barra sopra (disegnaLati).
    function creaTracklist(disco) {
        lati = [];
        if (!Array.isArray(disco.tracklist) || disco.tracklist.length === 0) return null;

        const gruppi = new Map();
        disco.tracklist.forEach(brano => {
            const conLato = brano.disco != null && brano.lato;
            const chiave = conLato ? `${brano.disco}|${brano.lato}` : "1|A";
            if (!gruppi.has(chiave)) gruppi.set(chiave, { disco: conLato ? brano.disco : 1, lato: conLato ? brano.lato : "A", brani: [] });
            gruppi.get(chiave).brani.push(brano);
        });

        const box = document.createElement('div');
        box.className = 'modal-tracklist bloccata';
        box.innerHTML = `<h4><i class="fas fa-list"></i> Tracce <span class="lato-titolo" id="lato-titolo"></span></h4>
            <p class="tracklist-attesa">🎶 Le canzoni compaiono quando appoggi la puntina sul disco (oppure premi “Salta”).</p>`;
        const liste = document.createElement('div');
        liste.className = 'tracklist-containers';

        [...gruppi.values()].forEach((g) => {
            const ul = document.createElement('ul');
            ul.className = 'tab-content';
            g.brani.forEach((brano, indice) => {
                const li = document.createElement('li');
                li.className = 'track-row';
                li.innerHTML = `
                    <div class="track-title"><span class="track-n">${esc(brano.n)}.</span><span>${esc(brano.titolo)}</span></div>
                    <button class="play-btn" title="Ascolta un'anteprima" aria-label="Ascolta ${esc(brano.titolo)}"><i class="fas fa-play-circle"></i></button>`;
                li.querySelector('.play-btn').addEventListener('click', (e) =>
                    gestisciAudio(e.currentTarget, brano.audio || null, disco.artista, brano.titolo, indice, g.brani.length));
                ul.appendChild(li);
            });
            liste.appendChild(ul);
            lati.push({ disco: Number(g.disco) || 1, lato: g.lato, ul });
        });

        box.appendChild(liste);
        return box;
    }

    // =====================================================================
    // 5. AUDIO (la puntina scende e le note volano mentre un brano suona)
    // =====================================================================
    function impostaIcona(btn, stato) {
        const icon = btn && btn.querySelector('i');
        if (!icon) return;
        icon.className = {
            play: 'fas fa-play-circle',
            pausa: 'fas fa-pause-circle',
            carico: 'fas fa-spinner fa-spin'
        }[stato];
    }

    let ultimaTraccia = null;   // { indice, totale, titolo } per rimettere giù la puntina dopo una pausa

    // --- Ricerca dell'anteprima su iTunes ---
    // Minuscolo, senza accenti, punteggiatura e parti tra parentesi ("(feat. …)", "[Remastered]")
    const semplice = (t) => String(t || "").replace(/[([][^)\]]*[)\]]/g, " ").toLowerCase()
        .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/&/g, " and ").replace(/['’`.]/g, "")
        .replace(/[^a-z0-9]+/g, " ").replace(/^\s*the\s+/, "").trim();
    const unoNellAltro = (a, b) => Boolean(a && b) && (` ${a} `.includes(` ${b} `) || ` ${b} `.includes(` ${a} `));

    /** Tra i risultati, il brano giusto: stesso artista e titolo uguale (o quasi). Se non c'è, null: meglio niente che un'altra canzone. */
    function scegliBrano(risultati, artista, titolo) {
        const a = semplice(artista), t = semplice(titolo) || String(titolo).toLowerCase();
        const suoi = (risultati || []).filter(r => r.previewUrl && unoNellAltro(semplice(r.artistName), a));
        return suoi.find(r => semplice(r.trackName) === t) || suoi.find(r => unoNellAltro(semplice(r.trackName), t)) || null;
    }

    /** Prima il catalogo italiano (quello americano non ha molti artisti italiani), poi quello americano. */
    async function cercaAnteprima(artista, titolo) {
        const query = encodeURIComponent(`${artista} ${titolo.replace(/[([][^)\]]*[)\]]/g, " ").trim() || titolo}`);
        // iTunes a volte rifiuta un singolo indirizzo (403): si prova anche il successivo prima di arrendersi
        let rifiutate = 0;
        const paesi = ["IT", "it", "US"];
        for (const paese of paesi) {
            if (paese === "it" && !rifiutate) continue;   // riserva: serve solo se "IT" è stato rifiutato
            const res = await fetch(`https://itunes.apple.com/search?term=${query}&entity=song&limit=15&country=${paese}`);
            if (!res.ok) { rifiutate++; continue; }
            const brano = scegliBrano((await res.json()).results, artista, titolo);
            if (brano) return brano.previewUrl;
        }
        if (rifiutate) throw new Error("iTunes ha rifiutato la ricerca");
        return null;
    }

    async function gestisciAudio(btn, audioFisso, artista, titolo, indice = 0, totale = 1) {
        // Stesso brano: play / pausa
        if (audioCorrente && bottoneCorrente === btn) {
            if (audioCorrente.paused) {
                audioCorrente.play().then(() => {
                    impostaIcona(btn, 'pausa');
                    puntinaGiu(indice, totale, titolo);
                }).catch(() => {});
            } else {
                audioCorrente.pause();
                impostaIcona(btn, 'play');
                puntinaSu();
            }
            return;
        }

        fermaAudio();
        const richiesta = ++richiestaAudio;
        let url = audioFisso, errore = false;
        ultimaTraccia = { indice, totale, titolo };
        puntinaGiu(indice, totale, titolo);   // la puntina va subito sulla traccia

        if (!url) {
            impostaIcona(btn, 'carico');
            bottoneCorrente = btn;
            try {
                url = await cercaAnteprima(artista, titolo);
            } catch (e) {
                url = null;
                errore = true;   // rete assente, o troppe ricerche ravvicinate
            }
            // Nel frattempo è stato cliccato un altro brano o chiuso il modal: questo non parte più
            if (richiesta !== richiestaAudio) {
                impostaIcona(btn, 'play');
                return;
            }
        }

        if (!url) {
            impostaIcona(btn, 'play');
            bottoneCorrente = null;
            puntinaSu();
            aggiorna(errore ? "📡 iTunes non risponde: riprova tra un minuto" : `🤷 Non trovo l'anteprima di "${titolo}": prova con un'altra canzone`);
            return;
        }

        audioCorrente = new Audio(url);
        bottoneCorrente = btn;
        audioCorrente.onended = () => fermaAudio();
        try {
            await audioCorrente.play();
            if (richiesta === richiestaAudio) impostaIcona(btn, 'pausa');
        } catch (e) {
            // Se intanto è partito un altro brano, l'errore di questo non deve fermarlo né alzargli la puntina
            if (richiesta === richiestaAudio) fermaAudio();
        }
    }

    function fermaAudio() {
        if (audioCorrente) {
            audioCorrente.pause();
            audioCorrente.src = "";
        }
        if (bottoneCorrente) impostaIcona(bottoneCorrente, 'play');
        audioCorrente = null;
        bottoneCorrente = null;
        if ($("braccio")) puntinaSu();
    }

    function ottieniEmbedYouTube(url) {
        if (!url || (!url.includes("youtube.com") && !url.includes("youtu.be"))) return null;
        let videoId = "";
        if (url.includes("v=")) videoId = url.split("v=")[1].split("&")[0];
        else if (url.includes("youtu.be/")) videoId = url.split("youtu.be/")[1].split("?")[0];
        return videoId ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1&mute=1` : null;
    }

    // =====================================================================
    // 6. AVVIO
    // =====================================================================
    document.addEventListener("DOMContentLoaded", () => {
        initFiltri();
        initCesta();
        initGioco();
        caricaCollezione();
        const chiudi = document.querySelector('#vinyl-modal .close-modal');
        if (chiudi) chiudi.addEventListener('click', () => Modal.close($('vinyl-modal')));
    });
})();
