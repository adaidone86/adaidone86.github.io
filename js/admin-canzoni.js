/**
 * ADMIN-CANZONI.JS - Scheda "🎲 Canzoni" della pagina admin.
 * Per ogni vinile: una o più canzoni preferite, ognuna con testo originale e traduzione, da mostrare sulla
 * carta "Sul mio piatto" (pagina Vinili): escono solo quelle con la spunta. Si salva da solo nel database:
 *   vinili/<id>/canzoni = [ { titolo, testo, traduzione, nascosta }, ... ]   (nascosta: true = non usarla nella carta)
 *
 * Mostra anche il logo dell'artista, se c'è (lo prepara py/foto-vinili.py; elenco in dati/vinili/foto.json).
 *
 * AdminCanzoni.disegna(vinili, db)  -> disegna l'elenco
 */
(function () {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const lista = (x) => Array.isArray(x) ? x.filter(Boolean) : Object.values(x || {});
    // "Zulu (Live) [Remastered]" -> "Zulu"
    const pulito = (t) => String(t || "").replace(/\s*[([].*$/, "") || String(t || "");

    let dati = {}, db = null, foto = {};

    // Un logo vale per tutti i dischi dello stesso artista, come sulla carta
    function logoDi(v) {
        const x = Object.entries(dati).find(([id, a]) => a.artista === v.artista && foto[a.cartella || id]?.logo);
        return x ? `img/vinile/${encodeURIComponent(x[1].cartella || x[0])}/logo.webp` : "";
    }
    const logoHtml = (v) => {
        const logo = logoDi(v);
        return logo ? `<img class="canzone-logo" src="${esc(logo)}" alt="Logo di ${esc(v.artista)}">` : `<span class="canzone-senza">Logo mancante</span>`;
    };

    function opzioni(v, scelta = "") {
        const titoli = [...new Set(lista(v.tracklist).map(t => pulito(t.titolo)).filter(Boolean))];
        const uguale = (a, b) => a.toLowerCase() === b.toLowerCase();
        if (scelta && !titoli.some(t => uguale(t, scelta))) titoli.unshift(scelta);   // non è più nella tracklist: resta
        return `<option value="">— scegli una canzone —</option>` +
            titoli.map(t => `<option value="${esc(t)}" ${scelta && uguale(t, scelta) ? "selected" : ""}>${esc(t)}</option>`).join("");
    }

    const blocco = (v, c = {}) => `<div class="canzone${c.nascosta ? " spenta" : ""}">
            <div>
                <label><span>Canzone preferita</span><select data-campo="titolo">${opzioni(v, c.titolo)}</select></label>
                <label class="canzone-usa"><input type="checkbox" ${c.titolo || c.testo || c.traduzione ? (c.nascosta ? "" : "checked") : "disabled"}> Usa nella carta</label>
            </div>
            <label><span>Testo originale</span><textarea data-campo="testo" rows="3" maxlength="500">${esc(c.testo)}</textarea></label>
            <label><span>Traduzione</span><textarea data-campo="traduzione" rows="3" maxlength="500">${esc(c.traduzione)}</textarea></label>
            <button type="button" class="canzone-togli" title="Togli questa canzone" aria-label="Togli questa canzone">✕</button>
        </div>`;

    function conta() {
        const tutti = Object.values(dati), con = tutti.filter(v => lista(v.canzoni).length);
        const n = con.reduce((s, v) => s + lista(v.canzoni).length, 0);
        const artisti = new Map(tutti.map(v => [v.artista, v])), loghi = [...artisti.values()].filter(logoDi).length;
        const usate = con.reduce((s, v) => s + lista(v.canzoni).filter(c => !c.nascosta).length, 0);
        $("canzoni-conteggio").textContent = `Loghi: ${loghi} su ${artisti.size} artisti · ${n} ${n === 1 ? "canzone scelta" : "canzoni scelte"}, ${usate} sulla carta · ${con.length} ${con.length === 1 ? "disco" : "dischi"} su ${tutti.length}`;
    }

    async function disegna(vinili, database) {
        dati = vinili; db = database;
        try { foto = await (await fetch("dati/vinili/foto.json", { cache: "no-store" })).json(); } catch { foto = {}; }
        $("canzoni-righe").innerHTML = Object.entries(dati)
            .sort(([, a], [, b]) => String(a.artista).localeCompare(String(b.artista), "it") || String(a.album).localeCompare(String(b.album), "it"))
            .map(([id, v]) => `<li data-id="${esc(id)}">
                <span class="canzone-disco"><strong>${esc(v.artista)}</strong><small>${esc(v.album)}</small>
                    ${logoHtml(v)}
                    <span class="canzone-esito" role="status"></span></span>
                <div class="canzone-lista">
                    ${(lista(v.canzoni).length ? lista(v.canzoni) : [{}]).map(c => blocco(v, c)).join("")}
                    <button type="button" class="btn btn-piccolo canzone-altra"><i class="fa-solid fa-plus"></i> Altra canzone</button>
                </div>
            </li>`).join("");
        conta();
    }

    const attese = {};   // id del disco -> timer: si salva poco dopo l'ultima lettera, o appena si esce dal campo

    async function salva(riga) {
        const id = riga.dataset.id, v = dati[id], esito = riga.querySelector(".canzone-esito");
        clearTimeout(attese[id]);
        const dire = (testo, errore) => { esito.textContent = testo; esito.classList.toggle("errore", !!errore); };
        const testo = (canzoni) => JSON.stringify(canzoni.map(c => [c.titolo || "", c.testo || "", c.traduzione || "", !!c.nascosta]));
        const canzoni = [...riga.querySelectorAll(".canzone")].map(b => {
            const c = {};
            b.querySelectorAll("[data-campo]").forEach(x => { if (x.value.trim()) c[x.dataset.campo] = x.value.trim(); });
            // Riquadro vuoto: spunta spenta. Appena si compila, la spunta si mette da sola
            const spunta = b.querySelector(".canzone-usa input"), vuoto = !Object.keys(c).length;
            if (vuoto) spunta.checked = false; else if (spunta.disabled) spunta.checked = true;
            spunta.disabled = vuoto;
            const usa = spunta.checked;
            b.classList.toggle("spenta", !usa && !vuoto);
            if (vuoto) return null;
            if (!usa) c.nascosta = true;
            return c;
        }).filter(Boolean);
        if (testo(canzoni) === testo(lista(v.canzoni))) { dire(""); return; }
        dire("Salvo…");
        try {
            await db.ref(`vinili/${id}`).update({ canzoni: canzoni.length ? canzoni : null, aggiornato: Date.now() });
            v.canzoni = canzoni;
            dire("Salvato ✓");
            conta();
        } catch (err) { dire("Non salvato: " + (err.message || err), true); }
    }

    document.addEventListener("DOMContentLoaded", () => {
        const righe = $("canzoni-righe"), rigaDi = (e) => e.target.closest("li[data-id]");
        righe.addEventListener("change", (e) => { const r = rigaDi(e); if (r) salva(r); });
        righe.addEventListener("input", (e) => {
            const r = rigaDi(e);
            if (!r || e.target.tagName !== "TEXTAREA") return;
            clearTimeout(attese[r.dataset.id]);
            attese[r.dataset.id] = setTimeout(() => salva(r), 1200);
        });
        // Seleziona / Deseleziona tutto: cambia solo le canzoni già compilate, i riquadri vuoti non hanno la spunta
        document.querySelectorAll("[data-tutte]").forEach(btn => btn.addEventListener("click", () => {
            righe.querySelectorAll(".canzone").forEach(b => {
                if ([...b.querySelectorAll("[data-campo]")].some(x => x.value.trim())) b.querySelector(".canzone-usa input").checked = !!btn.dataset.tutte;
            });
            righe.querySelectorAll("li[data-id]").forEach(salva);
        }));
        righe.addEventListener("click", (e) => {
            const r = rigaDi(e);
            if (!r) return;
            const altra = e.target.closest(".canzone-altra"), togli = e.target.closest(".canzone-togli");
            if (altra) {
                altra.insertAdjacentHTML("beforebegin", blocco(dati[r.dataset.id]));
                altra.previousElementSibling.querySelector("select").focus();
            }
            if (togli) {
                const b = togli.closest(".canzone");
                if ([...b.querySelectorAll("textarea")].some(t => t.value.trim()) && !confirm("Togliere la canzone con il suo testo?")) return;
                b.remove();
                if (!r.querySelector(".canzone")) r.querySelector(".canzone-altra").insertAdjacentHTML("beforebegin", blocco(dati[r.dataset.id]));
                salva(r);
            }
        });
    });
    window.AdminCanzoni = { disegna };
})();
