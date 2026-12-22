/**
 * Versione del sito, mostrata nel footer sotto "Sito creato da ...".
 *
 * A ogni commit si aumenta di uno l'ultimo numero (2.0.1, 2.0.2, …):
 *   1. aumentare il numero qui sotto
 *   2. creare il file versione/<numero> (es. versione/2.0.1, senza estensione)
 *      con dentro tutte le modifiche di quel rilascio
 */
const VERSIONE_SITO = "2.0.1";

document.addEventListener("DOMContentLoaded", () => {
    document.querySelectorAll(".footer-versione").forEach(el => {
        el.textContent = `Versione ${VERSIONE_SITO}`;
    });
});
