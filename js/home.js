/**
 * HOME.JS - Solo le cose della Home (barra, footer, comparse e interruttore delle
 * versioni li gestisce layout.js):
 *  - la moneta gira verso la faccia del pulsante su cui passi (lato libero davanti / lato serio dietro)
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

    // --- L'aereo tra i due posti: l'arco parte da sopra Campi Bisenzio e arriva sopra Paceco ---
    const rotta = document.getElementById("rotta");
    if (rotta) {
        const disegnaRotta = () => {
            const [casa, radici] = rotta.parentElement.querySelectorAll(".etichetta");
            if (!casa || !radici) return;
            const base = rotta.getBoundingClientRect();
            const a = casa.getBoundingClientRect(), b = radici.getBoundingClientRect();
            const x1 = a.right - base.left - Math.min(60, a.width * 0.3);
            const x2 = b.left - base.left + Math.min(45, b.width * 0.3);
            const y = base.height - 6, alto = 4;
            const d = `M ${x1.toFixed(1)} ${y} Q ${((x1 + x2) / 2).toFixed(1)} ${alto - (y - alto) * 0.6} ${x2.toFixed(1)} ${y}`;
            document.getElementById("rotta-linea").setAttribute("d", d);
            document.getElementById("aereo").style.offsetPath = `path("${d}")`;
        };
        disegnaRotta();
        window.addEventListener("resize", disegnaRotta);
        if (document.fonts) document.fonts.ready.then(disegnaRotta);   // le etichette cambiano larghezza quando arriva il font
    }

    // --- Numeri vivi ---
    const scrivi = (id, testo) => { const el = document.getElementById(id); if (el) el.textContent = testo; };
    Dati.carica("trekking").then(({ elenco }) => {
        const trek = elenco.filter(t => t && t.titolo && t.stato !== "p");   // quelle in programma non contano
        const viaggi = trek.filter(t => t.tipo === "viaggio").length;
        scrivi("num-trekking", trek.length);
        scrivi("dato-trekking", `${trek.length} uscite · ${viaggi} ${viaggi === 1 ? "viaggio" : "viaggi"} a tappe`);
    }).catch(() => { });
    Dati.carica("vinili").then(({ elenco }) => {
        const n = elenco.filter(v => v && v.album).length;
        scrivi("num-vinili", n);
        scrivi("dato-vinili", `${n} dischi`);
    }).catch(() => { });

    // --- Io e l'IA: ogni etichetta mostra il suo testo nel riquadro giallo ---
    const etichetteIA = document.querySelectorAll("#ia-etichette button");
    etichetteIA.forEach(btn => btn.addEventListener("click", () => {
        etichetteIA.forEach(b => {
            b.setAttribute("aria-pressed", String(b === btn));
            document.getElementById("ia-" + b.dataset.ia).classList.toggle("attivo", b === btn);
        });
    }));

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
