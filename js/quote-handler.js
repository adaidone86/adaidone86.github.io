/**
 * QUOTE-HANDLER.JS - Pulsante 💡 della barra: pennellate gialle sullo schermo e sopra una frase a caso.
 * Le pennellate sono disegnate su un <canvas>: ogni pennellata è fatta di tante setole,
 * ognuna con il suo tono e con inizio e fine un po' diversi, quindi non ne escono mai due uguali.
 */
document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById('btn-random-quote');
    const overlay = document.getElementById('quote-overlay');
    const textSpan = document.getElementById('quote-text');
    const authorSpan = document.getElementById('quote-author');
    const closeBtn = document.querySelector('#quote-overlay .close-quote');
    if (!btn || !overlay) return;
    const contenuto = overlay.querySelector('.quote-content');
    const tela = overlay.querySelector('.pennellate');

    let listaFrasi = [];
    let ultima = null;

    // Dal database (se Firebase è configurato) oppure da dati/backup.json
    Dati.carica('citazioni')
        .then(({ elenco }) => { listaFrasi = elenco.filter(c => c && c.frase); })
        .catch(err => console.error("Errore caricamento citazioni:", err));

    // --- Pennellate ---
    const TONI = ['#ffd84d', '#ffdb5c', '#ffd23a', '#ffe07a', '#f9cb2e'];
    const DURATA = 300;   // ms di una pennellata
    const DISTACCO = 170; // ms tra l'inizio di una e la successiva
    const caso = (min, max) => min + Math.random() * (max - min);
    let fotogramma = 0;

    function preparaPennellate(L, A) {
        const testo = contenuto.getBoundingClientRect();
        const altezza = Math.min(testo.height + 70, A + 60);
        const larghezza = Math.max(testo.width + 260, L * 0.8);
        const quante = Math.max(3, Math.round(altezza / 125));
        const passo = altezza / quante;
        const cima = testo.top + testo.height / 2 - altezza / 2;
        return Array.from({ length: quante }, (_, i) => {
            const spessore = passo * 1.4;
            const n = Math.round(spessore / 3);
            const x0 = (L - larghezza) / 2 + caso(-40, 40), x1 = (L + larghezza) / 2 + caso(-40, 40);
            return {
                inizio: i * DISTACCO,
                daDestra: i % 2 === 1,
                y: cima + passo * (i + 0.5),
                pendenza: caso(-0.02, 0.02),
                arco: caso(-14, 14),
                x0, x1,
                setole: Array.from({ length: n }, (_, k) => {
                    const t = k / (n - 1) * 2 - 1;            // da -1 (bordo alto) a 1 (bordo basso)
                    const bordo = Math.abs(t) > 0.86;
                    return {
                        dy: t * spessore / 2,
                        da: caso(0, 46) + Math.abs(t) * 34,   // le setole non partono e non finiscono tutte insieme
                        a: caso(0, 110) + Math.abs(t) * 50,
                        grosso: bordo ? caso(1, 3) : caso(3.5, 6),
                        tono: TONI[Math.floor(Math.random() * TONI.length)],
                        fase: caso(0, 6),
                        coda: caso(0, 70),                    // mentre il pennello avanza, qualcuna resta indietro
                        fatta: 0
                    };
                }),
                fatto: 0
            };
        });
    }

    function stendi(ctx, p, fino) { // disegna la pennellata da dove era arrivata fino a "fino" (0-1)
        const lungo = p.x1 - p.x0;
        for (const s of p.setole) {
            const inizio = Math.max(s.fatta, s.da), fine = Math.min(fino * lungo - s.coda * (1 - fino), lungo - s.a);
            if (fine <= inizio) continue;
            ctx.beginPath();
            for (let d = Math.max(inizio - 2, s.da); ; d = Math.min(d + 18, fine)) {
                const u = d / lungo;
                const y = p.y + s.dy + (u - 0.5) * lungo * p.pendenza + Math.sin(u * Math.PI) * p.arco + Math.sin(u * 9 + s.fase) * 0.8;
                ctx.lineTo(p.daDestra ? p.x1 - d : p.x0 + d, y);
                if (d >= fine) break;
            }
            ctx.lineWidth = s.grosso;
            ctx.strokeStyle = s.tono;
            ctx.stroke();
            s.fatta = fine;
        }
        p.fatto = fino;
    }

    // La X per chiudere: due colpi di pennello neri, dipinti quando compare la frase
    const INCHIOSTRI = ['#1a1a1a', '#262320', '#111', '#33302a'];
    const telaX = closeBtn.querySelector('canvas');
    let fotogrammaX = 0;

    function dipingiX(animato) {
        cancelAnimationFrame(fotogrammaX);
        const ctx = telaX.getContext('2d');
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, 96, 96); // 48px a schermo, disegnata al doppio per restare nitida
        ctx.lineCap = 'round';
        const colpi = [45, -45].map((gradi, i) => ({
            giro: (gradi + caso(-7, 7)) * Math.PI / 180,
            inizio: 200 + i * 190,
            daDestra: i === 1, y: 0, pendenza: 0, arco: caso(-5, 5),
            x0: -36, x1: 36,
            setole: Array.from({ length: 7 }, (_, k) => ({
                dy: (k - 3) * 1.9,
                da: caso(0, 9), a: caso(0, 14),
                grosso: k === 0 || k === 6 ? caso(1, 2) : caso(2.2, 3.4),
                tono: INCHIOSTRI[Math.floor(Math.random() * INCHIOSTRI.length)],
                fase: caso(0, 6), coda: caso(0, 12), fatta: 0
            })),
            fatto: 0
        }));
        const tratto = (c, fino) => {
            ctx.setTransform(1, 0, 0, 1, 48, 48);
            ctx.rotate(c.giro);
            stendi(ctx, c, fino);
        };
        if (!animato) return colpi.forEach(c => tratto(c, 1));
        const via = performance.now();
        const passo = (ora) => {
            for (const c of colpi) {
                const t = Math.min(Math.max((ora - via - c.inizio) / 170, 0), 1);
                if (t > 0 && c.fatto < 1) tratto(c, t);
            }
            if (colpi.some(c => c.fatto < 1)) fotogrammaX = requestAnimationFrame(passo);
        };
        fotogrammaX = requestAnimationFrame(passo);
    }

    function dipingi(animato, finita) {
        cancelAnimationFrame(fotogramma);
        const L = window.innerWidth, A = window.innerHeight, scala = Math.min(window.devicePixelRatio || 1, 2);
        tela.width = L * scala;
        tela.height = A * scala;
        const ctx = tela.getContext('2d');
        ctx.scale(scala, scala);
        ctx.lineCap = 'round';
        const pennellate = preparaPennellate(L, A);
        if (!animato) {
            pennellate.forEach(p => stendi(ctx, p, 1));
            return finita();
        }
        const via = performance.now();
        const passo = (ora) => {
            let manca = false;
            for (const p of pennellate) {
                if (p.fatto >= 1) continue;
                const t = Math.min(Math.max((ora - via - p.inizio) / DURATA, 0), 1);
                if (t > 0) stendi(ctx, p, 1 - Math.pow(1 - t, 2)); // parte veloce e rallenta
                if (t < 1) manca = true;
            }
            if (manca) fotogramma = requestAnimationFrame(passo);
            else finita();
        };
        fotogramma = requestAnimationFrame(passo);
    }

    // Apri citazione (Esc e clic fuori dalla frase la chiudono: vedi Modal in layout.js)
    btn.addEventListener('click', () => {
        if (listaFrasi.length === 0) return;

        const altre = listaFrasi.filter(c => c !== ultima); // mai la stessa due volte di fila
        ultima = (altre.length ? altre : listaFrasi)[Math.floor(Math.random() * (altre.length || 1))];
        textSpan.textContent = ultima.frase;
        textSpan.classList.toggle('lunga', ultima.frase.length > 170);
        authorSpan.textContent = `— ${ultima.autore}`;
        overlay.classList.remove('asciutta');
        Modal.open(overlay, { onClose: () => { cancelAnimationFrame(fotogramma); cancelAnimationFrame(fotogrammaX); btn.focus({ preventScroll: true }); } });
        const fermo = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        telaX.getContext('2d').clearRect(-96, -96, 192, 192);
        dipingi(!fermo, () => { // a pennellate finite compare la frase, e per ultima la X
            overlay.classList.add('asciutta');
            dipingiX(!fermo);
        });
        closeBtn.focus({ preventScroll: true });
    });

    // Finestra ridimensionata o telefono girato: si ridipinge sulla nuova misura, senza animazione
    window.addEventListener('resize', () => {
        if (Modal.isOpen(overlay)) dipingi(false, () => { overlay.classList.add('asciutta'); dipingiX(false); });
    });

    closeBtn.addEventListener('click', () => Modal.close(overlay));
});
