/**
 * ADMIN-PASSIONI.JS - Modulo della scheda "🔥 Passioni" della pagina admin (pagina "Altre passioni" del sito).
 * Elenco, salvataggio ed eliminazione sono quelli comuni di admin.js; qui ci sono i campi e le tre foto.
 * Le foto si caricano da qui: vengono rimpicciolite e firmate nel browser (spariscono anche posizione e dati nascosti)
 * e salvate nel database, in passioni_foto/<id>/f1, f2, f3. Campi: vedi js/passioni.js.
 */
window.AdminPassioni = (function () {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const CHIAVI = ["f1", "f2", "f3"];
    const LATO = 1000, PESO_MAX = 380000;   // pixel del lato lungo; caratteri (le regole del database ne accettano 400000)
    const FIRMA = "Antonino Daidone";

    let nuove = {};   // foto cambiate e non ancora salvate: { f1: "data:…" } oppure { f1: null } = tolta
    const ordinate = (tutte) => Object.entries(tutte || {}).sort(([, a], [, b]) => (a.ordine || 99) - (b.ordine || 99));
    const campo = (nome, html, classe = "") => `<label class="campo ${classe}"><span>${nome}</span>${html}</label>`;

    function disegna(p, tutte) {
        nuove = {};
        const altre = ordinate(tutte).filter(([id]) => id !== p.id), fatti = Object.values(p.fatti || {});
        const qui = p.id ? ordinate(tutte).findIndex(([id]) => id === p.id) : altre.length;
        const posti = [...altre.map(([, a]) => `prima di ${a.titolo}`), "per ultima"];
        return `
            <div class="griglia">
                ${campo("Titolo *", `<input id="f-titolo" value="${esc(p.titolo)}" required maxlength="60">`)}
                ${campo("Emoji", `<input id="f-emoji" value="${esc(p.emoji)}" maxlength="12" placeholder="🥊">`)}
                ${campo("Frase a effetto", `<input id="f-motto" value="${esc(p.motto)}" maxlength="120">`, "largo")}
            </div>
            ${campo("Testo (riga vuota = nuovo paragrafo)", `<textarea id="f-testo" rows="5" maxlength="2000">${esc(p.testo)}</textarea>`)}
            <div class="griglia">
                ${[0, 1, 2].map(i => campo(`Etichetta ${i + 1}`, `<input class="f-fatto" value="${esc(fatti[i])}" maxlength="60" placeholder="${i ? "" : "es. Livello: coraggioso"}">`)).join("")}
                ${campo("Posizione nella pagina", `<select id="f-posto">${posti.map((t, i) => `<option value="${i}" ${i === qui ? "selected" : ""}>${i + 1}ª, ${esc(t)}</option>`).join("")}</select>`)}
            </div>
            <label class="passione-nascondi"><input type="checkbox" id="f-nascosta" ${p.nascosta ? "checked" : ""}> Nascondi dal sito</label>
            <h3>Le tre foto del ventaglio</h3>
            <p class="nota">Quella al centro sta sempre davanti. Si vedono intere, orizzontali o verticali. Vanno online quando premi Salva.</p>
            <div class="passione-foto">${CHIAVI.map((k, i) => {
                const f = p.foto?.[k] || {};
                return `<div class="passione-una" data-foto="${k}" data-c="${f.c ? 1 : ""}">
                    <strong>${["A sinistra", "Al centro", "A destra"][i]}</strong>
                    <div class="passione-anteprima"><img alt="" hidden><span>${f.c ? "Carico…" : "Nessuna foto"}</span></div>
                    <label class="btn btn-piccolo"><i class="fa-solid fa-image"></i> Scegli foto<input type="file" accept="image/*"></label>
                    <button type="button" class="btn btn-piccolo passione-togli" ${f.c ? "" : "hidden"}>Togli</button>
                    <input class="passione-didascalia" value="${esc(f.didascalia)}" maxlength="60" placeholder="Didascalia" aria-label="Didascalia">
                </div>`;
            }).join("")}</div>`;
    }

    function mostra(box, src) {
        const img = box.querySelector("img");
        img.hidden = !src;
        if (src) img.src = src; else img.removeAttribute("src");
        box.querySelector(".passione-anteprima span").textContent = src ? "" : "Nessuna foto";
        box.querySelector(".passione-togli").hidden = !src;
        box.dataset.c = src ? "1" : "";
    }

    async function prepara(file) {
        let im;
        try { im = await createImageBitmap(file, { imageOrientation: "from-image" }); }
        catch (e) { throw new Error("Questo formato non si apre nel browser: usa una foto JPG o PNG."); }
        const scala = Math.min(1, LATO / Math.max(im.width, im.height));
        const c = document.createElement("canvas"), g = c.getContext("2d");
        const w = c.width = Math.round(im.width * scala), h = c.height = Math.round(im.height * scala);
        g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
        g.drawImage(im, 0, 0, w, h);
        // Stessa firma delle foto dei trekking (py/ottimizza-foto.py)
        const scrivi = (testo, px, chiaro, scuro) => {
            g.font = `bold ${px}px "Segoe UI", Arial, sans-serif`;
            g.lineWidth = 2; g.strokeStyle = `rgba(0,0,0,${scuro})`; g.fillStyle = `rgba(255,255,255,${chiaro})`;
            g.strokeText(testo, 0, 0); g.fillText(testo, 0, 0);
        };
        g.save(); g.translate(w / 2, h / 2); g.rotate(-24 * Math.PI / 180); g.textAlign = "center"; g.textBaseline = "middle";
        scrivi(FIRMA, Math.round(Math.min(w, h) * 0.105), 0.18, 0.09); g.restore();
        g.save(); g.translate(w * 0.985, h * 0.988); g.textAlign = "right"; g.textBaseline = "bottom";
        scrivi(`© ${FIRMA} · adaidone86.github.io`, Math.round(Math.max(w, h) * 0.017), 0.84, 0.47); g.restore();
        for (let q = 0.82; q > 0.3; q -= 0.1) {
            const src = c.toDataURL("image/jpeg", q);
            if (src.length <= PESO_MAX) return src;
        }
        throw new Error("Foto troppo pesante: provane un'altra.");
    }

    function collega(db, id, errore) {
        document.querySelectorAll(".passione-una").forEach(box => {
            const k = box.dataset.foto;
            if (box.dataset.c) db.ref(`passioni_foto/${id}/${k}`).get()
                .then(s => { if (!(k in nuove) && box.isConnected) mostra(box, s.val()); })
                .catch(() => { box.querySelector(".passione-anteprima span").textContent = "Non riesco a caricarla"; });
            box.querySelector("input[type=file]").onchange = async (e) => {
                const file = e.target.files[0];
                e.target.value = "";
                if (!file) return;
                try { nuove[k] = await prepara(file); mostra(box, nuove[k]); errore(""); }
                catch (ex) { errore(ex.message); }
            };
            box.querySelector(".passione-togli").onclick = () => { nuove[k] = null; mostra(box, ""); };
        });
    }

    function leggi() {
        const titolo = $("f-titolo").value.trim(), foto = {};
        document.querySelectorAll(".passione-una").forEach(b => {
            if (b.dataset.c) foto[b.dataset.foto] = { c: true, didascalia: b.querySelector(".passione-didascalia").value.trim() };
        });
        return {
            titolo, emoji: $("f-emoji").value.trim(), motto: $("f-motto").value.trim(), testo: $("f-testo").value.trim(),
            fatti: [...document.querySelectorAll(".f-fatto")].map(x => x.value.trim()).filter(Boolean),
            ordine: Number($("f-posto").value) + 1, nascosta: $("f-nascosta").checked || null, foto,
            _obbligatori: { Titolo: titolo }
        };
    }

    /** Le altre scritture da fare insieme alla passione: foto cambiate e posizione delle altre. */
    function insieme(id, tutte, ordine) {
        const scrivi = {};
        Object.entries(nuove).forEach(([k, src]) => { scrivi[`passioni_foto/${id}/${k}`] = src; });
        ordinate(tutte).filter(([x]) => x !== id).forEach(([x, a], i) => {
            const posto = i + 1 < ordine ? i + 1 : i + 2;
            if (a.ordine !== posto) scrivi[`passioni/${x}/ordine`] = posto;
        });
        return scrivi;
    }

    /** Dopo un ripristino dal backup: rimette nel database le foto che mancano, dalle copie in img/passioni/. */
    async function ripristinaFoto(db, passioni) {
        for (const [id, p] of Object.entries(passioni)) for (const k of CHIAVI) {
            if (!p.foto?.[k]?.c) continue;
            const ref = db.ref(`passioni_foto/${id}/${k}`);
            if ((await ref.get()).exists()) continue;
            const res = await fetch(`img/passioni/${encodeURIComponent(id)}-${k}.jpg`);
            if (!res.ok) continue;
            const blob = await res.blob();
            await ref.set(await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); }));
        }
    }

    return { disegna, collega, leggi, insieme, ripristinaFoto, salvate: () => { nuove = {}; } };
})();
