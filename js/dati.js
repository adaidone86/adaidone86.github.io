/**
 * DATI.JS - Da dove arrivano vinili, trekking e citazioni.
 *
 *   Dati.carica("vinili")  ->  Promise<{ elenco: [...], fonte: "firebase" | "file" }>
 *
 * - Se in js/firebase-config.js c'è la configurazione, legge dal Realtime Database
 *   (nodi /vinili, /trekking, /citazioni): quello che inserisci dalla pagina admin
 *   compare subito sul sito, senza commit.
 * - Se Firebase non è configurato, non risponde o il nodo è vuoto,
 *   usa la copia in dati/backup.json (il sito funziona comunque).
 *
 * Le pagine del sito leggono con una semplice richiesta (API REST); l'SDK di Firebase lo carica solo admin.html.
 * Ogni elemento letto dal database ha anche "id" (la sua chiave nel database).
 * Usato anche da admin.js tramite Dati.firebase(["auth", "database"]).
 */
window.Dati = (function () {
    const SDK = "https://www.gstatic.com/firebasejs/10.7.0/";
    const BACKUP = "dati/backup.json"; // copia del database: la aggiorna py/backup.py
    const ATTESA_MAX = 6000; // ms: oltre, si passa ai file

    const scriptCaricati = {};
    function caricaScript(src) {
        if (!scriptCaricati[src]) {
            scriptCaricati[src] = new Promise((resolve, reject) => {
                const s = document.createElement("script");
                s.src = src;
                s.onload = resolve;
                s.onerror = () => reject(new Error("Impossibile caricare " + src));
                document.head.appendChild(s);
            });
        }
        return scriptCaricati[src];
    }

    /** Carica l'SDK di Firebase (solo i moduli che servono) e restituisce `firebase`, oppure null. */
    async function caricaFirebase(moduli = ["database"]) {
        if (!window.FIREBASE_CONFIG) return null;
        await caricaScript(SDK + "firebase-app-compat.js");
        await Promise.all(moduli.map(m => caricaScript(SDK + `firebase-${m}-compat.js`)));
        if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
        return firebase;
    }

    function conLimite(promessa, ms) {
        return Promise.race([
            promessa,
            new Promise((_, reject) => setTimeout(() => reject(new Error("tempo scaduto")), ms))
        ]);
    }

    async function daFirebase(raccolta) {
        const cfg = window.FIREBASE_CONFIG;
        if (!cfg || !cfg.databaseURL) return null;
        // API REST: niente SDK da scaricare e niente salvato nel browser di chi visita il sito
        const res = await conLimite(fetch(`${cfg.databaseURL.replace(/\/$/, "")}/${raccolta}.json`), ATTESA_MAX);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const valori = await res.json();
        if (!valori) return null;
        return inElenco(valori);
    }

    /** Il backup intero: { creato, vinili: { chiave: {...} }, trekking: {...}, citazioni: {...} } */
    async function backup() {
        const res = await fetch(BACKUP, { cache: "no-cache" });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
    }

    const inElenco = (valori) => Object.entries(valori || {}).filter(([, valore]) => valore).map(([id, valore]) => ({ ...valore, id }));

    async function daFile(raccolta) {
        return inElenco((await backup())[raccolta]);
    }

    async function carica(raccolta) {
        try {
            const elenco = await daFirebase(raccolta);
            if (elenco && elenco.length) return { elenco, fonte: "firebase" };
        } catch (e) {
            console.warn(`Firebase non disponibile per "${raccolta}", uso il backup:`, e.message);
        }
        return { elenco: await daFile(raccolta), fonte: "file" };
    }

    /** Percorso di un'immagine dei dati: è scritto dalla radice del sito ("img/trekking/…"), dove stanno anche le pagine. */
    const url = (percorso) => String(percorso || "");

    /**
     * Identificativo di un'uscita (usato nell'indirizzo escursione.html?id=…).
     * È la sua chiave nel database, la stessa anche nel backup.
     * Se manca si costruisce da titolo + data (in minuscolo e senza accenti).
     */
    function slug(testo) {
        return String(testo || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
            .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "voce";
    }
    function idTrek(t) {
        return t.id || slug(`${t.titolo}-${t.data || (t.date && t.date.da) || ""}`);
    }

    return { carica, firebase: caricaFirebase, daFile, backup, url, slug, idTrek };
})();
