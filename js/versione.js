/**
 * Versione del sito e data dell'ultimo aggiornamento, mostrate nel footer.
 * La data di creazione ("Dicembre 2026") è in js/layout.js e non cambia.
 *
 * A ogni commit si aumenta di uno l'ultimo numero (2.0.1, 2.0.2, …):
 *   1. aumentare il numero qui sotto e scrivere la data di oggi
 *   2. creare il file versione/<numero> (es. versione/2.0.1, senza estensione)
 *      con dentro tutte le modifiche di quel rilascio
 */
const VERSIONE_SITO = "2.0.8";
const AGGIORNATO_IL = "30 dicembre 2026";

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".footer-versione").forEach(el => {
        el.textContent = `Versione ${VERSIONE_SITO} · aggiornata il ${AGGIORNATO_IL}`;
    });
});
