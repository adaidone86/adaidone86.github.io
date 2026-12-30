/**
 * VISITE.JS - Conta le pagine viste, senza sapere chi le guarda, nel Firebase Realtime Database (nodo "visite").
 *
 * Per ogni pagina vista salva: data e ora, pagina, da dove si arriva (LinkedIn, Google, link diretto, ?da=...),
 * tipo di dispositivo, browser, sistema, lingua e fuso orario.
 * Salva a parte, senza questi dettagli: download del CV, clic sui contatti, tempo passato sulla pagina.
 *
 * Non salva l'indirizzo IP e NON scrive niente nel browser del visitatore: niente cookie, niente sessionStorage,
 * nessun codice. Quindi le pagine di una stessa persona non si possono collegare tra loro (scelta voluta, per la
 * privacy: vedi privacy.html). Chi passa da una pagina all'altra del sito ha come provenienza "interna".
 *
 * Usa l'API REST del database (niente SDK di Firebase da scaricare): una richiesta per evento.
 * Non conta: le visite in locale (localhost) e il browser da cui accedi alla pagina admin
 * ("visite-escludi" in localStorage).
 * Per provarlo in locale: aggiungere ?traccia=1 all'indirizzo.
 */
(function () {
    if (window.PAGINA_IN_PAUSA) return; // pagina spenta in layout.js: si sta già andando alla Home
    const parametri = new URLSearchParams(location.search);
    const rif = parametri.get("rif"); // lo aggiungono le pagine in pausa (js/layout.js): si legge e si toglie dall'indirizzo
    if (rif !== null) { // indirizzo pulito, da poter condividere
        parametri.delete("rif");
        const resto = parametri.toString();
        history.replaceState(null, "", location.pathname + (resto ? "?" + resto : "") + location.hash);
    }

    const cfg = window.FIREBASE_CONFIG;
    if (!cfg || !cfg.databaseURL) return;

    const locale = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    let escluso = false;
    try { escluso = localStorage.getItem("visite-escludi") === "1"; } catch (e) { /* storage bloccato */ }
    if (escluso || (locale && parametri.get("traccia") !== "1")) return;

    const URL_VISITE = cfg.databaseURL.replace(/\/$/, "") + "/visite.json";
    const taglia = (t, n) => String(t || "").slice(0, n);

    // --- Da dove arriva ---
    const ua = navigator.userAgent || "";
    function nomeFonte(host) {
        const h = host.replace(/^www\./, "");
        const noti = [
            [/(^|\.)linkedin\.com$|^lnkd\.in$/, "LinkedIn"],
            [/(^|\.)google\./, "Google"],
            [/(^|\.)bing\.com$/, "Bing"],
            [/(^|\.)duckduckgo\.com$/, "DuckDuckGo"],
            [/(^|\.)facebook\.com$|^fb\.me$/, "Facebook"],
            [/(^|\.)instagram\.com$/, "Instagram"],
            [/^t\.co$|(^|\.)twitter\.com$|^x\.com$/, "X"],
            [/(^|\.)github\.com$/, "GitHub"],
            [/(^|\.)whatsapp\.com$/, "WhatsApp"],
            [/(^|\.)telegram\.org$|^t\.me$/, "Telegram"]
        ];
        for (const [re, nome] of noti) if (re.test(h)) return nome;
        return h;
    }
    function calcolaFonte() {
        // Pagina ricaricata o raggiunta col tasto Indietro: non è un nuovo ingresso
        const nav = performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
        if (nav && nav.type !== "navigate") return "interna";
        const da = parametri.get("da") || parametri.get("utm_source");
        if (da) return "da:" + taglia(da.toLowerCase().replace(/[^a-z0-9_-]/g, ""), 30);
        // Le pagine in pausa (js/layout.js) passano il sito di provenienza con ?rif= (vuoto = diretto)
        let host = "";
        if (rif !== null) host = rif;
        else if (document.referrer) {
            try { host = new URL(document.referrer).hostname; } catch (e) { /* referrer non valido */ }
            if (host === location.hostname) return "interna";
        }
        if (/^[a-z0-9.-]{3,60}$/i.test(host)) return nomeFonte(host);
        if (/LinkedInApp/i.test(ua)) return "LinkedIn (app)";
        if (/FBAN|FBAV/.test(ua)) return "Facebook (app)";
        if (/Instagram/.test(ua)) return "Instagram (app)";
        return "diretto";
    }
    const fonte = calcolaFonte();

    // --- Con cosa guarda ---
    const tablet = /iPad|Tablet/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) || (/Android/.test(ua) && !/Mobile/.test(ua));
    const dispositivo = tablet ? "tablet" : (/Mobi|iPhone|Android/i.test(ua) ? "telefono" : "pc");
    const browser =
        /LinkedInApp/i.test(ua) ? "App LinkedIn" :
        /FBAN|FBAV/.test(ua) ? "App Facebook" :
        /Instagram/.test(ua) ? "App Instagram" :
        /Edg\//.test(ua) ? "Edge" :
        /OPR\/|Opera/.test(ua) ? "Opera" :
        /SamsungBrowser/.test(ua) ? "Samsung Internet" :
        /Firefox|FxiOS/.test(ua) ? "Firefox" :
        /Chrome|CriOS/.test(ua) ? "Chrome" :
        /Safari/.test(ua) ? "Safari" : "Altro";
    const sistema =
        /iPhone|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iOS" :
        /Android/.test(ua) ? "Android" :
        /Windows/.test(ua) ? "Windows" :
        /Mac OS X|Macintosh/.test(ua) ? "macOS" :
        /CrOS/.test(ua) ? "ChromeOS" :
        /Linux/.test(ua) ? "Linux" : "Altro";
    let fuso = "";
    try { fuso = Intl.DateTimeFormat().resolvedOptions().timeZone || ""; } catch (e) { /* niente */ }

    // --- Quale pagina ---
    let pagina = location.pathname.split("/").pop().replace(/\.html$/, "") || "index";
    if (pagina === "escursione" && parametri.get("id")) pagina += ":" + parametri.get("id");

    function invia(evento, extra) {
        const record = Object.assign({ t: { ".sv": "timestamp" }, e: evento, p: taglia(pagina, 100) }, extra);
        try {
            // Corpo come testo semplice: nessuna richiesta preliminare (CORS), e parte anche chiudendo la pagina
            fetch(URL_VISITE, { method: "POST", body: JSON.stringify(record), keepalive: true }).catch(() => {});
        } catch (e) { /* niente: le visite non devono mai rompere il sito */ }
    }

    invia("vista", {
        f: taglia(fonte, 60),
        d: dispositivo,
        b: browser,
        s: sistema,
        l: taglia(navigator.language, 15),
        z: taglia(fuso, 40)
    });

    // Download del CV e clic sui contatti
    document.addEventListener("click", (ev) => {
        const a = ev.target.closest && ev.target.closest("a[href]");
        if (!a) return;
        const href = a.getAttribute("href") || "";
        if (/CV\.pdf$/i.test(href)) invia("cv");
        else if (/^mailto:/i.test(href)) invia("contatto", { x: "email" });
        else if (/linkedin\.com|facebook\.com|instagram\.com|github\.com/i.test(href)) invia("contatto", { x: nomeFonte(new URL(href, location.href).hostname) });
    }, true);

    // Tempo passato sulla pagina (una volta sola, quando la pagina viene nascosta o chiusa)
    const inizio = Date.now();
    let tempoInviato = false;
    function inviaTempo() {
        if (tempoInviato) return;
        tempoInviato = true;
        invia("durata", { n: Math.min(3600, Math.round((Date.now() - inizio) / 1000)) });
    }
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") inviaTempo(); });
    window.addEventListener("pagehide", inviaTempo);
})();
