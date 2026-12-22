/**
 * HOME.JS - Solo le cose della Home (barra, footer, comparse e interruttore delle
 * versioni li gestisce layout.js):
 *  - la moneta gira verso la faccia del pulsante su cui passi (lato serio / lato banana)
 *  - numeri e citazioni arrivano dai dati del sito (Firebase o file JSON, via Dati.carica)
 */
document.addEventListener("DOMContentLoaded", () => {
    // --- Moneta ---
    const moneta = document.getElementById("moneta");
    if (moneta) {
        document.querySelectorAll("[data-faccia]").forEach(b => {
            const gira = () => moneta.classList.toggle("retro", b.dataset.faccia === "retro");
            b.addEventListener("mouseenter", gira);
            b.addEventListener("focus", gira);
        });
        moneta.addEventListener("click", () => moneta.classList.toggle("retro"));
    }

    // --- Numeri vivi ---
    const scrivi = (id, testo) => { const el = document.getElementById(id); if (el) el.textContent = testo; };
    Dati.carica("trekking").then(({ elenco }) => {
        const trek = elenco.filter(t => t && t.titolo);
        const viaggi = trek.filter(t => t.tipo === "viaggio").length;
        scrivi("num-trekking", trek.length);
        scrivi("dato-trekking", `${trek.length} uscite · ${viaggi} ${viaggi === 1 ? "viaggio" : "viaggi"} a tappe`);
    }).catch(() => { });
    Dati.carica("vinili").then(({ elenco }) => {
        const n = elenco.filter(v => v && v.album).length;
        scrivi("num-vinili", n);
        scrivi("dato-vinili", `${n} dischi`);
    }).catch(() => { });

    // --- Ispirazione ---
    const citazione = document.getElementById("citazione");
    const autore = document.getElementById("autore");
    const altra = document.getElementById("altra-citazione");
    Dati.carica("citazioni").then(({ elenco }) => {
        const lista = elenco.filter(c => c && c.frase);
        if (!lista.length) return;
        let ultima = -1;
        const mostra = () => {
            let i = Math.floor(Math.random() * lista.length);
            if (lista.length > 1 && i === ultima) i = (i + 1) % lista.length;
            ultima = i;
            const c = lista[i];
            citazione.textContent = c.frase.charAt(0).toUpperCase() + c.frase.slice(1);
            autore.textContent = "— " + (c.autore || "");
        };
        mostra();
        if (altra) altra.addEventListener("click", mostra);
    }).catch(() => { if (altra) altra.hidden = true; });
});
