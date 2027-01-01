/**
 * ADMIN-VISITE.JS - Scheda "📊 Visite" della pagina admin.
 * Legge il nodo "visite" del database (lo scrive js/visite.js sulle pagine del sito)
 * e mostra: riepilogo, visite per giorno, segnali di interesse per il lavoro, provenienza, pagine,
 * dispositivi, browser, sistemi, fuso orario, lingue e gli ultimi ingressi.
 *
 * Per la privacy le pagine di una stessa persona NON sono collegate tra loro (nessun codice visitatore):
 * una "visita" è un ingresso, cioè una pagina aperta arrivando da fuori (provenienza diversa da "interna").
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
    const NOMI_PAGINE = { index: "Home", lavoro: "Lavoro", trekking: "Trekking", vinili: "Vinili", setteh: "Gioco del Setteh", bacheca: "Bacheca", "tanto-altro": "Altre passioni", privacy: "Privacy" };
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

    const ingresso = (r) => r.e === "vista" && r.f !== "interna";

    // Segnali di interesse per il lavoro: ognuno è un fatto a sé, non il percorso di una persona
    function segnale(r) {
        if (r.e === "cv") return "⬇️ Ha scaricato il CV";
        if (r.e === "contatto") return `✉️ Ha cliccato ${r.x || "un contatto"}`;
        if (ingresso(r) && daLinkedIn(r.f)) return "🔗 Arriva da LinkedIn";
        if (ingresso(r) && /^da:cv/.test(r.f || "")) return "📄 Arriva dal link nel CV";
        return "";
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
        const conteggi = new Map(conta(visite, r => chiaveGiorno(r.t)));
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

    const quando = (r) => `<td>${esc(fmtData(r.t))} <small>${esc(fmtOra(r.t))}</small></td>`;

    function disegna(lista, giorni = 30) {
        lista = lista.filter(r => r && r.t && r.p).sort((a, b) => b.t - a.t);
        const viste = lista.filter(r => r.e === "vista");
        const visite = viste.filter(ingresso);
        const segnali = lista.filter(segnale);
        const durate = lista.filter(r => r.e === "durata" && r.n > 0).map(r => Number(r.n));
        const media = durate.length ? Math.round(durate.reduce((a, b) => a + b, 0) / durate.length) : 0;

        $("vis-riepilogo").innerHTML = [
            ["Visite", visite.length, "ingressi nel sito da fuori"],
            ["Pagine viste", viste.length, visite.length ? `${(viste.length / visite.length).toFixed(1)} per visita, in media` : ""],
            ["CV scaricati", lista.filter(r => r.e === "cv").length, "il segnale più forte"],
            ["Tempo medio", fmtDurata(media), "su ogni pagina"]
        ].map(([t, n, s]) => `<div class="tessera"><span>${t}</span><strong>${n}</strong><small>${s}</small></div>`).join("");

        grafico(visite, giorni);

        $("vis-recruiter").innerHTML = segnali.length
            ? `<table class="tabella-visite"><thead><tr><th>Quando</th><th>Segnale</th><th>Pagina</th></tr></thead>
               <tbody>${segnali.slice(0, 40).map(r => `<tr>${quando(r)}<td>${esc(segnale(r))}</td><td>${esc(nomePagina(r.p))}</td></tr>`).join("")}</tbody></table>`
            : `<p class="nota">Nessun segnale in questo periodo.</p>`;

        const tot = visite.length || 1;
        classifica("vis-fonti", conta(visite, r => r.f), tot, nomeFonte);
        classifica("vis-pagine", conta(viste, r => r.p), viste.length || 1, nomePagina);
        classifica("vis-dispositivi", conta(visite, r => r.d), tot, (d) => ({ pc: "💻 PC", telefono: "📱 Telefono", tablet: "📟 Tablet" }[d] || d));
        classifica("vis-browser", conta(visite, r => r.b), tot);
        classifica("vis-sistemi", conta(visite, r => r.s), tot);
        classifica("vis-fusi", conta(visite, r => r.z), tot, (z) => z.replace(/_/g, " "));
        classifica("vis-lingue", conta(visite, r => r.l), tot);

        $("vis-ultime").innerHTML = visite.length
            ? `<table class="tabella-visite"><thead><tr><th>Quando</th><th>Da dove arriva</th><th>Prima pagina</th><th>Con cosa</th><th>Zona e lingua</th></tr></thead>
               <tbody>${visite.slice(0, 40).map(r => `<tr>${quando(r)}<td>${esc(nomeFonte(r.f))}</td><td>${esc(nomePagina(r.p))}</td>
                   <td>${esc(r.d || "")} · ${esc(r.b || "")} · ${esc(r.s || "")}</td><td>${esc(r.z || "")}<br><small>${esc(r.l || "")}</small></td></tr>`).join("")}</tbody></table>`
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
