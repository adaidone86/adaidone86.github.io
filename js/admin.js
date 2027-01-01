/**
 * ADMIN.JS - Pagina di gestione (admin.html): aggiungi, modifica ed elimina
 * vinili, trekking, passioni e citazioni direttamente nel Firebase Realtime Database.
 * Appena salvi, le pagine del sito mostrano i dati nuovi (nessun commit).
 *
 * Chi può scrivere lo decidono le regole del database (firebase/database.rules.json):
 * solo gli utenti con  admins/<uid> = true  (da impostare a mano nella console).
 */
(function () {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    // gg/mm/aaaa <-> aaaa-mm-gg (il campo data del browser usa il secondo formato)
    const aIso = (it) => { const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(it || ""); return m ? `${m[3]}-${m[2]}-${m[1]}` : ""; };
    const daIso = (iso) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || ""); return m ? `${m[3]}/${m[2]}/${m[1]}` : ""; };
    const giornoDopo = (iso) => { const d = new Date(iso + "T12:00:00Z"); d.setUTCDate(d.getUTCDate() + 1); return d.toISOString().slice(0, 10); };
    const comeLista = (x) => Array.isArray(x) ? x.filter(Boolean) : (x && typeof x === "object" ? Object.values(x) : []);

    // Toglie i campi vuoti (Firebase non accetta undefined; null = cancella il campo)
    function pulisci(obj) {
        const out = {};
        for (const [k, v] of Object.entries(obj)) {
            if (v === undefined || v === null || v === "") continue;
            if (Array.isArray(v)) { if (v.length) out[k] = v.map(x => (x && typeof x === "object") ? pulisci(x) : x); continue; }
            if (typeof v === "object") { const p = pulisci(v); if (Object.keys(p).length) out[k] = p; continue; }
            out[k] = v;
        }
        return out;
    }

    const stato = {
        db: null,
        raccolta: "citazioni",   // la scheda aperta all'inizio: la prima in admin.html
        dati: { vinili: {}, trekking: {}, passioni: {}, citazioni: {} },
        idCorrente: null,     // null = nuovo elemento
        originale: null
    };

    // =====================================================================
    // MODULI: uno per raccolta
    // =====================================================================
    const RACCOLTE = {
        vinili: {
            nome: "vinile",
            titolo: (v) => `${v.artista || "?"} – ${v.album || "?"}`,
            dettaglio: (v) => [v.anno, v.genere].filter(Boolean).join(" · "),
            ordina: (a, b) => String(a.artista || "").localeCompare(String(b.artista || ""), "it"),
            disegna: disegnaVinile,
            leggi: leggiVinile
        },
        trekking: {
            nome: "trekking",
            titolo: (t) => t.titolo || "?",
            dettaglio: (t) => [t.tipo === "viaggio" ? `${t.date?.da || ""} → ${t.date?.al || ""}` : t.data, t.luogo].filter(Boolean).join(" · "),
            ordina: (a, b) => dataOrd(b) - dataOrd(a),
            disegna: disegnaTrekking,
            leggi: leggiTrekking
        },
        passioni: {   // campi e foto: js/admin-passioni.js
            nome: "passione",
            nuovo: "Nuova",
            titolo: (p) => `${p.emoji || ""} ${p.titolo || "?"}`.trim(),
            dettaglio: (p) => [p.nascosta ? "nascosta" : "", p.tipo === "scheda" ? p.motto : `${Object.values(p.foto || {}).filter(f => f && f.c).length} foto su 3`].filter(Boolean).join(" · "),
            ordina: (a, b) => (a.tipo === "scheda") - (b.tipo === "scheda") || (a.ordine || 99) - (b.ordine || 99),   // prima i capitoli, poi le schede
            disegna: (p) => AdminPassioni.disegna({ ...p, id: stato.idCorrente }, stato.dati.passioni),
            leggi: () => AdminPassioni.leggi()
        },
        citazioni: {
            nome: "citazione", nuovo: "Nuova",
            titolo: (c) => `“${String(c.frase || "").slice(0, 60)}${String(c.frase || "").length > 60 ? "…" : ""}”`,
            dettaglio: (c) => c.autore || "",
            ordina: (a, b) => String(a.autore || "").localeCompare(String(b.autore || ""), "it"),
            disegna: disegnaCitazione,
            leggi: leggiCitazione
        }
    };

    function dataOrd(t) {
        const d = t.tipo === "viaggio" ? t.date?.da : t.data;
        return new Date(aIso(d) || "1970-01-01").getTime();
    }

    const campo = (etichetta, html, classe = "") => `<label class="campo ${classe}"><span>${etichetta}</span>${html}</label>`;
    const input = (id, valore, extra = "") => `<input id="${id}" value="${esc(valore)}" ${extra}>`;
    const area = (id, valore, righe = 4) => `<textarea id="${id}" rows="${righe}">${esc(valore)}</textarea>`;

    // ---------------- VINILI ----------------
    function disegnaVinile(v = {}) {
        const tracce = comeLista(v.tracklist);
        return `
            <div class="griglia">
                ${campo("Artista *", input("f-artista", v.artista, 'required maxlength="100"'))}
                ${campo("Album *", input("f-album", v.album, 'required maxlength="150"'))}
                ${campo("Anno", input("f-anno", v.anno, 'inputmode="numeric" maxlength="4" placeholder="es. 1977"'))}
                ${campo("Genere", input("f-genere", v.genere, 'list="lista-generi" maxlength="60" placeholder="es. Rock / Soul"'))}
            </div>
            <div class="riga-itunes">
                <button type="button" class="btn" id="btn-itunes"><i class="fa-brands fa-apple"></i> Compila da iTunes</button>
                <span class="nota">Con artista e album scritti, cerca copertina, anno, genere e tracklist.</span>
            </div>
            ${campo("Descrizione / aneddoto", area("f-descrizione", v.descrizione, 3))}
            <div class="griglia griglia-cover">
                ${campo("Copertina (indirizzo immagine)", input("f-cover", v.cover, 'placeholder="https://… oppure img/vinile/…/cover.jpg"'))}
                <img id="anteprima-cover" class="anteprima" alt="" ${v.cover ? `src="${esc(Dati.url(v.cover))}"` : "hidden"}>
            </div>
            <div class="griglia griglia-cover">
                ${campo("Retro della copertina (facoltativo)", input("f-retro", v.retro, 'placeholder="https://… oppure img/vinile/…/retro.jpg"'))}
                <img id="anteprima-retro" class="anteprima" alt="" ${v.retro ? `src="${esc(Dati.url(v.retro))}"` : "hidden"}>
            </div>
            <div class="griglia">
                ${campo("Tipo di copertina", `<select id="f-copertina">
                    ${[["singola", "Singola"], ["apribile", "Apribile"], ["cofanetto", "Cofanetto"]].map(([k, n]) => `<option value="${k}" ${(v.copertina || "singola") === k ? "selected" : ""}>${n}</option>`).join("")}</select>`)}
                ${campo("Quanti dischi", input("f-dischi", v.dischi || "", 'inputmode="numeric" maxlength="2" placeholder="vuoto = li conta dalla tracklist"'))}
            </div>
            <input type="hidden" id="f-cartella" value="${esc(v.cartella || v.id || "")}">
            <p class="nota">Foto di retro, disco e contenuto: si aggiungono dal PC con py/foto-vinili.py. Senza retro, sul sito il retro viene disegnato con titolo e tracklist.</p>
            ${campo("Video YouTube (facoltativo)", input("f-video", v.video, 'placeholder="https://www.youtube.com/watch?v=…"'))}
            <fieldset class="tracce">
                <legend>Tracklist</legend>
                <div class="tracce-testa"><span>Disco</span><span>Lato</span><span>N.</span><span>Titolo</span><span></span></div>
                <div id="tracce-righe">${tracce.map(rigaTraccia).join("")}</div>
                <button type="button" class="btn btn-piccolo" id="btn-traccia"><i class="fa-solid fa-plus"></i> Brano</button>
            </fieldset>`;
    }

    function rigaTraccia(t = {}) {
        return `<div class="traccia" data-audio="${esc(t.audio || "")}">
            <input class="t-disco" value="${esc(t.disco ?? 1)}" inputmode="numeric" aria-label="Disco">
            <input class="t-lato" value="${esc(t.lato ?? "A")}" maxlength="2" aria-label="Lato">
            <input class="t-n" value="${esc(t.n ?? "")}" inputmode="numeric" aria-label="Numero">
            <input class="t-titolo" value="${esc(t.titolo ?? "")}" aria-label="Titolo">
            <button type="button" class="btn-x" title="Togli brano">✕</button>
        </div>`;
    }

    function leggiVinile() {
        const tracklist = [...document.querySelectorAll("#tracce-righe .traccia")].map(r => ({
            disco: Number(r.querySelector(".t-disco").value) || 1,
            lato: r.querySelector(".t-lato").value.trim().toUpperCase() || "A",
            n: Number(r.querySelector(".t-n").value) || 0,
            titolo: r.querySelector(".t-titolo").value.trim(),
            audio: r.dataset.audio || ""
        })).filter(t => t.titolo);
        return {
            artista: $("f-artista").value.trim(),
            album: $("f-album").value.trim(),
            anno: $("f-anno").value.trim(),
            genere: $("f-genere").value.trim(),
            descrizione: $("f-descrizione").value.trim(),
            cover: $("f-cover").value.trim(),
            retro: $("f-retro").value.trim(),
            copertina: $("f-copertina").value,
            dischi: Number($("f-dischi").value) || null,
            cartella: $("f-cartella").value || Dati.slug($("f-album").value),   // cartella delle foto in img/vinile
            video: $("f-video").value.trim(),
            tracklist: tracklist.length ? tracklist : null,
            _obbligatori: { Artista: $("f-artista").value.trim(), Album: $("f-album").value.trim() }
        };
    }

    async function compilaDaItunes() {
        const artista = $("f-artista").value.trim(), album = $("f-album").value.trim();
        if (!artista || !album) { mostraEsito("Scrivi prima artista e album.", "errore"); return; }
        const btn = $("btn-itunes");
        btn.disabled = true;
        mostraEsito("Cerco su iTunes…");
        try {
            const q = encodeURIComponent(`${artista} ${album}`);
            const r = await (await fetch(`https://itunes.apple.com/search?term=${q}&entity=album&limit=1&country=it`)).json();
            const a = r.results && r.results[0];
            if (!a) { mostraEsito("Album non trovato su iTunes: compila a mano.", "errore"); return; }

            if (a.artworkUrl100) {
                $("f-cover").value = a.artworkUrl100.replace("100x100bb", "600x600bb");
                aggiornaAnteprima();
            }
            if (!$("f-anno").value && a.releaseDate) $("f-anno").value = a.releaseDate.slice(0, 4);
            if (!$("f-genere").value && a.primaryGenreName) $("f-genere").value = a.primaryGenreName;

            const righe = $("tracce-righe");
            if (!righe.children.length || confirm("Sostituire la tracklist con quella di iTunes?")) {
                const l = await (await fetch(`https://itunes.apple.com/lookup?id=${a.collectionId}&entity=song&country=it`)).json();
                const brani = (l.results || []).filter(x => x.wrapperType === "track")
                    .sort((x, y) => (x.discNumber - y.discNumber) || (x.trackNumber - y.trackNumber));
                // Lato: per ogni disco, prima metà dei brani lato A, seconda metà lato B
                const perDisco = {};
                brani.forEach(b => { perDisco[b.discNumber] = (perDisco[b.discNumber] || 0) + 1; });
                righe.innerHTML = brani.map(b => rigaTraccia({
                    disco: b.discNumber || 1,
                    lato: b.trackNumber <= Math.ceil(perDisco[b.discNumber] / 2) ? "A" : "B",
                    n: b.trackNumber,
                    titolo: b.trackName
                })).join("");
            }
            mostraEsito(`Trovato: ${a.collectionName}. Controlla i campi e premi Salva.`, "ok");
        } catch (e) {
            mostraEsito("iTunes non risponde: riprova o compila a mano.", "errore");
        } finally {
            btn.disabled = false;
        }
    }

    function aggiornaAnteprima(campoId = "f-cover", imgId = "anteprima-cover") {
        const img = $(imgId);
        const campo = $(campoId);
        if (!img || !campo) return;
        const url = campo.value.trim();
        img.hidden = !url;
        if (url) img.src = Dati.url(url);
    }

    // ---------------- TREKKING ----------------
    function disegnaTrekking(t = {}) {
        const viaggio = t.tipo === "viaggio";
        const tappe = comeLista(t.tappe);
        return `
            <div class="griglia">
                ${campo("Tipo", `<select id="f-tipo">
                    <option value="giornaliero" ${!viaggio ? "selected" : ""}>🏔️ Giornaliero</option>
                    <option value="viaggio" ${viaggio ? "selected" : ""}>⛺ Viaggio a tappe</option></select>`)}
                ${campo("Stato", `<select id="f-stato">
                    <option value="c" ${t.stato === "c" || !t.stato ? "selected" : ""}>✅ Completato (foto pronte)</option>
                    <option value="w" ${t.stato === "w" ? "selected" : ""}>🛠️ In lavorazione</option>
                    <option value="p" ${t.stato === "p" ? "selected" : ""}>📅 In programma</option></select>`)}
                ${campo("Titolo *", input("f-titolo", t.titolo, 'required maxlength="150"'), "largo")}
                ${campo("Luogo *", input("f-luogo", t.luogo, 'required maxlength="100"'))}
                ${campo("Icona", input("f-icona", t.icona || "fa-mountain", 'list="lista-icone"') + `<i id="anteprima-icona" class="fa-solid ${esc(t.icona || "fa-mountain")}"></i>`, "con-icona")}
                ${campo("Latitudine (per la cartina)", input("f-lat", t.lat, 'type="number" step="any" min="-90" max="90" placeholder="es. 43.853"'))}
                ${campo("Longitudine (per la cartina)", input("f-lon", t.lon, 'type="number" step="any" min="-180" max="180" placeholder="es. 11.238"'))}
            </div>
            <p class="nota">🗺️ Su Google Maps: clic destro sul punto, il primo numero è la latitudine, il secondo la longitudine.
               Se li lasci vuoti vale la posizione di <code>dati/trekking/coordinate.json</code>; se manca anche lì, l'uscita non compare sulla cartina.</p>

            <div class="solo-giornaliero griglia" ${viaggio ? "hidden" : ""}>
                ${campo("Data", input("f-data", aIso(t.data), 'type="date"'))}
                ${campo("Km / dislivello", input("f-km", t.km_dislivello ?? t["km/dislivello"], 'placeholder="es. 11km/350m"'))}
            </div>
            <div class="solo-viaggio griglia" ${viaggio ? "" : "hidden"}>
                ${campo("Dal", input("f-da", aIso(t.date?.da), 'type="date"'))}
                ${campo("Al", input("f-al", aIso(t.date?.al), 'type="date"'))}
            </div>

            ${campo("Descrizione breve (sulla card)", area("f-breve", t.descrizione_breve, 2))}
            ${campo("Descrizione completa (riga vuota = nuovo paragrafo)", area("f-descrizione", t.descrizione, 6))}

            <div class="griglia">
                ${campo("Guida / organizzatore", input("f-guida-nome", t.guida_nome, 'list="lista-guide-nomi" placeholder="- se nessuna"'))}
                ${campo("Logo guida", input("f-guida-foto", t.guida_foto, 'list="lista-guide-foto"'))}
                ${campo("Sito della guida", input("f-guida-sito", t.guida_sito, 'type="url" placeholder="https://…"'), "largo")}
            </div>

            <fieldset class="tappe solo-viaggio" ${viaggio ? "" : "hidden"}>
                <legend>Tappe del viaggio</legend>
                <div id="tappe-righe">${tappe.map(rigaTappa).join("")}</div>
                <button type="button" class="btn btn-piccolo" id="btn-tappa"><i class="fa-solid fa-plus"></i> Tappa</button>
            </fieldset>
            <p class="nota">📸 Le foto si scelgono sul PC con <code>python py/scegli-foto.py</code>, poi si fa il commit:
               cartella e numero di foto si sistemano da soli.</p>`;
    }

    function rigaTappa(tp = {}) {
        return `<div class="tappa" data-cartella="${esc(tp.cartella_foto || "")}" data-numero="${esc(tp.numero_foto ?? "")}">
            <div class="griglia">
                ${campo("Giorno", `<input class="tp-giorno" type="date" value="${esc(aIso(tp.giorno))}">`)}
                ${campo("Km / dislivello", `<input class="tp-km" value="${esc(tp.km_dislivello ?? tp["km/dislivello"] ?? "")}">`)}
            </div>
            ${campo("Descrizione della tappa", `<textarea class="tp-descrizione" rows="3">${esc(tp.descrizione_tappa || "")}</textarea>`)}
            <button type="button" class="btn btn-piccolo btn-pericolo btn-togli-tappa">Togli tappa</button>
        </div>`;
    }

    /**
     * Cartella delle foto di un'uscita nuova: img/trekking/<titolo>. Chi ce l'ha già la tiene, anche se cambia titolo.
     * Se il nome è già di un'altra uscita si aggiunge un numero.
     */
    function cartellaNuova(titolo) {
        const usate = new Set();
        Object.entries(stato.dati.trekking || {}).forEach(([id, t]) => {
            if (id === stato.idCorrente) return;
            [t, ...comeLista(t.tappe)].forEach(x => {
                const parti = String(x.cartella_foto || "").split("/");
                if (parti.length > 2) usate.add(parti.slice(0, 3).join("/"));
            });
        });
        const base = `img/trekking/${Dati.slug(titolo)}`;
        let cartella = base;
        for (let n = 2; usate.has(cartella); n++) cartella = `${base}-${n}`;
        return cartella;
    }
    /** Le tappe senza cartella prendono la successiva del viaggio: …/g01, …/g02, … */
    function cartelleTappe(tappe, titolo) {
        const prima = tappe.find(tp => tp.cartella_foto);
        const base = prima ? prima.cartella_foto.replace(/\/[^/]*$/, "") : cartellaNuova(titolo);
        // Si parte dopo il numero più alto (anche dei giorni appena tolti): una cartella vecchia può contenere ancora foto
        const numero = (tp) => Number(/\/g(\d+)$/.exec(tp.cartella_foto || "")?.[1]) || 0;
        let n = Math.max(0, ...tappe.map(numero), ...comeLista(stato.originale?.tappe).map(numero));
        tappe.forEach(tp => { if (!tp.cartella_foto) tp.cartella_foto = `${base}/g${String(++n).padStart(2, "0")}`; });
        return tappe;
    }

    function leggiTrekking() {
        const viaggio = $("f-tipo").value === "viaggio";
        const num = (v) => v === "" ? null : Number(v);
        const base = {
            tipo: viaggio ? "viaggio" : "giornaliero",
            stato: $("f-stato").value,
            titolo: $("f-titolo").value.trim(),
            luogo: $("f-luogo").value.trim(),
            icona: $("f-icona").value.trim(),
            lat: num($("f-lat").value),
            lon: num($("f-lon").value),
            descrizione_breve: $("f-breve").value.trim(),
            descrizione: $("f-descrizione").value.trim(),
            guida_nome: $("f-guida-nome").value.trim() || "-",
            guida_foto: $("f-guida-foto").value.trim() || "-",
            guida_sito: $("f-guida-sito").value.trim(),
            "km/dislivello": null   // vecchio nome del campo: non si usa più
        };
        const obbligatori = { Titolo: base.titolo, Luogo: base.luogo };
        if (viaggio) {
            const tappe = [...document.querySelectorAll("#tappe-righe .tappa")].map(r => ({
                giorno: daIso(r.querySelector(".tp-giorno").value),
                km_dislivello: r.querySelector(".tp-km").value.trim(),
                descrizione_tappa: r.querySelector(".tp-descrizione").value.trim(),
                cartella_foto: r.dataset.cartella,
                numero_foto: num(r.dataset.numero)   // vecchio campo: ora conta dati/trekking/foto.json
            }));
            if (base.titolo) cartelleTappe(tappe, base.titolo);
            obbligatori["Dal"] = $("f-da").value;
            obbligatori["Al"] = $("f-al").value;
            return { ...base, date: { da: daIso($("f-da").value), al: daIso($("f-al").value) }, tappe: tappe.length ? tappe : null,
                     data: null, km_dislivello: null, cartella_foto: null, numero_foto: null, _obbligatori: obbligatori };
        }
        obbligatori["Data"] = $("f-data").value;
        return { ...base, data: daIso($("f-data").value), km_dislivello: $("f-km").value.trim(),
                 cartella_foto: stato.originale?.cartella_foto || (base.titolo ? cartellaNuova(base.titolo) : null),
                 date: null, tappe: null, _obbligatori: obbligatori };
    }

    // ---------------- CITAZIONI ----------------
    function disegnaCitazione(c = {}) {
        return `
            ${campo("Frase *", area("f-frase", c.frase, 4))}
            ${campo("Autore *", input("f-autore", c.autore, 'maxlength="100"'))}`;
    }

    function leggiCitazione() {
        const frase = $("f-frase").value.trim(), autore = $("f-autore").value.trim();
        return { frase, autore, _obbligatori: { Frase: frase, Autore: autore } };
    }

    // =====================================================================
    // ELENCO E MODULO
    // =====================================================================
    // Nella scheda Passioni gli elenchi sono due: i capitoli e, sotto, le foto con frase (tipo "scheda")
    const nomeVoce = (v) => v?.tipo === "scheda" ? "foto con frase" : RACCOLTE[stato.raccolta].nome;

    function disegnaElenco() {
        const conf = RACCOLTE[stato.raccolta], passioni = stato.raccolta === "passioni";
        const tutte = Object.entries(stato.dati[stato.raccolta] || {}).map(([id, v]) => ({ ...v, id })).sort(conf.ordina);
        const riempi = (prefisso, elenco, vuoto) => {
            const testo = $(prefisso + "-cerca").value.toLowerCase().trim();
            const voci = elenco.filter(v => !testo || JSON.stringify(v).toLowerCase().includes(testo));
            $(prefisso + "-conteggio").textContent = `${voci.length} ${prefisso === "foto" ? "foto" : voci.length === 1 ? conf.nome : "elementi"}`;
            $(prefisso + "-voci").innerHTML = voci.map(v => `
                <li><button class="voce ${v.id === stato.idCorrente ? "attiva" : ""}" data-id="${esc(v.id)}">
                    <strong>${esc(conf.titolo(v))}</strong><small>${esc(conf.dettaglio(v))}</small>
                </button></li>`).join("") || `<li class="nota">${testo ? "Nessun risultato." : vuoto}</li>`;
        };
        $("elenco-titolo").hidden = $("elenco-foto").hidden = !passioni;
        riempi("elenco", passioni ? tutte.filter(v => v.tipo !== "scheda") : tutte, passioni && !tutte.length && !regoleVecchie.has("passioni")
            ? `Le passioni che vedi nel sito non sono ancora nel database: caricale per poterle modificare.</li>
               <li><button class="btn btn-primario" id="btn-carica-passioni">Carica le passioni del sito</button>`
            : "Nessun elemento. Premi “Nuovo” oppure importa i dati attuali.");
        if (passioni) riempi("foto", tutte.filter(v => v.tipo === "scheda"), "Nessuna foto. Premi “Nuova”.");
    }

    function apriModulo(id, tipo = "") {   // tipo: solo per le passioni nuove, "scheda" = foto con frase
        const conf = RACCOLTE[stato.raccolta];
        const elemento = id ? stato.dati[stato.raccolta][id] : null;
        stato.idCorrente = id || null;
        stato.tipoNuovo = tipo;
        stato.originale = elemento ? JSON.parse(JSON.stringify(elemento)) : null;

        $("modulo-titolo").textContent = elemento ? `Modifica ${nomeVoce(elemento)}` : `${conf.nuovo || "Nuovo"} ${nomeVoce({ tipo })}`;
        $("modulo").innerHTML = conf.disegna(elemento || (tipo ? { tipo } : {}));
        $("btn-elimina").hidden = !elemento;
        nascondiEsito();
        disegnaElenco();
        collegaModulo();

        if (window.matchMedia("(max-width: 768px)").matches) {
            document.querySelector(".modulo").scrollIntoView({ behavior: "smooth", block: "start" });
        }
    }

    function collegaModulo() {
        // Vinili
        const btnItunes = $("btn-itunes");
        if (btnItunes) btnItunes.onclick = compilaDaItunes;
        const cover = $("f-cover");
        if (cover) cover.oninput = () => aggiornaAnteprima("f-cover", "anteprima-cover");
        const retro = $("f-retro");
        if (retro) retro.oninput = () => aggiornaAnteprima("f-retro", "anteprima-retro");
        const btnTraccia = $("btn-traccia");
        if (btnTraccia) btnTraccia.onclick = () => {
            const righe = $("tracce-righe");
            const ultima = righe.lastElementChild;
            const prossimo = ultima ? (Number(ultima.querySelector(".t-n").value) || 0) + 1 : 1;
            righe.insertAdjacentHTML("beforeend", rigaTraccia({
                disco: ultima ? ultima.querySelector(".t-disco").value : 1,
                lato: ultima ? ultima.querySelector(".t-lato").value : "A",
                n: prossimo
            }));
            righe.lastElementChild.querySelector(".t-titolo").focus();
        };

        // Trekking
        const tipo = $("f-tipo");
        if (tipo) tipo.onchange = () => {
            const viaggio = tipo.value === "viaggio";
            document.querySelectorAll(".solo-viaggio").forEach(el => el.hidden = !viaggio);
            document.querySelectorAll(".solo-giornaliero").forEach(el => el.hidden = viaggio);
        };
        if (stato.raccolta === "passioni") AdminPassioni.collega(stato.db, stato.idCorrente, (testo) => testo ? mostraEsito(testo, "errore") : nascondiEsito());
        const icona = $("f-icona");
        if (icona) icona.oninput = () => { $("anteprima-icona").className = `fa-solid ${icona.value.trim()}`; };
        const btnTappa = $("btn-tappa");
        if (btnTappa) btnTappa.onclick = () => {
            const righe = $("tappe-righe"), ultimo = righe.lastElementChild?.querySelector(".tp-giorno").value;
            righe.insertAdjacentHTML("beforeend", rigaTappa({ giorno: ultimo ? daIso(giornoDopo(ultimo)) : daIso($("f-da").value) }));
        };
    }

    // Pulsanti ✕ dentro il modulo (brani e tappe aggiunti al volo)
    document.addEventListener("click", (e) => {
        const x = e.target.closest(".btn-x");
        if (x) x.closest(".traccia").remove();
        const t = e.target.closest(".btn-togli-tappa");
        if (t && confirm("Togliere questa tappa?")) t.closest(".tappa").remove();
    });

    async function salva() {
        const conf = RACCOLTE[stato.raccolta];
        const letto = conf.leggi();
        const mancanti = Object.entries(letto._obbligatori || {}).filter(([, v]) => !v).map(([k]) => k);
        delete letto._obbligatori;
        if (mancanti.length) { mostraEsito(`Manca: ${mancanti.join(", ")}.`, "errore"); return; }

        // Si parte dall'originale per non perdere campi che il modulo non mostra (es. link audio)
        const base = { ...(stato.originale || {}) };
        delete base.id;
        const nuovo = pulisci({ ...base, ...letto, aggiornato: Date.now() });

        const btn = $("btn-salva");
        btn.disabled = true;
        try {
            const ref = stato.db.ref(stato.raccolta);
            if (stato.raccolta === "passioni") {   // passione, foto e posizione delle altre: o tutto o niente
                const id = stato.idCorrente || ref.push().key;
                await stato.db.ref().update({ [`passioni/${id}`]: nuovo, ...AdminPassioni.insieme(id, stato.dati.passioni, nuovo.ordine) });
                stato.idCorrente = id;
                AdminPassioni.salvate();
            } else if (stato.idCorrente) {
                await ref.child(stato.idCorrente).set(nuovo);
            } else {
                const nuovoRef = ref.push();
                await nuovoRef.set(nuovo);
                stato.idCorrente = nuovoRef.key;
            }
            stato.originale = nuovo;
            // Le tappe nuove tengono la cartella appena ricevuta, anche se poi si aggiungono o tolgono giorni
            document.querySelectorAll("#tappe-righe .tappa").forEach((r, i) => { r.dataset.cartella = nuovo.tappe?.[i]?.cartella_foto || ""; });
            $("modulo-titolo").textContent = `Modifica ${nomeVoce(nuovo)}`;
            $("btn-elimina").hidden = false;
            mostraEsito("Salvato ✓ — è già visibile sul sito.", "ok");
            disegnaElenco();
        } catch (e) {
            mostraEsito(messaggioErrore(e), "errore");
        } finally {
            btn.disabled = false;
        }
    }

    async function elimina() {
        if (!stato.idCorrente) return;
        const conf = RACCOLTE[stato.raccolta];
        if (!confirm(`Eliminare definitivamente dal sito?\n\n${conf.titolo(stato.originale || {})}`)) return;
        try {
            const via = { [`${stato.raccolta}/${stato.idCorrente}`]: null };
            if (stato.raccolta === "passioni") via[`passioni_foto/${stato.idCorrente}`] = null;
            const tipo = stato.raccolta === "passioni" ? stato.originale?.tipo : "";
            await stato.db.ref().update(via);
            apriModulo(null, tipo);
            mostraEsito("Eliminato.", "ok");
        } catch (e) {
            mostraEsito(messaggioErrore(e), "errore");
        }
    }

    // =====================================================================
    // IMPORTA E BACKUP
    // =====================================================================
    async function importa(raccolta) {
        const esito = $("esito-importa");
        try {
            const copia = await Dati.backup();
            const oggetto = copia[raccolta];
            const quanti = Object.keys(oggetto || {}).length;
            if (!quanti) throw new Error(`Nel backup non ci sono ${raccolta}.`);
            const delGiorno = copia.creato ? ` del ${new Date(copia.creato).toLocaleDateString("it-IT")}` : "";
            const esistenti = await stato.db.ref(raccolta).get();
            if (esistenti.exists()) {
                const n = Object.keys(esistenti.val()).length;
                if (!confirm(`Nel database ci sono già ${n} ${raccolta}.\nSostituirli con i ${quanti} del backup${delGiorno}? (quelli aggiunti o cambiati dopo andrebbero persi)`)) return;
            }
            await stato.db.ref(raccolta).set(oggetto);
            if (raccolta === "passioni") await AdminPassioni.ripristinaFoto(stato.db, oggetto);
            esito.className = "esito ok";
            esito.textContent = `Ripristinati ${quanti} ${raccolta} dal backup${delGiorno} ✓`;
        } catch (e) {
            esito.className = "esito errore";
            esito.textContent = messaggioErrore(e);
        }
        esito.hidden = false;
    }

    const regoleVecchie = new Set();   // raccolte che le regole pubblicate su Firebase non conoscono ancora
    async function backup() {
        const copia = { creato: new Date().toISOString() };
        for (const r of Object.keys(RACCOLTE)) {
            if (regoleVecchie.has(r)) continue;
            const snap = await stato.db.ref(r).get();
            copia[r] = snap.val() || {};
        }
        const blob = new Blob([JSON.stringify(copia, null, 1)], { type: "application/json" });
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = "backup.json" /* stesso nome e formato di dati/backup.json: basta metterlo al suo posto */;
        a.click();
        URL.revokeObjectURL(a.href);
    }

    // =====================================================================
    // AVVISI ED ESITI
    // =====================================================================
    function mostraEsito(testo, tipo = "") {
        const el = $("esito");
        el.className = `esito ${tipo}`;
        el.textContent = testo;
        el.hidden = false;
    }
    function nascondiEsito() { $("esito").hidden = true; }

    function avviso(html) {
        $("avviso").innerHTML = html;
        $("avviso").hidden = !html;
    }

    function messaggioErrore(e) {
        const codice = (e && (e.code || e.message)) || "";
        if (/PERMISSION_DENIED|permission/i.test(codice)) return "Permesso negato: il tuo account non è abilitato a scrivere (vedi admins/ nelle istruzioni).";
        if (/network|offline/i.test(codice)) return "Connessione assente: riprova.";
        return "Errore: " + codice;
    }

    const ERRORI_LOGIN = {
        "auth/invalid-credential": "Email o password non corrette.",
        "auth/wrong-password": "Email o password non corrette.",
        "auth/user-not-found": "Email o password non corrette.",
        "auth/invalid-email": "Email non valida.",
        "auth/too-many-requests": "Troppi tentativi: aspetta qualche minuto.",
        "auth/network-request-failed": "Connessione assente."
    };

    // =====================================================================
    // AVVIO
    // =====================================================================
    async function avvia() {
        if (!window.FIREBASE_CONFIG) {
            avviso(`<strong>Firebase non è ancora collegato.</strong><br>
                Incolla la configurazione del progetto in <code>js/firebase-config.js</code>
                (istruzioni nel README, sezione “FIREBASE”). Finché non lo fai, il sito usa il backup.`);
            return;
        }

        let fb;
        try {
            fb = await Dati.firebase(["auth", "database"]);
        } catch (e) {
            avviso("Impossibile caricare Firebase: controlla la connessione e ricarica la pagina.");
            return;
        }
        stato.db = fb.database();
        const auth = fb.auth();

        $("form-login").addEventListener("submit", async (e) => {
            e.preventDefault();
            const err = $("login-errore");
            err.hidden = true;
            try {
                await auth.signInWithEmailAndPassword($("login-email").value.trim(), $("login-password").value);
            } catch (ex) {
                err.textContent = ERRORI_LOGIN[ex.code] || ("Accesso non riuscito: " + (ex.code || ex.message));
                err.hidden = false;
            }
        });
        $("btn-esci").onclick = () => auth.signOut();

        let ascoltatori = [];
        auth.onAuthStateChanged(async (utente) => {
            ascoltatori.forEach(off => off());
            ascoltatori = [];
            avviso("");
            $("sez-login").hidden = !!utente;
            $("sez-gestione").hidden = true;
            $("admin-utente").hidden = !utente;
            if (!utente) return;

            $("admin-email").textContent = utente.email;
            let abilitato = false;
            try {
                abilitato = (await stato.db.ref(`admins/${utente.uid}`).get()).val() === true;
            } catch (e) { abilitato = false; }

            if (!abilitato) {
                avviso(`<strong>Account non ancora abilitato a modificare il sito.</strong><br>
                    Nella console di Firebase → Realtime Database → Dati, aggiungi il nodo
                    <code>admins</code> con dentro <code>${esc(utente.uid)}</code> = <code>true</code>, poi ricarica.`);
                return;
            }

            $("sez-gestione").hidden = false;
            if (window.AdminVisite) AdminVisite.avvia(stato.db);
            let daAprire = new URLSearchParams(location.search);   // link da py/scegli-foto.py: si usa una volta sola
            for (const r of Object.keys(RACCOLTE)) {
                const ref = stato.db.ref(r);
                const cb = ref.on("value", snap => {
                    regoleVecchie.delete(r);
                    stato.dati[r] = snap.val() || {};
                    if (r === "vinili") aggiornaSuggerimenti();
                    if (r === "trekking") aggiornaSuggerimenti();
                    if (r === stato.raccolta) disegnaElenco();
                    if (r === "trekking" && daAprire) { const q = daAprire; daAprire = null; apriDaIndirizzo(q); }
                }, () => { regoleVecchie.add(r); });
                ascoltatori.push(() => ref.off("value", cb));
            }
            apriModulo(null);
        });

        // Schede
        document.querySelectorAll(".scheda").forEach(btn => btn.addEventListener("click", () => {
            document.querySelectorAll(".scheda").forEach(b => b.classList.toggle("attiva", b === btn));
            const scheda = btn.dataset.scheda;
            const importaAperto = scheda === "importa", visiteAperto = scheda === "visite", canzoniAperto = scheda === "canzoni";
            $("area-importa").hidden = !importaAperto;
            $("area-visite").hidden = !visiteAperto;
            $("area-canzoni").hidden = !canzoniAperto;
            $("area-raccolta").hidden = importaAperto || visiteAperto || canzoniAperto;
            if (canzoniAperto) { AdminCanzoni.disegna(stato.dati.vinili, stato.db); return; }
            if (visiteAperto) { if (window.AdminVisite) AdminVisite.carica(); return; }
            if (!importaAperto) {
                stato.raccolta = scheda;
                avviso(regoleVecchie.has(scheda) ? `<strong>Mancano le regole nuove su Firebase.</strong><br>
                    Console di Firebase → Realtime Database → Regole: incolla il contenuto di
                    <code>firebase/database.rules.json</code>, premi Pubblica e ricarica questa pagina.` : "");
                $("elenco-cerca").value = $("foto-cerca").value = "";
                apriModulo(null);
            }
        }));

        $("elenco-cerca").addEventListener("input", disegnaElenco);
        $("foto-cerca").addEventListener("input", disegnaElenco);
        document.querySelector(".elenchi").addEventListener("click", (e) => {
            if (e.target.closest("#btn-carica-passioni")) {
                importa("passioni").then(() => { if ($("esito-importa").classList.contains("errore")) mostraEsito($("esito-importa").textContent, "errore"); });
                return;
            }
            const voce = e.target.closest(".voce");
            if (voce) apriModulo(voce.dataset.id);
        });
        $("btn-nuovo").onclick = () => apriModulo(null);
        $("btn-nuova-foto").onclick = () => apriModulo(null, "scheda");
        $("btn-annulla").onclick = () => apriModulo(stato.idCorrente, stato.tipoNuovo);
        $("btn-salva").onclick = salva;
        $("btn-elimina").onclick = elimina;
        $("modulo").addEventListener("submit", (e) => { e.preventDefault(); salva(); });
        document.querySelectorAll("[data-importa]").forEach(b => b.onclick = () => importa(b.dataset.importa));
        $("btn-backup").onclick = () => backup().catch(e => alert(messaggioErrore(e)));
    }

    /**
     * admin.html?trekking=<id>                           apre quell'uscita
     * admin.html?nuovo=1&titolo=…&da=aaaa-mm-gg&al=…     prepara un'uscita nuova (con le tappe, se dura più giorni)
     */
    function apriDaIndirizzo(q) {
        const id = q.get("trekking"), nuovo = q.has("nuovo");
        if (!nuovo && !(id && stato.dati.trekking[id])) return;
        document.querySelector('.scheda[data-scheda="trekking"]').click();
        history.replaceState(null, "", location.pathname);   // ricaricando la pagina non si riparte da capo
        if (!nuovo) return apriModulo(id);
        const da = daIso(q.get("da")), al = daIso(q.get("al"));
        const bozza = { titolo: q.get("titolo") || "", stato: "c", data: da };
        if (da && al && q.get("al") > q.get("da")) {
            Object.assign(bozza, { tipo: "viaggio", date: { da, al }, tappe: [] });
            for (let g = q.get("da"); g <= q.get("al") && bozza.tappe.length < 40; g = giornoDopo(g)) bozza.tappe.push({ giorno: daIso(g) });
        }
        $("modulo").innerHTML = RACCOLTE.trekking.disegna(bozza);
        collegaModulo();
        mostraEsito("Controlla titolo e date, aggiungi luogo e descrizione, poi premi Salva.");
    }

    // Suggerimenti: generi e guide già usati
    function aggiornaSuggerimenti() {
        const generi = new Set(Object.values(stato.dati.vinili).map(v => v.genere).filter(Boolean));
        $("lista-generi").innerHTML = [...generi].sort().map(g => `<option value="${esc(g)}">`).join("");
        const guide = new Set(Object.values(stato.dati.trekking).map(t => t.guida_nome).filter(g => g && g !== "-"));
        $("lista-guide-nomi").innerHTML = [...guide].sort().map(g => `<option value="${esc(g)}">`).join("");
    }

    document.addEventListener("DOMContentLoaded", avvia);
})();
