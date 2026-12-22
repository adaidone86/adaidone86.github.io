/**
 * VISITE.JS - Conta le visite del sito in forma anonima, nel Firebase Realtime Database (nodo "visite").
 *
 * Cosa salva, per ogni pagina vista: data e ora, pagina, da dove arriva il visitatore (LinkedIn, Google,
 * link diretto, ?da=...), tipo di dispositivo, browser, sistema, lingua, fuso orario e larghezza dello schermo.
 * Salva anche alcuni eventi: download del CV, clic sui contatti, tempo passato sulla pagina.
 *
 * Cosa NON salva: indirizzo IP, nome, posizione precisa. Non usa cookie: solo un codice casuale
 * in sessionStorage (si cancella chiudendo la scheda) per raggruppare le pagine di una stessa visita.
 *
 * Usa l'API REST del database (niente SDK di Firebase da scaricare): una richiesta per evento.
 * Non conta: le visite in locale (localhost), e il browser da cui accedi alla pagina admin.
 * Per provarlo in locale: aggiungere ?traccia=1 all'indirizzo.
 */
(function () {
    const cfg = window.FIREBASE_CONFIG;
    if (!cfg || !cfg.databaseURL) return;

    const parametri = new URLSearchParams(location.search);
    const locale = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
    let escluso = false;
    try { escluso = localStorage.getItem("visite-escludi") === "1"; } catch (e) { /* storage bloccato */ }
    if (escluso || (locale && parametri.get("traccia") !== "1")) return;

    const URL_VISITE = cfg.databaseURL.replace(/\/$/, "") + "/visite.json";
    const taglia = (t, n) => String(t || "").slice(0, n);
    const sessione = (k, v) => {
        try {
            if (v === undefined) return sessionStorage.getItem(k);
            sessionStorage.setItem(k, v);
        } catch (e) { return null; }
    };

    // --- Codice della visita (casuale, solo per questa scheda) ---
    let visita = sessione("visita-id");
    if (!visita) {
        visita = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        sessione("visita-id", visita);
    }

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
        const da = parametri.get("da") || parametri.get("utm_source");
        if (da) return "da:" + taglia(da.toLowerCase().replace(/[^a-z0-9_-]/g, ""), 30);
        // Le pagine "porta" nella radice salvano il referrer vero prima di reindirizzare qui
        let ref = sessione("ref-ingresso");
        if (ref !== null) { try { sessionStorage.removeItem("ref-ingresso"); } catch (e) { /* niente */ } }
        else ref = document.referrer;
        if (ref) {
            try {
                const host = new URL(ref).hostname;
                if (host && host !== location.hostname) return nomeFonte(host);
            } catch (e) { /* referrer non valido */ }
        }
        if (/LinkedInApp/i.test(ua)) return "LinkedIn (app)";
        if (/FBAN|FBAV/.test(ua)) return "Facebook (app)";
        if (/Instagram/.test(ua)) return "Instagram (app)";
        return "diretto";
    }
    // La fonte vale per tutta la visita: si calcola sulla prima pagina e poi si ricorda
    let fonte = sessione("visita-fonte");
    if (!fonte) { fonte = calcolaFonte(); sessione("visita-fonte", fonte); }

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
        const record = Object.assign({
            t: { ".sv": "timestamp" },
            e: evento,
            v: visita,
            p: taglia(pagina, 100),
            f: taglia(fonte, 60),
            d: dispositivo,
            b: browser,
            s: sistema,
            l: taglia(navigator.language, 15),
            z: taglia(fuso, 40),
            w: Math.min(9999, Math.round(window.innerWidth || 0))
        }, extra || {});
        try {
            // Corpo come testo semplice: nessuna richiesta preliminare (CORS), e parte anche chiudendo la pagina
            fetch(URL_VISITE, { method: "POST", body: JSON.stringify(record), keepalive: true }).catch(() => {});
        } catch (e) { /* niente: le visite non devono mai rompere il sito */ }
    }

    invia("vista");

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
