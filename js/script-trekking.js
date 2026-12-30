/**
 * Pagina Trekking: le card delle uscite e la ricerca.
 * Cliccando una card si apre la sua pagina: escursione.html?id=<identificativo>
 * (racconto, polaroid e traccia del percorso: vedi js/escursione.js).
 */
document.addEventListener("DOMContentLoaded", () => {
    const grid = document.getElementById('trek-grid');
    let tuttiITrek = [];

    // Evita che virgolette o simboli nei dati rompano l'HTML
    const esc = (t) => String(t ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    const kmDislivello = (o) => o["km/dislivello"] ?? o.km_dislivello ?? "";
    const dataInizio = (t) => (t.tipo === "viaggio" ? t.date?.da : t.data) || "01/01/1970";
    const comeData = (s) => new Date(s.split('/').reverse().join('-'));
    // Link esterni: solo http/https (i dati possono arrivare dal database)
    const linkSicuro = (u) => /^https?:\/\//i.test(String(u || "")) ? u : "#";

    // --- 1. CARICAMENTO DATI ---
    // Dal database (se Firebase è configurato) oppure da dati/backup.json
    Dati.carica('trekking')
        .then(({ elenco }) => {
            tuttiITrek = elenco.filter(t => t && t.titolo)
                .sort((a, b) => comeData(dataInizio(b)) - comeData(dataInizio(a)));
            renderTrek(tuttiITrek);
            Cartina.disegna(tuttiITrek);

            if (typeof initGlobalSearch === "function") {
                initGlobalSearch('trek-search', tuttiITrek, renderTrek, ['titolo', 'luogo', 'descrizione_breve']);
            }
        })
        .catch(err => {
            console.error("Errore caricamento trekking:", err);
            if (grid) grid.innerHTML = "<p style='color:#c0392b;'>Non riesco a caricare i trekking. Riprova tra poco.</p>";
        });

    // --- 2. CARD ---
    const NOMI_STATO = { c: 'Completato', w: 'In lavorazione', p: 'In programma' };

    function renderTrek(lista) {
        if (!grid) return;
        if (lista.length === 0) {
            grid.innerHTML = "<p>Nessun trekking trovato.</p>";
            return;
        }

        const frammento = document.createDocumentFragment();
        lista.forEach(trek => {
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
                <span class="tag">${esc(trek.luogo)}</span>
                <div class="trek-details">
                    <p><strong>Data:</strong> ${dataMostrata}</p>
                    <p><strong>Info:</strong> ${infoMostrata}</p>
                </div>
                <p class="desc">${esc(trek.descrizione_breve)}</p>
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
            frammento.appendChild(item);
        });

        grid.replaceChildren(frammento);
    }
});
