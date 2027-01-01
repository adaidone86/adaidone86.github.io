/**
 * LAYOUT.JS - Parti comuni a tutte le pagine della versione 2, scritte UNA SOLA VOLTA:
 *   - barra in alto (logo, menu, Contattami, menu del telefono)
 *   - testata della pagina (etichetta, titolo, frase e moneta che gira) — non nella Home
 *   - popup della citazione (pulsante 💡 nella barra) — non nella Home, che ha la sua sezione
 *   - finestrella dei contatti (pulsante Contattami), in tutte le pagine
 *   - footer
 *   - Modal: apertura e chiusura morbide dei popup
 *
 * Ogni pagina indica solo ciò che cambia, con degli attributi sul <body>:
 *   data-pagina      = nome della pagina (index, lavoro, trekking, vinili, setteh, bacheca, tanto-altro)
 *   data-titolo      = titolo grande della testata (es. "Trekking")
 *   data-sottotitolo = frase sotto il titolo
 *   data-titolo-img, data-sottotitolo-img = immagini al posto delle scritte, che restano come testo alternativo (Setteh)
 *   data-etichetta   = etichetta sopra il titolo (es. "🍌 Il lato libero")
 *   data-retro       = immagine sul retro della moneta
 *   data-retro-alt   = descrizione dell'immagine del retro
 *   data-testata     = "no" per non disegnare la testata (la pagina ne ha una sua)
 *
 * e richiama questo file SUBITO dopo <body>:
 *   <script src="js/layout.js"></script>
 * Deve stare lì (non in fondo): barra e testata vengono scritte prima del resto
 * della pagina, così compaiono subito e gli altri script le trovano già pronte.
 *
 * Per aggiungere una pagina ai menu "Tempo libero" e "Invenzioni" basta una riga in TEMPO_LIBERO o INVENZIONI.
 */
(function () {
    const TEMPO_LIBERO = [
        { pagina: "trekking", href: "trekking.html", testo: "🥾 Trekking" },
        { pagina: "vinili",   href: "vinili.html",   testo: "💿 Vinili" },
        { pagina: "tanto-altro", href: "tanto-altro.html", testo: "🔥 Altre passioni" }
    ];
    const INVENZIONI = [
        { pagina: "bacheca",  href: "bacheca.html",  testo: "📅 Bacheca" },
        { pagina: "setteh",   href: "setteh.html",   testo: `<img class="voce-logo" src="img/setteh/logo-menu.webp" alt="" width="20" height="20"> Gioco del Setteh<sup class="tm">™</sup>` }
    ];

    const FOTO_PROFILO = "img/personali/foto-libero.webp";
    const EMAIL = "daidone.antonino.86@gmail.com";
    const LINKEDIN = "https://www.linkedin.com/in/antonino-daidone-222051b0/";
    const FACEBOOK = "https://www.facebook.com/profile.php?viewas=100000686899395&id=61556644940973&locale=it_IT";
    const INSTAGRAM = "https://www.instagram.com/daidone_antonino/";

    // Evita che virgolette o simboli nei testi rompano l'HTML
    const esc = (testo) => String(testo ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");

    document.documentElement.classList.add("js"); // per le animazioni che partono solo con JavaScript attivo

    const body = document.body;
    const pagina = body.dataset.pagina || "";
    const home = pagina === "index";

    // --- Pagine in pausa ---
    // inPausa: true (in TEMPO_LIBERO o INVENZIONI) spegne la pagina: voce del menu e scheda della Home grigie e non cliccabili,
    // e chi apre l'indirizzo diretto finisce nella Home. Per riaccenderla basta togliere inPausa.
    // Per lavorarci mentre è spenta: aprirla sul PC (localhost) con ?anteprima in fondo all'indirizzo.
    const inPausa = [...TEMPO_LIBERO, ...INVENZIONI].filter(v => v.inPausa);
    const anteprima = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && new URLSearchParams(location.search).has("anteprima");
    if (!anteprima && inPausa.some(v => v.pagina === pagina)) {
        window.PAGINA_IN_PAUSA = true; // js/visite.js non la conta
        document.documentElement.style.visibility = "hidden";
        const q = new URLSearchParams(location.search);
        if (!q.has("rif")) { // la provenienza passa alla Home con ?rif=
            let da = "";
            try { da = new URL(document.referrer).hostname; } catch (e) { /* arrivo diretto */ }
            if (da !== location.hostname) q.set("rif", da);
        }
        location.replace("./" + (q.toString() ? "?" + q : "") + (INVENZIONI.some(v => v.pagina === pagina) ? "#invenzioni" : "#tempo-libero"));
        return;
    }
    if (home) document.addEventListener("DOMContentLoaded", () => inPausa.forEach(v => {
        const scheda = document.querySelector(`.hobby[href="${v.href}"]`);
        if (!scheda) return;
        scheda.removeAttribute("href");
        scheda.setAttribute("aria-disabled", "true");
        scheda.classList.add("in-pausa");
        const dato = scheda.querySelector(".dato");
        if (dato) dato.textContent = "presto disponibile";
    }));
    const titolo = body.dataset.titolo || "";
    const sottotitolo = body.dataset.sottotitolo || "";
    const etichetta = body.dataset.etichetta || "";
    const retro = body.dataset.retro || "";
    const retroAlt = body.dataset.retroAlt || "";

    // --- Memoria della moneta ---
    // Il fronte della moneta è l'immagine con cui si è lasciata la pagina precedente
    // (es. da Trekking a Vinili: si parte dalla foto del trekking e si gira sul vinile).
    // Viene scritta SUBITO nell'HTML, già giusta: niente scambio di immagine dopo.
    const CHIAVE_MEMORIA = "lastProfileImageV2"; // la v1 ha la sua: le immagini non sono le stesse
    let fronte = FOTO_PROFILO;
    try {
        const ultima = localStorage.getItem(CHIAVE_MEMORIA) || "";
        if (ultima && /^img\/[\w\-./]+\.(png|jpe?g|webp|svg)$/i.test(ultima)) fronte = ultima;
        // la prossima pagina partirà da quella che mostra questa (dalla Home: la foto profilo)
        localStorage.setItem(CHIAVE_MEMORIA, retro || FOTO_PROFILO);
    } catch (e) { /* navigazione privata: si parte dalla foto profilo */ }

    // Link alle sezioni della Home: nella Home bastano le ancore, altrove si passa da "./" (indirizzo pulito, senza index.html)
    const ancora = (id) => (home ? "" : "./") + "#" + id;
    const inizioHome = home ? "#top" : "./"; // "Chi sono": la Home dall'inizio, non la sezione 01
    const qui = (elenco) => elenco.some(v => v.pagina === pagina);
    const attiva = (cond) => cond ? ' class="attiva" aria-current="page"' : "";

    const voci = (elenco) => elenco.map(v => v.inPausa
        ? `<a class="in-pausa" aria-disabled="true" title="Presto disponibile">${v.testo}</a>`
        : `<a href="${v.href}"${attiva(v.pagina === pagina)}>${v.testo}</a>`).join("");

    // Il titolo non porta da nessuna parte: apre solo il menu (col mouse si apre anche passandoci sopra)
    const tendina = (nome, elenco) => `<div class="tendina">
                <button type="button"${qui(elenco) ? ' class="attiva"' : ""} aria-expanded="false">${nome} <i class="fa-solid fa-chevron-down freccina" aria-hidden="true"></i></button>
                <div class="tendina-voci">${voci(elenco)}</div>
            </div>`;

    const barraHTML = `
<header class="barra">
    <div class="contenitore">
        <a class="logo" href="./" title="Torna alla Home"><img class="logo-img" src="img/ico/logo-ad.png" alt="" width="36" height="36"> Antonino Daidone</a>
        <nav class="menu" aria-label="Menu principale">
            <a href="${inizioHome}">Chi sono</a>
            <a href="lavoro.html"${attiva(pagina === "lavoro")}>Lavoro</a>
            ${tendina("Tempo libero", TEMPO_LIBERO)}
            ${tendina("Invenzioni", INVENZIONI)}
            ${home ? "" : `<button class="btn-icona" id="btn-random-quote" title="Un'ispirazione a caso" aria-label="Un'ispirazione a caso"><i class="fa-solid fa-lightbulb"></i></button>`}
            <a href="${ancora("contatti")}" class="pillola" data-contatti aria-haspopup="dialog">Contattami</a>
            <button class="btn-icona menu-telefono" id="menu-telefono" aria-label="Apri il menu" aria-expanded="false"><i class="fa-solid fa-bars"></i></button>
        </nav>
    </div>
    <nav class="pannello-telefono" id="pannello-telefono" aria-label="Menu" hidden>
        <a href="${inizioHome}">Chi sono</a>
        <a href="lavoro.html"${attiva(pagina === "lavoro")}>💼 Lavoro</a>
        <span class="gruppo">Tempo libero</span>
        ${voci(TEMPO_LIBERO)}
        <span class="gruppo">Invenzioni</span>
        ${voci(INVENZIONI)}
        <a href="${ancora("contatti")}" data-contatti aria-haspopup="dialog">✉️ Contattami</a>
    </nav>
</header>`;

    // data-testata="no": la pagina disegna da sola la sua testata (es. escursione.html, che la riempie coi dati)
    const senzaTestata = home || body.dataset.testata === "no";
    const scritta = (testo, img) => img ? `<img class="scritta" src="${esc(img)}" alt="${esc(testo)}">` : esc(testo);
    const testataHTML = senzaTestata ? "" : `
<header class="pagina-testa">
    <div class="contenitore">
        <div class="pagina-testo">
            ${etichetta ? `<span class="etichetta">${esc(etichetta)}</span>` : ""}
            <h1>${scritta(titolo, body.dataset.titoloImg)}</h1>
            ${sottotitolo ? `<p class="frase">${scritta(sottotitolo, body.dataset.sottotitoloImg)}</p>` : ""}
        </div>
        ${retro ? `
        <div class="moneta-pagina" aria-hidden="true">
            <div class="moneta-giro">
                <img src="${esc(fronte)}" alt="" class="faccia" fetchpriority="high">
                <img src="${esc(retro)}" alt="${esc(retroAlt)}" class="faccia dietro" fetchpriority="high">
            </div>
        </div>` : ""}
    </div>
</header>`;

    const citazioneHTML = home ? "" : `
<div id="quote-overlay" class="quote-overlay" role="dialog" aria-modal="true" aria-label="Ispirazione">
    <canvas class="pennellate" aria-hidden="true"></canvas>
    <div class="quote-content">
        <button class="close-quote" title="Chiudi (Esc)" aria-label="Chiudi"><canvas width="96" height="96" aria-hidden="true"></canvas></button>
        <p id="quote-text"></p>
        <strong id="quote-author"></strong>
    </div>
</div>`;

    // Finestrella dei contatti: la apre ogni link con data-contatti, senza cambiare pagina
    const canale = (href, icona, nome, testo) => `<a class="canale" href="${href}"${href.startsWith("mailto:") ? "" : ' target="_blank" rel="noopener"'}><i class="${icona}"></i><div><strong>${nome}</strong><small>${testo}</small></div></a>`;
    const contattiHTML = `
<div id="contatti-overlay" class="quote-overlay" role="dialog" aria-modal="true" aria-labelledby="contatti-titolo">
    <div class="quote-content finestra-contatti">
        <button type="button" class="close-quote" id="contatti-chiudi" title="Chiudi (Esc)" aria-label="Chiudi">&times;</button>
        <h2 id="contatti-titolo">Parliamone</h2>
        <p>Per una proposta di lavoro, una collaborazione, un consiglio su un sentiero o su un disco: scrivimi.</p>
        <div class="canali">
            <div class="canale-email">
                ${canale(`mailto:${EMAIL}`, "fa-solid fa-envelope", "Email", EMAIL)}
                <button type="button" class="copia-email" id="copia-email" title="Copia l'indirizzo email"><i class="fa-solid fa-copy"></i> <span aria-live="polite">Copia</span></button>
            </div>
            ${canale(LINKEDIN, "fa-brands fa-linkedin-in", "LinkedIn", "Antonino Daidone")}
            ${canale(INSTAGRAM, "fa-brands fa-instagram", "Instagram", "@daidone_antonino")}
            ${canale(FACEBOOK, "fa-brands fa-facebook-f", "Facebook", "Antonino Daidone")}
        </div>
    </div>
</div>`;

    const footerHTML = `
<footer class="piede">
    <div class="contenitore">
        <span>Sito creato da Antonino Daidone · Dicembre 2026</span>
        <span class="piede-social">
            <a href="mailto:${EMAIL}" title="Email" aria-label="Email"><i class="fa-solid fa-envelope"></i></a>
            <a href="${LINKEDIN}" target="_blank" rel="noopener" title="LinkedIn" aria-label="LinkedIn"><i class="fa-brands fa-linkedin-in"></i></a>
            <a href="${INSTAGRAM}" target="_blank" rel="noopener" title="Instagram" aria-label="Instagram"><i class="fa-brands fa-instagram"></i></a>
            <a href="${FACEBOOK}" target="_blank" rel="noopener" title="Facebook" aria-label="Facebook"><i class="fa-brands fa-facebook-f"></i></a>
        </span>
        <span><span class="footer-versione">Versione</span> · <a class="piede-privacy" href="privacy.html">Leggi la Privacy</a></span>
    </div>
</footer>`;

    // Barra, testata e popup: scritti subito, al posto di questo <script>
    const questoScript = document.currentScript;
    const inizio = citazioneHTML + contattiHTML + barraHTML + testataHTML;
    if (questoScript) questoScript.insertAdjacentHTML("beforebegin", inizio);
    else body.insertAdjacentHTML("afterbegin", inizio);

    // --- Tendine "Tempo libero" e "Invenzioni" ---
    // Il clic le apre e le tiene aperte; si chiudono con un altro clic, cliccando fuori, con Esc o passando all'altra
    const tendine = [...document.querySelectorAll(".barra .tendina")];
    const segna = (t, apri) => {
        t.classList.toggle("aperta", apri);
        t.querySelector("button").setAttribute("aria-expanded", String(apri));
    };
    const chiudiTendine = (tranne) => tendine.forEach(t => { if (t !== tranne) segna(t, false); });
    tendine.forEach(t => {
        t.querySelector("button").addEventListener("click", () => {
            chiudiTendine(t);
            segna(t, !t.classList.contains("aperta"));
        });
        t.addEventListener("mouseenter", () => chiudiTendine(t));
        t.addEventListener("focusout", (e) => { if (e.relatedTarget && !t.contains(e.relatedTarget)) segna(t, false); });
    });
    document.addEventListener("click", (e) => { if (!(e.target instanceof Element && e.target.closest(".tendina > button"))) chiudiTendine(); });
    document.addEventListener("keydown", (e) => {
        if (e.key !== "Escape") return;
        const t = tendine.find(x => x.classList.contains("aperta"));
        if (t) { segna(t, false); t.querySelector("button").focus(); }
    });

    // --- Menu del telefono ---
    document.addEventListener("click", (e) => {
        const btn = e.target instanceof Element && e.target.closest("#menu-telefono");
        const pannello = document.getElementById("pannello-telefono");
        if (!pannello) return;
        if (btn) {
            const apri = pannello.hidden;
            pannello.hidden = !apri;
            btn.setAttribute("aria-expanded", String(apri));
            btn.innerHTML = apri ? '<i class="fa-solid fa-xmark"></i>' : '<i class="fa-solid fa-bars"></i>';
        } else if (!pannello.hidden && e.target instanceof Element && e.target.closest("#pannello-telefono a[href]")) {
            pannello.hidden = true; // scelta una voce, il pannello si chiude e il pulsante torna ☰
            const menu = document.getElementById("menu-telefono");
            menu.setAttribute("aria-expanded", "false");
            menu.innerHTML = '<i class="fa-solid fa-bars"></i>';
        }
        // "Chi sono" dalla Home: sempre fino in cima
        if (e.target instanceof Element && e.target.closest('a[href="#top"]')) {
            e.preventDefault();
            history.replaceState(null, "", location.pathname + location.search);
            window.scrollTo({ top: 0 });
        }
    });

    // --- MODAL: apertura e chiusura morbide, uguali per tutti i popup del sito ---
    // Uso:  Modal.open(elemento, { onClose: () => {...} })   Modal.close(elemento)
    // - Esc chiude il popup aperto per ultimo
    // - un clic sullo sfondo scuro (fuori dal riquadro) lo chiude
    const aperti = [];
    const DURATA_CHIUSURA = 250; // ms, come la transizione in base.css

    window.Modal = {
        open(el, opzioni = {}) {
            if (!el) return;
            clearTimeout(el._timerChiusura);
            el._onClose = opzioni.onClose || null;
            el.classList.add("is-visible");
            void el.offsetWidth; // fa partire la transizione dall'inizio
            el.classList.add("is-open");
            document.documentElement.classList.add("popup-aperto"); // blocca lo scorrimento sotto
            if (!aperti.includes(el)) aperti.push(el);
        },
        close(el) {
            if (!el || !el.classList.contains("is-visible")) return;
            el.classList.remove("is-open");
            const i = aperti.indexOf(el);
            if (i >= 0) aperti.splice(i, 1);
            if (!aperti.length) document.documentElement.classList.remove("popup-aperto");
            const onClose = el._onClose;
            el._onClose = null;
            el._timerChiusura = setTimeout(() => el.classList.remove("is-visible"), DURATA_CHIUSURA);
            if (onClose) onClose();
        },
        isOpen(el) {
            return !!el && el.classList.contains("is-open");
        },
        anyOpen() {
            return aperti.length > 0;
        }
    };

    // --- Finestrella dei contatti ---
    (function () {
        const finestra = document.getElementById("contatti-overlay");
        const copia = document.getElementById("copia-email");
        const scritta = copia.querySelector("span");
        let timer;

        document.addEventListener("click", (e) => {
            const link = e.target instanceof Element && e.target.closest("[data-contatti]");
            if (!link || e.ctrlKey || e.metaKey || e.shiftKey) return;
            e.preventDefault();
            // dal menu del telefono il link sparisce col pannello: si torna sul pulsante del menu
            const ritorno = link.closest("#pannello-telefono") ? document.getElementById("menu-telefono") : link;
            window.Modal.open(finestra, { onClose: () => ritorno.focus({ preventScroll: true }) });
            document.getElementById("contatti-chiudi").focus({ preventScroll: true });
        });
        // indirizzo della Home con #contatti (link già condivisi, o aperto in un'altra scheda): si apre da sola
        if (home && location.hash === "#contatti") document.addEventListener("DOMContentLoaded", () => window.Modal.open(finestra));
        document.getElementById("contatti-chiudi").addEventListener("click", () => window.Modal.close(finestra));

        // Con Tab si resta dentro la finestrella
        finestra.addEventListener("keydown", (e) => {
            if (e.key !== "Tab") return;
            const voci = [...finestra.querySelectorAll("a, button")];
            const esce = e.shiftKey ? voci[0] : voci[voci.length - 1];
            if (document.activeElement !== esce) return;
            e.preventDefault();
            (e.shiftKey ? voci[voci.length - 1] : voci[0]).focus();
        });

        copia.addEventListener("click", async () => {
            let fatto = true;
            try { await navigator.clipboard.writeText(EMAIL); }
            catch (err) { // browser senza permesso: l'indirizzo viene selezionato, pronto da copiare a mano
                fatto = false;
                window.getSelection().selectAllChildren(finestra.querySelector(".canale-email small"));
            }
            const icona = copia.querySelector("i"); // sul telefono si vede solo questa
            scritta.textContent = fatto ? "Copiato!" : "Selezionato";
            if (fatto) icona.className = "fa-solid fa-check";
            clearTimeout(timer);
            timer = setTimeout(() => { scritta.textContent = "Copia"; icona.className = "fa-solid fa-copy"; }, 2500);
        });
    })();

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && aperti.length) window.Modal.close(aperti[aperti.length - 1]);
    });

    document.addEventListener("click", (e) => {
        const el = e.target;
        if (el instanceof Element && aperti.includes(el)) window.Modal.close(el); // clic sullo sfondo
    });

    // Sezioni che compaiono in dissolvenza scorrendo (elementi con class="compare")
    document.addEventListener("DOMContentLoaded", () => {
        const elementi = document.querySelectorAll(".compare");
        if (!("IntersectionObserver" in window)) { elementi.forEach(el => el.classList.add("visto")); return; }
        const osserva = new IntersectionObserver(voci => voci.forEach(v => {
            if (v.isIntersecting) { v.target.classList.add("visto"); osserva.unobserve(v.target); }
        }), { threshold: 0.1 });
        elementi.forEach(el => osserva.observe(el));
    });

    // Footer: aggiunto in fondo quando la pagina è letta tutta.
    // Questo ascoltatore è registrato per primo, quindi parte prima degli altri script
    // (versione.js, ecc.), che trovano già il footer.
    document.addEventListener("DOMContentLoaded", () => {
        body.insertAdjacentHTML("beforeend", footerHTML);
    }, { once: true });
})();
