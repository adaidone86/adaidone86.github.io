document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById('btn-random-quote');
    const overlay = document.getElementById('quote-overlay');
    const textSpan = document.getElementById('quote-text');
    const authorSpan = document.getElementById('quote-author');
    const closeBtn = document.querySelector('.close-quote');
    if (!btn || !overlay) return;

    let listaFrasi = [];

    // Dal database (se Firebase è configurato) oppure da dati/citazioni/citazioni.json
    Dati.carica('citazioni')
        .then(({ elenco }) => { listaFrasi = elenco.filter(c => c && c.frase); })
        .catch(err => console.error("Errore caricamento citazioni:", err));

    // Apri citazione (Esc e clic fuori dal riquadro la chiudono: vedi Modal in layout.js)
    btn.addEventListener('click', () => {
        if (listaFrasi.length === 0) return;

        const casuale = listaFrasi[Math.floor(Math.random() * listaFrasi.length)];
        textSpan.textContent = `"${casuale.frase}"`;
        authorSpan.textContent = `- ${casuale.autore}`;
        Modal.open(overlay);
    });

    if (closeBtn) closeBtn.addEventListener('click', () => Modal.close(overlay));
});
