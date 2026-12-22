/**
 * ADMIN-VISITE.JS - Scheda "📊 Visite" della pagina admin.
 * Legge il nodo "visite" del database (lo scrive js/visite.js sulle pagine del sito)
 * e mostra: riepilogo, visite per giorno, possibili recruiter, provenienza, pagine,
 * dispositivi, browser, sistemi, fuso orario, lingue e le ultime visite.
 *
 * AdminVisite.avvia(db)      -> collega pulsanti e carica i dati (chiamato da admin.js dopo il login)
 * AdminVisite.disegna(lista) -> disegna tutto da un elenco di record (usato anche per le prove)
 */
(function () {
    const $ = (id) => document.getElementById(id);
    const esc = (t) => String(t ?? "")
        .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
    const GIORNO = 86400000;
    const fmtData = (t) => new Date(t).toLocaleDateString("it-IT", { weekday: "short", day: "2-digit", month: "2-digit" });
    const fmtOra = (t) => new Date(t).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
    const fmtDurata = (s) => !s ? "—" : s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, "0")}s`;
    const chiaveGiorno = (t) => { const d = new Date(t); return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`; };

    let db = null;

    // Nomi leggibili
    const NOMI_PAGINE = { index: "Home", lavoro: "Lavoro", trekking: "Trekking", vinili: "Vinili", setteh: "Gioco del Setteh", bacheca: "Bacheca", privacy: "Privacy" };
    function nomePagina(p) {
        if (p.startsWith("escursione:")) return "Uscita: " + p.slice(11).replace(/-/g, " ");
        return NOMI_PAGINE[p] || p;
    }
    function nomeFonte(f) {
        if (!f) return "diretto";
        if (f.startsWith("da:")) return `link “?da=${f.slice(3)}”`;
        return f === "diretto" ? "Diretto (link salvato, scritto a mano, app)" : f;
    }
    const daLinkedIn = (f) => /linkedin/i.test(f || "");

    // Raggruppa i record per visita
    function raggruppa(lista) {
        const visite = new Map();
        for (const r of lista) {
            if (!r || !r.v || !r.t) continue;
            let v = visite.get(r.v);
            if (!v) {
                v = { id: r.v, inizio: r.t, fonte: r.f, pagine: [], viste: 0, cv: false, contatti: [], durata: 0,
                      d: r.d, b: r.b, s: r.s, l: r.l, z: r.z, w: r.w };
                visite.set(r.v, v);
            }
            if (r.t < v.inizio) { v.inizio = r.t; v.fonte = r.f; }
            if (r.e === "vista") { v.viste++; if (!v.pagine.includes(r.p)) v.pagine.push(r.p); }
            if (r.e === "cv") v.cv = true;
            if (r.e === "contatto" && r.x && !v.contatti.includes(r.x)) v.contatti.push(r.x);
            if (r.e === "durata") v.durata += Number(r.n) || 0;
        }
        return [...visite.values()].sort((a, b) => b.inizio - a.inizio);
    }

    // Quanto una visita "sembra" un recruiter: punteggio e motivi
    function indizi(v) {
        const motivi = [];
        let punti = 0;
        if (daLinkedIn(v.fonte)) { punti += 2; motivi.push("arriva da LinkedIn"); }
        if (/^da:cv/.test(v.fonte || "")) { punti += 2; motivi.push("arriva dal link nel CV"); }
        if (v.cv) { punti += 3; motivi.push("ha scaricato il CV"); }
        if (v.pagine.some(p => p === "lavoro")) { punti += 1; motivi.push("ha aperto Lavoro"); }
        if (v.contatti.length) { punti += 1; motivi.push("ha cliccato un contatto"); }
        const d = new Date(v.inizio), g = d.getDay(), h = d.getHours();
        if (g >= 1 && g <= 5 && h >= 9 && h < 19) { punti += 1; motivi.push("in orario d'ufficio"); }
        if (v.d === "pc") { punti += 1; motivi.push("da PC"); }
        if (v.durata >= 60) { punti += 1; motivi.push("è rimasto più di un minuto"); }
        return { punti, motivi };
    }

    // Classifica orizzontale (etichetta, barra, numero)
    function classifica(idCont, coppie, totale, nomeFn = (x) => x) {
        const el = $(idCont);
        if (!coppie.length) { el.innerHTML = `<p class="nota">Ancora nessun dato.</p>`; return; }
        const max = coppie[0][1];
        el.innerHTML = `<table class="classifica"><tbody>${coppie.slice(0, 10).map(([k, n]) => `
            <tr>
                <th scope="row" title="${esc(nomeFn(k))}">${esc(nomeFn(k))}</th>
                <td class="barra-cella"><span class="barra" style="width:${Math.max(3, n / max * 100)}%"></span></td>
                <td class="num">${n}<small>${Math.round(n / totale * 100)}%</small></td>
            </tr>`).join("")}</tbody></table>`;
    }
    function conta(elenco, chiave) {
        const m = new Map();
        for (const x of elenco) { const k = chiave(x) || "—"; m.set(k, (m.get(k) || 0) + 1); }
        return [...m.entries()].sort((a, b) => b[1] - a[1]);
    }

    // Grafico a colonne: visite per giorno
    function grafico(visite, giorni) {
        const el = $("vis-grafico");
        const oggi = new Date(); oggi.setHours(0, 0, 0, 0);
        const n = Math.min(giorni, 90);
        const conteggi = new Map(conta(visite, v => chiaveGiorno(v.inizio)));
        const colonne = [];
        for (let i = n - 1; i >= 0; i--) {
            const t = oggi.getTime() - i * GIORNO;
            colonne.push({ t, n: conteggi.get(chiaveGiorno(t)) || 0 });
        }
        const max = Math.max(1, ...colonne.map(c => c.n));
        el.innerHTML = `
            <div class="colonne" style="--n:${colonne.length}">
                ${colonne.map(c => `
                    <div class="colonna" tabindex="0" data-info="${esc(fmtData(c.t))}: ${c.n} ${c.n === 1 ? "visita" : "visite"}">
                        <span style="height:${c.n ? Math.max(4, c.n / max * 100) : 0}%"></span>
                    </div>`).join("")}
            </div>
            <div class="asse"><span>${esc(fmtData(colonne[0].t))}</span><span>massimo ${max} al giorno</span><span>oggi</span></div>
            <div class="suggerimento-grafico" id="vis-tip" hidden></div>`;
        const tip = $("vis-tip");
        const mostra = (col) => {
            tip.textContent = col.dataset.info;
            tip.hidden = false;
            const r = col.getBoundingClientRect(), b = el.getBoundingClientRect();
            tip.style.left = `${Math.min(b.width - 140, Math.max(0, r.left - b.left + r.width / 2 - 70))}px`;
        };
        el.querySelectorAll(".colonna").forEach(col => {
            col.addEventListener("mouseenter", () => mostra(col));
            col.addEventListener("focus", () => mostra(col));
        });
        el.querySelector(".colonne").addEventListener("mouseleave", () => { tip.hidden = true; });
    }

    function riga(v, conMotivi) {
        const { motivi } = indizi(v);
        return `<tr>
            <td>${esc(fmtData(v.inizio))} <small>${esc(fmtOra(v.inizio))}</small></td>
            <td>${esc(nomeFonte(v.fonte))}</td>
            <td>${v.pagine.map(p => esc(nomePagina(p))).join(" → ") || "—"}${v.cv ? ` <span class="etich-cv">CV ⬇</span>` : ""}</td>
            <td>${esc(v.d || "")} · ${esc(v.b || "")} · ${esc(v.s || "")}</td>
            <td>${esc(v.z || "")}<br><small>${esc(v.l || "")}</small></td>
            <td class="num">${fmtDurata(v.durata)}</td>
            ${conMotivi ? `<td><small>${esc(motivi.join(", "))}</small></td>` : ""}
        </tr>`;
    }

    function disegna(lista, giorni = 30) {
        const visite = raggruppa(lista);
        const viste = lista.filter(r => r && r.e === "vista");
        const recruiter = visite.filter(v => indizi(v).punti >= 4);

        $("vis-riepilogo").innerHTML = [
            ["Visite", visite.length, "persone diverse (una visita = una scheda del browser)"],
            ["Pagine viste", viste.length, visite.length ? `${(viste.length / visite.length).toFixed(1)} per visita` : ""],
            ["CV scaricati", visite.filter(v => v.cv).length, "il segnale più forte"],
            ["Possibili recruiter", recruiter.length, "vedi sotto perché"]
        ].map(([t, n, s]) => `<div class="tessera"><span>${t}</span><strong>${n}</strong><small>${s}</small></div>`).join("");

        grafico(visite, giorni);

        $("vis-recruiter").innerHTML = recruiter.length
            ? `<table class="tabella-visite"><thead><tr><th>Quando</th><th>Da dove arriva</th><th>Cosa ha visto</th><th>Con cosa</th><th>Zona e lingua</th><th>Tempo</th><th>Perché</th></tr></thead>
               <tbody>${recruiter.slice(0, 30).map(v => riga(v, true)).join("")}</tbody></table>`
            : `<p class="nota">Nessuna visita che somigli a un recruiter in questo periodo.</p>`;

        const tot = visite.length || 1;
        classifica("vis-fonti", conta(visite, v => v.fonte), tot, nomeFonte);
        classifica("vis-pagine", conta(viste, r => r.p), viste.length || 1, nomePagina);
        classifica("vis-dispositivi", conta(visite, v => v.d), tot, (d) => ({ pc: "💻 PC", telefono: "📱 Telefono", tablet: "📟 Tablet" }[d] || d));
        classifica("vis-browser", conta(visite, v => v.b), tot);
        classifica("vis-sistemi", conta(visite, v => v.s), tot);
        classifica("vis-fusi", conta(visite, v => v.z), tot, (z) => z.replace(/_/g, " "));
        classifica("vis-lingue", conta(visite, v => v.l), tot);

        $("vis-ultime").innerHTML = visite.length
            ? `<table class="tabella-visite"><thead><tr><th>Quando</th><th>Da dove arriva</th><th>Cosa ha visto</th><th>Con cosa</th><th>Zona e lingua</th><th>Tempo</th></tr></thead>
               <tbody>${visite.slice(0, 40).map(v => riga(v, false)).join("")}</tbody></table>`
            : `<p class="nota">Ancora nessuna visita registrata in questo periodo.</p>`;
    }

    async function carica() {
        const giorni = Number($("vis-periodo").value) || 30;
        const esito = $("vis-esito");
        esito.hidden = true;
        $("vis-aggiorna").disabled = true;
        try {
            const da = Date.now() - giorni * GIORNO;
            const snap = await db.ref("visite").orderByChild("t").startAt(da).get();
            disegna(Object.values(snap.val() || {}), giorni);
        } catch (e) {
            esito.className = "esito errore";
            esito.textContent = /permission/i.test(e.message || "")
                ? "Il database non permette di leggere le visite: incolla le regole aggiornate (firebase/database.rules.json) nella console di Firebase."
                : "Impossibile leggere le visite: " + (e.message || e);
            esito.hidden = false;
        } finally {
            $("vis-aggiorna").disabled = false;
        }
    }

    // Elimina le visite più vecchie di 90 giorni (come promesso nella pagina Privacy).
    // Parte da sola a ogni accesso all'admin (silenziosa); il pulsante fa lo stesso chiedendo conferma.
    async function pulisci(silenziosa = false) {
        const limite = Date.now() - 90 * GIORNO;
        const esito = $("vis-esito");
        try {
            const snap = await db.ref("visite").orderByChild("t").endAt(limite).get();
            const chiavi = Object.keys(snap.val() || {});
            if (!chiavi.length) { if (!silenziosa) { esito.className = "esito"; esito.textContent = "Nessuna visita più vecchia di 90 giorni."; esito.hidden = false; } return; }
            if (!silenziosa && !confirm(`Eliminare definitivamente ${chiavi.length} registrazioni più vecchie di 90 giorni? Non si possono recuperare.`)) return;
            const cancella = {};
            chiavi.forEach(k => { cancella[k] = null; });
            await db.ref("visite").update(cancella);
            if (silenziosa) return;
            esito.className = "esito ok"; esito.textContent = `Eliminate ${chiavi.length} registrazioni ✓`; esito.hidden = false;
            carica();
        } catch (e) {
            if (silenziosa) return;
            esito.className = "esito errore"; esito.textContent = "Pulizia non riuscita: " + (e.message || e); esito.hidden = false;
        }
    }

    function avvia(database) {
        db = database;
        // Le tue visite non si contano: questo browser viene escluso
        const escludi = $("vis-escludi");
        try {
            localStorage.setItem("visite-escludi", "1");
            escludi.checked = true;
        } catch (e) { escludi.disabled = true; }
        escludi.onchange = () => {
            try { escludi.checked ? localStorage.setItem("visite-escludi", "1") : localStorage.removeItem("visite-escludi"); } catch (e) { /* niente */ }
        };
        $("vis-aggiorna").onclick = carica;
        $("vis-periodo").onchange = carica;
        $("vis-pulisci").onclick = () => pulisci(false);
        pulisci(true);
    }

    window.AdminVisite = { avvia, carica, disegna };
})();
