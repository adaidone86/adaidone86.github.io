/**
 * Pagina Trekking: la cartina con le card delle uscite (js/cartina.js) e i numeri del cammino.
 * Cliccando una card si apre la sua pagina: escursione.html?id=<identificativo>
 * (racconto, polaroid e traccia del percorso: vedi js/escursione.js).
 */
document.addEventListener("DOMContentLoaded", () => {
    // Evita che virgolette o simboli nei dati rompano l'HTML
    const esc = (t) => String(t ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    const kmDislivello = (o) => o["km/dislivello"] ?? o.km_dislivello ?? "";
    const dataInizio = (t) => (t.tipo === "viaggio" ? t.date?.da : t.data) || "01/01/1970";
    const comeData = (s) => new Date(s.split('/').reverse().join('-'));
    // Link esterni: solo http/https (i dati possono arrivare dal database)
    const linkSicuro = (u) => /^https?:\/\//i.test(String(u || "")) ? u : "#";

    // --- CARICAMENTO DATI ---
    // Dal database (se Firebase è configurato) oppure da dati/backup.json
    Dati.carica('trekking')
        .then(({ elenco }) => {
            const uscite = elenco.filter(t => t && t.titolo)
                .sort((a, b) => comeData(dataInizio(b)) - comeData(dataInizio(a)));
            Cartina.disegna(uscite, creaCard);
            const fatte = uscite.filter(t => t.stato !== "p");   // quelle in programma non contano
            mostraNumeri(fatte);
            fotoTipi(fatte);
        })
        .catch(err => {
            console.error("Errore caricamento trekking:", err);
            fotoTipi([]);
            const pannello = document.querySelector(".cartina-pannello");
            if (pannello) pannello.innerHTML = "<p>Non riesco a caricare i trekking. Riprova tra poco.</p>";
        });

    // --- NUMERI ---
    // "15,5km/250m" -> { km: 15.5, metri: 250 }; quello che non è scritto resta 0 ("10km/-m", "-")
    function misura(o) {
        const testo = String(kmDislivello(o));
        const km = /([\d.,]+)\s*km/i.exec(testo), metri = /\/\s*([\d.]+)\s*m/i.exec(testo);
        return { km: km ? parseFloat(km[1].replace(",", ".")) || 0 : 0, metri: metri ? Number(metri[1].replace(/\./g, "")) || 0 : 0 };
    }

    function mostraNumeri(fatte) {
        if (!fatte.length) return;
        const dati = fatte.map(trek => {
            const tappe = trek.tipo === "viaggio" ? Object.values(trek.tappe || {}).filter(Boolean) : [trek];
            const m = tappe.map(misura);
            return { trek, giorni: tappe.length || 1, km: m.reduce((s, x) => s + x.km, 0), metri: m.reduce((s, x) => s + x.metri, 0),
                     kmGiorno: Math.max(0, ...m.map(x => x.km)), metriGiorno: Math.max(0, ...m.map(x => x.metri)) };
        });
        const somma = (campo) => Math.round(dati.reduce((s, d) => s + d[campo], 0));
        const it = (n) => n.toLocaleString("it-IT", { useGrouping: "always", maximumFractionDigits: 1 });
        const km = somma("km"), metri = somma("metri");

        document.getElementById("passi").innerHTML = [
            ["🏔️", fatte.length, "", fatte.length === 1 ? "uscita fatta" : "uscite fatte"],
            ["🥾", km, " km", "percorsi a piedi"],
            ["📈", metri, " m", "di salita"],
            ["☀️", somma("giorni"), "", "giorni in cammino"]
        ].map(([icona, n, unita, testo]) => `<div class="passo"><span aria-hidden="true">${icona}</span><strong>${it(n)}${unita}</strong><small>${testo}</small></div>`).join("");

        mostraTipi(dati);

        const EVEREST = 8849, senza = dati.filter(d => !d.km && !d.metri).map(d => d.trek.luogo || d.trek.titolo);
        const volte = Math.round(metri / EVEREST * 10) / 10;
        document.getElementById("passi-nota").textContent = [
            volte >= 1 ? `In salita è come arrivare dal mare alla cima dell'Everest ${it(volte)} volte.` : "",
            senza.length ? `Nel conto mancano km e salita di ${senza.length > 3 ? `${senza.length} uscite` : new Intl.ListFormat("it").format(senza)}: non li ho ancora segnati.` : ""
        ].filter(Boolean).join(" ");

        const primato = (campo, etichetta, unita) => {
            const d = dati.reduce((a, b) => (b[campo] > a[campo] ? b : a));
            return d[campo] ? `<a class="primato" href="escursione.html?id=${encodeURIComponent(Dati.idTrek(d.trek))}">
                <small>${etichetta}</small><strong>${esc(d.trek.titolo)}</strong><span>${it(d[campo])} ${unita}</span></a>` : "";
        };
        document.getElementById("primati").innerHTML =
            primato("kmGiorno", "Il giorno più lungo", "km") + primato("metriGiorno", "Il giorno più ripido", "m di salita");
        document.getElementById("numeri").hidden = false;
        giraNumeri(document.querySelectorAll("#passi strong"));
    }

    /** Retro delle due schede: quante uscite e, sotto, l'ultima in giornata e i luoghi dei viaggi */
    function mostraTipi(dati) {
        const viaggi = dati.filter(d => d.trek.tipo === "viaggio"), giornate = dati.filter(d => d.trek.tipo !== "viaggio");
        const scrivi = (id, numero, sotto) => {
            const retro = document.querySelector(`#${id} .gira-retro`);
            retro.querySelector(".gira-numero").textContent = numero;
            retro.querySelector("small").textContent = sotto;
        };
        const giorno = (t) => String(t.data || "").split("/").reverse().join("");
        if (giornate.length) {
            const ultima = giornate.map(d => d.trek).reduce((a, b) => (giorno(b) > giorno(a) ? b : a));
            scrivi("tipo-giornalieri", `${giornate.length} ${giornate.length === 1 ? "uscita" : "uscite"}`, `L'ultima: ${ultima.titolo}`);
        }
        if (viaggi.length) {
            const giorni = viaggi.reduce((s, d) => s + d.giorni, 0);
            const luoghi = [...new Set(viaggi.map(d => String(d.trek.luogo || d.trek.titolo).split(",")[0]))];
            scrivi("tipo-tappe", `${viaggi.length} ${viaggi.length === 1 ? "viaggio" : "viaggi"}, ${giorni} giorni`, new Intl.ListFormat("it").format(luoghi));
        }
    }
    /**
     * Davanti alle due schede: a ogni apertura della pagina una foto a caso tra quelle pubblicate, una dalle uscite in
     * giornata e una dai viaggi. Prima si sceglie l'uscita, poi la foto: così ogni uscita ha la stessa probabilità.
     * Se qualcosa manca si usa la foto fissa scritta in data-riserva.
     */
    async function fotoTipi(fatte) {
        let quante = {};
        try {
            const r = await fetch("dati/trekking/foto.json", { cache: "no-cache" });
            if (r.ok) quante = await r.json();
        } catch (e) { /* resta la foto di riserva */ }
        const uno = (elenco) => elenco[Math.floor(Math.random() * elenco.length)];
        const cartelleDi = (t) => (t.tipo === "viaggio" ? Object.values(t.tappe || {}) : [t])
            .map(x => String((x && x.cartella_foto) || "").replace(/\/+$/, "")).filter(c => quante[c] > 0);
        const scegli = (viaggi) => {
            const cartelle = uno(fatte.filter(t => (t.tipo === "viaggio") === viaggi).map(cartelleDi).filter(c => c.length));
            if (!cartelle) return "";
            const foto = cartelle.flatMap(c => Array.from({ length: Math.min(quante[c], viaggi ? 6 : 12) }, (_, i) => `${c}/${i + 1}.webp`));
            return Dati.url(uno(foto));
        };
        [["tipo-giornalieri", false], ["tipo-tappe", true]].forEach(([id, viaggi]) => {
            const img = document.querySelector(`#${id} .gira-foto`);
            if (!img) return;
            img.onload = () => img.classList.add("pronta");
            img.onerror = () => { img.onerror = null; img.src = img.dataset.riserva; };
            img.src = scegli(viaggi) || img.dataset.riserva;
        });
    }
    // Col mouse si girano da sole (CSS); con il tocco o la tastiera serve un clic
    document.querySelectorAll(".gira").forEach(c => c.addEventListener("click", e => { if (e.pointerType !== "mouse") c.classList.toggle("girata"); }));

    /**
     * I numeri girano a caso e si fermano su quelli veri, una cifra alla volta da sinistra.
     * Parte quando il riquadro si vede, una volta sola. Chi ha chiesto meno animazioni vede subito il numero giusto.
     */
    function giraNumeri(riquadri) {
        if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
        const PRIMA_CIFRA = 900, TRA_CIFRE = 260, TRA_RIQUADRI = 180, SCATTO = 65;   // millisecondi
        const aCaso = (testo, ferme) => {
            let cifra = 0;
            return testo.replace(/\d/g, (vera) => (cifra++ < ferme ? vera : Math.floor(Math.random() * 10)));
        };
        const osserva = new IntersectionObserver(voci => voci.forEach(v => {
            if (!v.isIntersecting) return;
            osserva.unobserve(v.target);
            const el = v.target, vero = el.dataset.vero, cifre = vero.replace(/\D/g, "").length;
            const via = performance.now() + el.dataset.posto * TRA_RIQUADRI;
            const giro = setInterval(() => {
                const passati = performance.now() - via - PRIMA_CIFRA;
                const ferme = passati < 0 ? 0 : 1 + Math.floor(passati / TRA_CIFRE);
                if (ferme < cifre) { el.textContent = aCaso(vero, ferme); return; }
                clearInterval(giro);
                el.textContent = vero;
                el.removeAttribute("aria-hidden");
            }, SCATTO);
        }), { threshold: 0.6 });
        riquadri.forEach((el, i) => {
            el.dataset.vero = el.textContent;
            el.dataset.posto = i;
            el.setAttribute("aria-hidden", "true");   // chi usa un lettore di schermo sente solo il numero finale
            el.textContent = aCaso(el.dataset.vero, 0);
            osserva.observe(el);
        });
    }

    // --- CARD ---
    const scritto = (t) => Boolean(t) && String(t).trim() !== "-";   // "-" nei dati vuol dire "da scrivere"
    const NOMI_STATO = { c: 'Completato', w: 'In lavorazione', p: 'In programma' };

    /** La card di un'uscita: la mostra la cartina (js/cartina.js). */
    function creaCard(trek) {
        const inProgramma = trek.stato === "p";
        // Le uscite in programma non hanno ancora una pagina: la card non è un link
        const item = document.createElement(inProgramma ? 'div' : 'a');
        item.className = 'trek-item';
        if (inProgramma) {
            item.title = "Questo trekking è in programma. Foto non ancora disponibili!";
            item.style.cursor = "not-allowed";
        } else {
            item.href = `escursione.html?id=${encodeURIComponent(Dati.idTrek(trek))}`;
        }

        const bollinoHTML = trek.stato ? `
            <div class="status-badge badge-${esc(trek.stato)}" title="${NOMI_STATO[trek.stato] || ''}">
                <img src="img/trekking/${esc(trek.stato)}.png" alt="${NOMI_STATO[trek.stato] || ''}" class="status-icon-img" onerror="this.style.display='none'">
            </div>` : "";

        const conGuida = trek.guida_foto && trek.guida_foto !== "-";
        // Dentro una card-link non si può mettere un altro link: il sito della guida si apre col suo pulsante
        const guidaHTML = conGuida ? `
            <div class="guida-box">
                <p class="guida-label">Organizzato da:</p>
                <span class="guida-link" data-sito="${esc(linkSicuro(trek.guida_sito))}" role="link" tabindex="0">
                    <img src="${esc(Dati.url(trek.guida_foto))}" alt="${esc(trek.guida_nome)}" class="guida-img" loading="lazy">
                    <span>${trek.guida_nome && trek.guida_nome !== "-" ? esc(trek.guida_nome) : "Sito Ufficiale"}</span>
                </span>
            </div>` : "";

        const viaggio = trek.tipo === "viaggio";
        const dataMostrata = viaggio ? `Dal ${esc(trek.date?.da)} al ${esc(trek.date?.al)}` : esc(trek.data);
        const infoMostrata = viaggio ? "Multi-tappa" : esc(kmDislivello(trek));

        item.innerHTML = `
            ${bollinoHTML}
            <i class="fa-solid ${esc(trek.icona)} item-icon"></i>
            <h3>${esc(trek.titolo)}</h3>
            ${scritto(trek.luogo) ? `<span class="tag">${esc(trek.luogo)}</span>` : ""}
            <div class="trek-details">
                <p><strong>Data:</strong> ${dataMostrata}</p>
                <p><strong>Info:</strong> ${infoMostrata}</p>
            </div>
            ${scritto(trek.descrizione_breve) ? `<p class="desc">${esc(trek.descrizione_breve)}</p>` : ""}
            ${guidaHTML}
        `;

        const guida = item.querySelector('.guida-link');
        if (guida) {
            const apri = (e) => {
                e.preventDefault(); e.stopPropagation();
                if (guida.dataset.sito !== "#") window.open(guida.dataset.sito, "_blank", "noopener");
            };
            guida.addEventListener('click', apri);
            guida.addEventListener('keydown', e => { if (e.key === "Enter") apri(e); });
        }
        return item;
    }
});
