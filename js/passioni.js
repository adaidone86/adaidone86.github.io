/**
 * PASSIONI.JS - Pagina "Altre passioni" (tanto-altro.html): un capitolo per passione, con tre foto a ventaglio.
 * Si aggiungono e modificano dalla pagina admin, scheda "🔥 Passioni" (js/admin-passioni.js). Nel database:
 *   passioni/<id>      = { titolo, emoji, motto, testo, fatti: [..], ordine, nascosta,
 *                          foto: { f1: { c: true, didascalia }, f2, f3 } }   c = la foto c'è
 *   passioni_foto/<id> = { f1: "data:image/jpeg;base64,…", f2, f3 }   a parte, così si scaricano solo quando servono
 * Se Firebase non risponde valgono dati/backup.json e img/passioni/<id>-f1.jpg (li scrive py/backup.py).
 */
(function () {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const lista = (x) => (Array.isArray(x) ? x : Object.values(x || {})).filter(Boolean);
    const CHIAVI = ["f1", "f2", "f3"];

    function ventaglio(p) {
        const foto = CHIAVI.filter(k => p.foto?.[k]?.c);
        if (!foto.length) return `<div class="ventaglio"><div class="polaroid vuota"><span class="polaroid-foto">📸 Foto in arrivo</span></div></div>`;
        return `<div class="ventaglio" data-id="${esc(p.id)}">` + foto.map((k, i) => {
            const f = p.foto[k], nome = f.didascalia || p.titolo;
            return `<button type="button" class="polaroid" data-foto="${k}" aria-label="Ingrandisci la foto: ${esc(nome)}">
                <span class="polaroid-foto"><img alt="${esc(nome)}" hidden></span>
                <span class="polaroid-nome">${esc(f.didascalia)}</span>
            </button>`;
        }).join("") + `</div>`;
    }

    const capitolo = (p, i) => `<section class="blocco${i % 2 ? " bianco" : ""}">
        <div class="contenitore passione${i % 2 ? " inversa" : ""}">
            <div class="compare">
                <div class="titolo-sezione"><span class="numero">${String(i + 1).padStart(2, "0")}</span><h2>${esc([p.emoji, p.titolo].filter(Boolean).join(" "))}</h2></div>
                ${p.motto ? `<p class="passione-motto">${esc(p.motto)}</p>` : ""}
                <div class="testo">${String(p.testo || "").split(/\n\s*\n/).filter(t => t.trim()).map(t => `<p>${esc(t.trim()).replace(/\n/g, "<br>")}</p>`).join("")}</div>
                ${lista(p.fatti).length ? `<div class="etichette passione-fatti">${lista(p.fatti).map(f => `<span>${esc(f)}</span>`).join("")}</div>` : ""}
            </div>
            <div class="compare">${ventaglio(p)}</div>
        </div>
    </section>`;

    /**
     * Dispone il ventaglio: ogni foto intera, con le sue proporzioni, e quella al centro davanti.
     * Se ci sono foto orizzontali le laterali salgono e la centrale scende, così si coprono meno.
     * --tx/--ty = posizione a riposo, --atx/--aty = a ventaglio aperto (mouse sopra).
     */
    function disponi(box) {
        const W = box.clientWidth, telefono = matchMedia("(max-width: 768px)").matches;
        if (!W) return;
        const base = telefono ? W * 0.43 : Math.min(215, W * 0.4);
        const carte = [...box.querySelectorAll(".polaroid")].map(el => {
            const img = el.querySelector("img"), r = img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : 0.8;
            const w = Math.min(W * 0.56, base * Math.sqrt(r / 0.8));
            el.style.width = w + "px";
            el.style.setProperty("--r", r);
            return { el, w, r, h: el.offsetHeight };
        });
        const n = carte.length, centro = n === 3 ? carte[1] : null, largo = carte.some(c => c.r > 1);
        let meta = 0;
        carte.forEach((c, i) => {
            const lato = n === 1 || c === centro ? 0 : i ? 1 : -1, wc = centro ? centro.w : 0, limite = (W - c.w) / 2;
            const tx = lato * Math.min(limite, wc / 2 + c.w * (centro ? 0 : 0.46)), atx = lato * Math.min(limite, wc / 2 + c.w * (centro ? 0.38 : 0.52));
            const ty = !centro || !largo ? 0 : c === centro ? c.h * 0.2 : -c.h * 0.36, aty = ty * 1.45;
            Object.entries({ tx, ty, atx, aty }).forEach(([k, v]) => c.el.style.setProperty("--" + k, v.toFixed(1) + "px"));
            c.el.style.setProperty("--giro", lato * (largo ? 5 : 9) + "deg");
            meta = Math.max(meta, c.h / 2 + Math.abs(telefono ? ty : aty));
        });
        box.style.height = meta * 2 + 50 + "px";
    }

    /** Le foto di una passione: dal database, altrimenti le copie in img/passioni/. */
    async function caricaFoto(box) {
        const id = box.dataset.id, base = (window.FIREBASE_CONFIG?.databaseURL || "").replace(/\/$/, "");
        let foto = {};
        try {
            const res = base && await fetch(`${base}/passioni_foto/${encodeURIComponent(id)}.json`);
            if (res && res.ok) foto = await res.json() || {};
        } catch (e) { /* restano le copie del sito */ }
        box.querySelectorAll(".polaroid").forEach(b => {
            const k = b.dataset.foto, img = b.querySelector("img");
            img.onload = () => { img.hidden = false; disponi(box); };
            img.onerror = () => { b.querySelector(".polaroid-foto").textContent = "📸 Foto in arrivo"; b.disabled = true; };
            img.src = /^data:image\//.test(foto[k] || "") ? foto[k] : `img/passioni/${encodeURIComponent(id)}-${k}.jpg`;
        });
    }

    async function avvia() {
        const box = $("passioni");
        let elenco = [];
        try { elenco = (await Dati.carica("passioni")).elenco; } catch (e) { /* messaggio sotto */ }
        elenco = elenco.filter(p => p.titolo && !p.nascosta).sort((a, b) => (a.ordine || 99) - (b.ordine || 99));
        if (!elenco.length) { box.innerHTML = `<section class="blocco"><div class="contenitore"><p class="sottotitolo">Sto preparando questa pagina: torna a trovarmi presto.</p></div></section>`; return; }
        box.innerHTML = elenco.map(capitolo).join("");

        const vedi = new IntersectionObserver(voci => voci.forEach(v => {
            if (!v.isIntersecting) return;
            vedi.unobserve(v.target);
            if (v.target.matches(".compare")) v.target.classList.add("visto"); else caricaFoto(v.target);
        }), { rootMargin: "120px" });
        box.querySelectorAll(".compare, .ventaglio[data-id]").forEach(e => vedi.observe(e));

        const misura = new ResizeObserver(voci => voci.forEach(v => disponi(v.target)));
        box.querySelectorAll(".ventaglio[data-id]").forEach(v => misura.observe(v));

        const grande = $("foto-grande");
        let colMouse = false;
        grande.addEventListener("close", () => { if (colMouse) document.activeElement?.blur(); });   // niente bordo giallo sulla foto
        box.addEventListener("click", (e) => {
            const b = e.target.closest("button.polaroid"), img = b?.querySelector("img");
            if (!img || img.hidden) return;
            $("foto-grande-img").src = img.src;
            $("foto-grande-img").alt = img.alt;
            $("foto-grande-nome").textContent = b.querySelector(".polaroid-nome").textContent;
            colMouse = e.detail > 0;
            grande.showModal();
        });
        grande.addEventListener("click", (e) => { if (e.target === grande || e.target.closest(".btn-icona")) grande.close(); });
        // Come nei trekking: scoraggia il "Salva immagine", non lo impedisce. Per quello c'è la firma.
        ["contextmenu", "dragstart"].forEach(t => document.addEventListener(t, (e) => {
            if (e.target.closest?.(".polaroid, .foto-grande")) e.preventDefault();
        }));
    }
    if (!window.PAGINA_IN_PAUSA) avvia();
})();
