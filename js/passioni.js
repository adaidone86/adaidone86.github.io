/**
 * PASSIONI.JS - Pagina "Altre passioni" (tanto-altro.html): un capitolo per passione, con tre foto a ventaglio.
 * Si aggiungono e modificano dalla pagina admin, scheda "🔥 Passioni" (js/admin-passioni.js). Nel database:
 *   passioni/<id>      = { titolo, emoji, motto, testo, fatti: [..], ordine, nascosta,
 *                          foto: { f1: { c: true, didascalia }, f2, f3 } }   c = la foto c'è
 *   passioni_foto/<id> = { f1: "data:image/jpeg;base64,…", f2, f3 }   a parte, così si scaricano solo quando servono
 * Le foto affiancate in fondo, con la frase che esce al passaggio del mouse, stanno insieme alle passioni ma con tipo: "scheda":
 *   passioni/<id>      = { tipo: "scheda", titolo (solo un nome), motto (la frase), ordine, nascosta, foto: { f1: { c: true, x, y, w, h } } }
 *   x, y, w, h = parte della foto che si vede, da 0 a 1 (la foto resta intera; le schede hanno tutte la stessa misura)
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
        if (!foto.length) return `<div class="ventaglio"><div class="polaroid vuota"><span class="polaroid-carta"><span class="polaroid-foto">📸 Foto in arrivo</span></span></div></div>`;
        return `<div class="ventaglio" data-id="${esc(p.id)}">` + foto.map((k, i) => {
            const f = p.foto[k], nome = f.didascalia || p.titolo;
            return `<button type="button" class="polaroid" data-foto="${k}" aria-label="Ingrandisci la foto: ${esc(nome)}">
                <span class="polaroid-carta"><span class="polaroid-foto"><img alt="${esc(nome)}" hidden></span>
                <span class="polaroid-nome">${esc(f.didascalia)}</span></span>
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
     * --tx/--ty = posizione.
     */
    function disponi(box) {
        const W = box.clientWidth, telefono = matchMedia("(max-width: 768px)").matches;
        if (!W) return;
        const base = telefono ? W * 0.48 : Math.min(290, W * 0.42);
        const carte = [...box.querySelectorAll(".polaroid")].map(el => {
            const img = el.querySelector("img"), r = img && img.naturalWidth ? img.naturalWidth / img.naturalHeight : 0.8;
            const w = Math.min(W * 0.6, base * Math.sqrt(r / 0.8));
            el.style.width = w + "px";
            el.style.setProperty("--r", r);
            return { el, w, r, h: el.offsetHeight };
        });
        const n = carte.length, centro = n === 3 ? carte[1] : null, largo = carte.some(c => c.r > 1);
        let meta = 0;
        carte.forEach((c, i) => {
            const lato = n === 1 || c === centro ? 0 : i ? 1 : -1, wc = centro ? centro.w : 0, limite = (W - c.w) / 2;
            const tx = lato * Math.min(limite, wc / 2 + c.w * (centro ? 0 : 0.46));
            const ty = !centro || !largo ? 0 : c === centro ? c.h * 0.2 : -c.h * 0.36;
            Object.entries({ tx, ty }).forEach(([k, v]) => c.el.style.setProperty("--" + k, v.toFixed(1) + "px"));
            c.el.style.setProperty("--giro", lato * (largo ? 5 : 9) + "deg");
            meta = Math.max(meta, c.h / 2 + Math.abs(ty));
        });
        box.style.height = meta * 2 + 50 + "px";
    }

    /**
     * Mouse su una polaroid: la carta sfila verso il suo lato, passa davanti e torna al suo posto; quando il mouse esce fa il contrario.
     * Si muove solo .polaroid-carta: il pulsante sta fermo, così il mouse non "perde" la foto mentre sfila.
     */
    function sfila(el, davanti) {
        if (el.style.visibility === "hidden") return;   // è quella aperta in grande
        const carta = el.querySelector(".polaroid-carta"), x = parseFloat(el.style.getPropertyValue("--tx")) || 0;
        const lato = Math.abs(x) < 1 ? 0 : Math.sign(x), fermo = matchMedia("(prefers-reduced-motion: reduce)").matches;
        const gira = lato && davanti !== el.classList.contains("davanti");   // no se il mouse esce prima che sia passata davanti
        const durata = fermo ? 0 : gira ? 640 : 260;
        const fine = davanti ? "scale(1.06)" : "none", ora = getComputedStyle(carta).transform;
        clearTimeout(el.attesa);
        carta.getAnimations().forEach(a => a.cancel());
        carta.style.transform = fine;
        const sfilata = { transform: `translateX(${lato * 40}%) scale(1.03)`, offset: 0.45, easing: "ease-in-out" };
        carta.animate([{ transform: ora, easing: "ease-in-out" }, ...(gira ? [sfilata] : []), { transform: fine }], { duration: durata });
        el.attesa = setTimeout(() => el.classList.toggle("davanti", davanti), gira ? durata * 0.45 : 0);
    }

    /** Le foto di una passione: dal database, altrimenti le copie in img/passioni/. Restituisce (f1|f2|f3) => indirizzo. */
    async function leggiFoto(id) {
        const base = (window.FIREBASE_CONFIG?.databaseURL || "").replace(/\/$/, "");
        let foto = {};
        try {
            const res = base && await fetch(`${base}/passioni_foto/${encodeURIComponent(id)}.json`);
            if (res && res.ok) foto = await res.json() || {};
        } catch (e) { /* restano le copie del sito */ }
        return (k) => /^data:image\//.test(foto[k] || "") ? foto[k] : `img/passioni/${encodeURIComponent(id)}-${k}.jpg`;
    }

    async function caricaFoto(box) {
        const indirizzo = await leggiFoto(box.dataset.id);
        box.querySelectorAll(".polaroid").forEach(b => {
            const k = b.dataset.foto, img = b.querySelector("img");
            img.onload = () => { img.hidden = false; disponi(box); };
            img.onerror = () => { b.querySelector(".polaroid-foto").textContent = "📸 Foto in arrivo"; b.disabled = true; };
            img.src = indirizzo(k);
        });
    }

    /** Le foto affiancate sotto la striscia gialla "E la prossima?": tutte della stessa misura, la frase esce al passaggio del mouse. */
    function mostraSchede(elenco) {
        const box = $("schede"), n = (elenco = elenco.filter(p => p.foto?.f1?.c && p.motto)).length;
        box.hidden = !n;
        // Si vede solo il ritaglio scelto nell'admin; senza, la parte centrale
        const ritaglio = ({ x, y, w, h }) => w && h ? `class="ritagliata" style="width: ${100 / w}%; height: ${100 / h}%; left: ${-100 * x / w}%; top: ${-100 * y / h}%; transform-origin: ${100 * (x + w / 2)}% ${100 * (y + h / 2)}%"` : "";
        box.innerHTML = `<div class="schede-nastro">` + elenco.map(p => `<button type="button" class="scheda-foto" data-id="${esc(p.id)}" aria-label="${esc(p.titolo)}: ${esc(p.motto)}">
            <img alt="" hidden ${ritaglio(Object.fromEntries("xywh".split("").map(k => [k, Number(p.foto.f1[k]) || 0])))}><span class="scheda-frase"><span>${esc(p.motto)}</span></span>
        </button>`).join("") + `</div>`;
        // Più di sei: il nastro scorre verso sinistra senza fine. La seconda copia, identica, entra mentre esce la prima
        const nastro = box.querySelector(".schede-nastro");
        if (n > 6) {
            box.classList.add("scorre");
            nastro.style.setProperty("--durata", n * 5 + "s");
            [...nastro.children].forEach(s => {
                const copia = s.cloneNode(true);
                copia.tabIndex = -1;
                copia.setAttribute("aria-hidden", "true");
                nastro.append(copia);
            });
        }
        const vedi = new IntersectionObserver(([v]) => {
            if (!v.isIntersecting) return;
            vedi.disconnect();
            elenco.forEach(async p => {
                const src = (await leggiFoto(p.id))("f1");
                nastro.querySelectorAll(`[data-id="${CSS.escape(p.id)}"]`).forEach(s => {
                    const img = s.querySelector("img");
                    img.onload = () => { img.hidden = false; };
                    img.onerror = () => s.remove();
                    img.src = src;
                });
            });
        }, { rootMargin: "300px" });
        vedi.observe(box);
        // Col mouse basta passarci sopra (css); col dito la frase esce e rientra toccando
        box.addEventListener("click", (e) => {
            const s = e.target.closest(".scheda-foto");
            if (!s || (e.detail && matchMedia("(hover: hover)").matches)) return;
            box.querySelectorAll(".aperta").forEach(x => { if (x !== s) x.classList.remove("aperta"); });
            s.classList.toggle("aperta");
        });
    }

    async function avvia() {
        const box = $("passioni");
        let elenco = [];
        try { elenco = (await Dati.carica("passioni")).elenco; } catch (e) { /* messaggio sotto */ }
        elenco = elenco.filter(p => p.titolo && !p.nascosta).sort((a, b) => (a.ordine || 99) - (b.ordine || 99));
        mostraSchede(elenco.filter(p => p.tipo === "scheda"));
        elenco = elenco.filter(p => p.tipo !== "scheda");
        if (!elenco.length) { box.innerHTML = `<section class="blocco"><div class="contenitore"><p class="sottotitolo">Sto preparando questa pagina: torna a trovarmi presto.</p></div></section>`; return; }
        box.innerHTML = elenco.map(capitolo).join("");

        const vedi = new IntersectionObserver(voci => voci.forEach(v => {
            if (!v.isIntersecting) return;
            vedi.unobserve(v.target);
            if (v.target.matches(".compare")) v.target.classList.add("visto"); else caricaFoto(v.target);
        }), { rootMargin: "120px" });
        box.querySelectorAll(".compare, .ventaglio[data-id]").forEach(e => vedi.observe(e));

        if (matchMedia("(hover: hover)").matches) box.querySelectorAll(".ventaglio[data-id] .polaroid").forEach(el => {
            el.addEventListener("mouseenter", () => sfila(el, true));
            el.addEventListener("mouseleave", () => sfila(el, false));
        });
        const misura = new ResizeObserver(voci => voci.forEach(v => disponi(v.target)));
        box.querySelectorAll(".ventaglio[data-id]").forEach(v => misura.observe(v));

        // Foto grande: la polaroid cliccata si stacca dal ventaglio e viene avanti con una giravolta
        // a caso (su, giù, destra o sinistra, mai due volte di fila la stessa); alla chiusura torna al suo posto girando al contrario
        const grande = $("foto-grande"), fermo = matchMedia("(prefers-reduced-motion: reduce)");
        let carta = null, colMouse = false, inMoto = false, giravolta = [0, 360];   // gradi: [su/giù, destra/sinistra]
        const GIRAVOLTE = [[360, 0], [-360, 0], [0, 360], [0, -360]];
        function muovi(avanti) {
            const foglio = carta.querySelector(".polaroid-carta"), r = foglio.getBoundingClientRect(), g = grande.getBoundingClientRect();   // il centro è giusto anche se la carta è inclinata
            const x = r.left + r.width / 2 - g.left - g.width / 2, y = r.top + r.height / 2 - g.top - g.height / 2;
            const giro = getComputedStyle(carta).getPropertyValue("--giro").trim() || "0deg";
            const m = new DOMMatrix(getComputedStyle(foglio).transform), ora = Math.hypot(m.a, m.b);   // col mouse sopra è già un po' più grande
            const posa = (x, y, scala, giro, gx, gy) => ({ transform: `perspective(1800px) translate(${x}px, ${y}px) scale(${scala}) rotate(${giro}) rotateX(${gx}deg) rotateY(${gy}deg)` });
            const posti = [posa(x, y, ora * carta.offsetWidth / grande.offsetWidth, giro, 0, 0), posa(0, 0, 1, "0deg", ...giravolta)];
            return grande.animate(avanti ? posti : posti.reverse(),
                { duration: fermo.matches ? 0 : avanti ? 1150 : 750, easing: "cubic-bezier(0.4, 0.1, 0.25, 1)", fill: avanti ? "none" : "forwards" });
        }
        async function chiudi() {
            if (inMoto || !grande.open) return;
            inMoto = true;
            grande.classList.add("chiude");   // lo sfondo scuro svanisce insieme
            const a = muovi(false);
            await a.finished.catch(() => {});
            grande.close();
            riordina();
        }
        // In qualunque modo si chiuda (anche dal browser, con Esc premuto due volte) la polaroid ricompare
        function riordina() {
            if (grande.open) return;
            grande.getAnimations().forEach(a => a.cancel());
            grande.classList.remove("chiude");
            if (carta?.style.visibility === "hidden") {
                const el = carta;
                el.style.visibility = "";
                // È tornata davanti a tutte: un attimo, poi se il mouse non è lì sfila e si rimette al suo posto
                clearTimeout(el.attesa);
                el.attesa = setTimeout(() => { if (!(matchMedia("(hover: hover)").matches && el.matches(":hover"))) sfila(el, false); }, 220);
            }
            if (colMouse) document.activeElement?.blur();   // niente bordo giallo sulla foto
            inMoto = false;
        }
        grande.addEventListener("close", riordina);
        box.addEventListener("click", async (e) => {
            const b = e.target.closest("button.polaroid"), img = b?.querySelector("img");
            if (!img || img.hidden || inMoto || grande.open) return;
            inMoto = true;
            carta = b;
            colMouse = e.detail > 0;
            const altre = GIRAVOLTE.filter(g => g !== giravolta);
            giravolta = altre[Math.floor(Math.random() * altre.length)];
            const foto = $("foto-grande-img");
            foto.src = img.src;
            foto.alt = img.alt;
            $("foto-grande-nome").textContent = b.querySelector(".polaroid-nome").textContent;
            await foto.decode().catch(() => {});
            grande.showModal();
            const a = muovi(true), foglio = carta.querySelector(".polaroid-carta");
            carta.style.visibility = "hidden";
            clearTimeout(carta.attesa);   // alla chiusura deve atterrare davanti alle altre
            foglio.getAnimations().forEach(x => x.cancel());
            foglio.style.transform = "scale(1.06)";
            carta.classList.add("davanti");
            await a.finished.catch(() => {});
            inMoto = false;
        });
        grande.addEventListener("click", chiudi);   // un clic ovunque
        grande.addEventListener("cancel", (e) => { if (!inMoto) { e.preventDefault(); chiudi(); } });   // Esc: a metà giravolta chiude subito
        // Come nei trekking: scoraggia il "Salva immagine", non lo impedisce. Per quello c'è la firma.
        ["contextmenu", "dragstart"].forEach(t => document.addEventListener(t, (e) => {
            if (e.target.closest?.(".polaroid, .foto-grande, .scheda-foto")) e.preventDefault();
        }));
    }
    if (!window.PAGINA_IN_PAUSA) avvia();
})();
