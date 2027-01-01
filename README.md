# antoninodaidone

STRUTTURA DELLE CARTELLE
  *.html, css/, js/, dati/, fonts/   nella cartella principale: la versione attuale del sito   <- si lavora qui
  img/         immagini e foto, COMUNI alle due versioni (non duplicate)
  v1/          la versione 1.0.0 com'era prima del rinnovo (archivio, da NON modificare)
  versione/    note di rilascio, un file per versione
  py/          script per foto e vinili;  firebase/  regole del database
Nei dati (JSON e database) i percorsi delle immagini si scrivono dalla radice: "img/trekking/…".
----------------------------------------------------------------------------------------------------------------------------------

STILE E PARTI COMUNI DELLA VERSIONE 2
Tutte le pagine hanno lo stesso stile (restyling): barra in alto, testata con la moneta, sezioni, footer.
- Barra in alto, testata della pagina, popup della citazione, finestrella dei contatti e footer sono scritti UNA volta in js/layout.js.
  Ogni pagina indica solo cosa cambia, con attributi sul <body>, e richiama layout.js subito dopo:
    <body data-pagina="trekking"
          data-etichetta="🍌 Il lato libero"
          data-titolo="Trekking"
          data-sottotitolo="Sentieri, vette e natura: il mio diario di cammino."
          data-retro="img/trekking/copertina.webp"
          data-retro-alt="Antonino in cammino">
    <script src="js/layout.js"></script>
  data-pagina    = index, lavoro, trekking, vinili, setteh, bacheca, tanto-altro (accende la voce giusta del menu;
                   con "index" non c'è la testata: la Home ha la sua apertura)
  data-retro     = immagine su cui gira la moneta della testata (parte da quella della pagina precedente)
  (le virgolette " dentro gli attributi vanno scritte &quot;)
- Stile comune: css/desktop/base.css (colori, caratteri, barra, testata, pulsanti, schede, footer, popup)
  + un CSS per pagina: home.css, trekking.css, escursione.css (pagina della singola uscita), vinili.css,
  progetti.css (Setteh, Bacheca e Altre passioni). La pagina Lavoro usa solo base.css. Tutti esistono anche in css/mobile/.
- Classi utili già pronte in base.css: blocco / blocco stretto / bianco (sezioni), titolo-sezione,
  testo (+ capolettera), due-colonne, griglia-2/3/4, scheda, riquadro-giallo, etichette, linea-tempo,
  btn btn-serio / btn-banana / btn-chiaro, compare (compare in dissolvenza scorrendo).
- Menu "Tempo libero" e "Invenzioni": per aggiungere una pagina basta una riga in TEMPO_LIBERO o INVENZIONI in js/layout.js.
- Link social ed email: solo in js/layout.js. Versione nel footer: js/versione.js.
- Popup: Modal.open(el) / Modal.close(el) (in layout.js): dissolvenza, Esc, clic sullo sfondo.
- Home: testi in index.html, comportamento in js/home.js (moneta, numeri e citazioni dai dati).
- Vinili (js/script-vinile.js): i dischi stanno in un mobile da negozio, in piedi uno dietro l'altro, e si
  sfogliano con rotellina, trascinamento o frecce. Tirando SU il disco davanti (o con "Guardalo da
  vicino") il disco si solleva al centro e si gira col mouse/dito per vedere il retro: se il vinile ha il
  campo "retro" (immagine del retro della copertina) si vede quella, altrimenti un retro disegnato con
  titolo e tracklist. Il retro si aggiunge dalla pagina admin ("Retro della copertina"),
  oppure con una foto tua (vedi sotto). Un clic sul disco sollevato apre il giradischi.
- Vinili, foto fatte da te: python py/foto-vinili.py. Le foto si mettono in ..\foto-vinili\<cartella> con nomi fissi
  (retro, disco-1a, disco-1b, disco-2a…, interno, extra-<nome>, fronte, logo); lo script le rimpicciolisce, le copia in
  img/vinile/<cartella> e scrive dati/vinili/foto.json, da cui il sito sa quali ci sono. Le istruzioni sono in cima allo script.
- Vinili, "Sul mio piatto": a ogni clic la carta gira in una direzione a caso e pesca un disco (initPiatto in
  js/script-vinile.js). Mostra il logo dell'artista, se c'è, altrimenti il nome; a destra la
  canzone, una linea e il testo, con la traduzione sotto ogni riga. «… e …» li aggiunge la carta.
  Originale in grassetto, italiano in corsivo, anche da soli; se mancano entrambi: "Testo in arrivo…".
  Loghi: da Wikimedia Commons, TheAudioDB e raccolte di loghi; i crediti di quelli CC BY-SA sono in fondo a vinili.html (.crediti-loghi).
  Si scrive tutto nell'admin, scheda Canzoni (js/admin-canzoni.js, si salva da sola): una o più canzoni per disco,
  campo "canzoni" = [{ titolo, testo, traduzione, nascosta }]. Escono solo le canzoni
  con "Usa nella carta", mescolate; i dischi senza canzone non escono, e se non ce n'è nessuna la carta gira e torna alla frase iniziale.
- Vinili, scelta di disco e lato: sotto la scena c'è un pulsante per ogni disco (se sono più di uno) e uno per lato.
  Si possono usare in ogni momento: scegliLato() alza la puntina, cambia o gira il disco e rimette tutto com'era.
- Vinili doppi e cofanetti: i dischi si contano dalla colonna "Disco" della tracklist, o dal campo "Quanti dischi"
  dell'admin. "Tipo di copertina" (singola, apribile, cofanetto) cambia lo spessore e l'etichetta sul sito.
  Cliccando il disco davanti si apre la scheda col
  giradischi, che è un piccolo gioco: clic sulla copertina (il disco esce a metà), lo trascini fuori
  (va in primo piano: qui si gira lato A / lato B, col pulsante o cliccando il disco), lo trascini sul
  piatto, accendi col pulsante ⏻ sul giradischi (il disco gira), trascini il braccio sul disco
  (compaiono le canzoni), clic su una canzone (la puntina scende sulla traccia e parte l'anteprima).
  Tutto si fa anche al contrario: puntina a riposo, spegni, disco via dal piatto, sulla copertina
  (torna a metà), clic sulla copertina (rientra) e "Rimettilo nella cesta". Con la puntina sul disco il disco non si toglie. "Salta" va dritto alle canzoni.
  Lo stato del gioco è nell'oggetto `gioco` (parte 4 di script-vinile.js); le misure della scena
  (760x380) sono nelle costanti lì accanto e in vinili.css: se si sposta qualcosa vanno cambiate insieme.
  Le misure della scena (760x380) sono nelle costanti in cima alla parte 4 di script-vinile.js
  e in vinili.css: se si sposta qualcosa nella scena vanno cambiate insieme. Non usa più Swiper.
- Trekking: i numeri in fondo (uscite, km, salita, giorni) si calcolano da soli dal campo "Km / dislivello", senza le uscite in programma.
- Trekking: cliccando una card sulla cartina si apre escursione.html?id=<chiave dell'uscita> (js/escursione.js):
  racconto, poi le foto come polaroid collegate da una traccia che si disegna scorrendo, con un omino 🥾.
  Nei viaggi ogni giorno è una tappa sul percorso. Si vedono al massimo 12 foto (6 per giorno nei
  viaggi): MAX_FOTO e MAX_FOTO_GIORNO in js/escursione.js. Cliccando una polaroid si apre la foto grande.
  La chiave è quella del database; per le uscite lette dai file è titolo+data (Dati.idTrek in dati.js).
- Sul telefono il menu diventa il pulsante ☰ (prima versione del telefono, da rifinire).
----------------------------------------------------------------------------------------------------------------------------------

VERSIONI
A ogni commit la versione aumenta di uno nell'ultimo numero (2.0.0 -> 2.0.1 -> 2.0.2 …):
  1. in js/versione.js aumentare VERSIONE_SITO e scrivere la data in AGGIORNATO_IL (si vedono nel footer)
  2. creare il file versione/<numero> (es. versione/2.0.2, senza estensione)
     con dentro tutte le modifiche di quel commit
versione/1.0.0 = il sito com'era online prima del rinnovo; versione/2.0.0 = il sito rifatto;
dalla 2.0.1 in poi un file per ogni commit.

Le due versioni sono DUE SITI SEPARATI che raccontano le stesse cose in modo diverso:
- versione 2 (attuale, creata a dicembre 2026, nella cartella principale): adaidone86.github.io/
- v1/ (aprile 2026 - dicembre 2026, archivio da NON modificare): solo dall'indirizzo adaidone86.github.io/v1/
- nessuna delle due ha link verso l'altra (niente interruttore): chi è in una non vede l'altra
- le immagini usate solo dalla v1 stanno in v1/img/; le altre sono in comune, nella cartella img/ (../img/): per questo nella galleria della v1
  le foto sono le .webp nuove, perché le .jpg originali non sono più nel sito
- la v1 ha il suo CV (v1/dati/lavoro/CV.pdf) e i suoi dati (v1/dati/)
- uniche modifiche fatte alla copia v1: percorsi delle immagini, foto .webp, data di dismissione
  nel footer ("Aprile 2026 - Dicembre 2026") e noindex per i motori di ricerca
----------------------------------------------------------------------------------------------------------------------------------

FIREBASE: VINILI, TREKKING, PASSIONI E CITAZIONI DAL DATABASE
Con Firebase collegato, vinili, trekking, passioni e citazioni si aggiungono e modificano dalla pagina
admin.html (anche dal telefono): appena salvi, il sito li mostra, senza commit.
Se Firebase non risponde (o in js/firebase-config.js c'è null) il sito usa la copia in dati/backup.json.

Messa in funzione (una volta sola):
  1. console.firebase.google.com -> Crea un progetto (Analytics e Gemini si possono disattivare)
  2. Icona </> (Web) -> registra l'app (senza Firebase Hosting) -> copia il blocco firebaseConfig
     e incollalo in js/firebase-config.js al posto di  window.FIREBASE_CONFIG = null;
  3. Build -> Realtime Database -> Crea database -> posizione Belgio (europe-west1) -> modalità bloccata
  4. Realtime Database -> Regole: incolla il contenuto di firebase/database.rules.json -> Pubblica
  5. Build -> Authentication -> Inizia -> attiva Email/Password -> scheda Users -> Aggiungi utente (il tuo)
     e copia il suo "UID utente"
  6. Realtime Database -> Dati: aggiungi il nodo  admins  con dentro  <il tuo UID> = true
     (solo chi è in admins può scrivere; tutti possono leggere vinili, trekking e citazioni)
  7. Apri admin.html, accedi, scheda "Backup": ripristina vinili, trekking, passioni e citazioni
     (copia nel database i dati di dati/backup.json)

Da sapere:
- Le foto dei trekking restano file del sito (si scelgono con py/scegli-foto.py, poi commit):
  cartella e numero di foto si sistemano da soli.
- Per i vinili la copertina è un indirizzo: "Compila da iTunes" la trova da solo
  (insieme ad anno, genere e tracklist); in alternativa img/vinile/<cartella>/cover.jpg.
- Nel database "km/dislivello" si chiama "km_dislivello" (Firebase non accetta la / nei nomi): il sito legge entrambi.
- Se le regole vengono cambiate nella console, ricopiale in firebase/database.rules.json.
----------------------------------------------------------------------------------------------------------------------------------

CSS: DESKTOP E TELEFONO SEPARATI
Ogni foglio di stile esiste in due versioni con lo stesso nome:
  css/desktop/<file>.css   usato solo sopra i 768px di larghezza
  css/mobile/<file>.css    usato solo fino a 768px
Le pagine li richiamano in coppia, e il browser applica solo quello della larghezza giusta:
  <link rel="stylesheet" href="css/desktop/header.css" media="not all and (max-width: 768px)">
  <link rel="stylesheet" href="css/mobile/header.css"  media="(max-width: 768px)">
- Una modifica in css/desktop/ non cambia il telefono, e viceversa.
- Un CSS nuovo va creato in tutte e due le cartelle e richiamato con la coppia di link.
- Nei file desktop restano le regole per finestre "strette ma non telefono" (es. max-width 900px o 1100px).
----------------------------------------------------------------------------------------------------------------------------------

BACKUP DEL DATABASE (dati/backup.json)
Prima di un commit, se hai cambiato qualcosa dalla pagina admin:
  python py/backup.py      (non serve se hai appena usato py/scegli-foto.py: lo fa da solo)
Legge vinili, trekking, passioni e citazioni da Firebase e riscrive dati/backup.json (se una lettura fallisce non tocca nulla).
Senza Python: pagina admin -> Backup -> Scarica backup, e metti il file in dati/ al posto di quello vecchio.
- Il sito lo usa come riserva se Firebase non risponde; dalla pagina admin si può anche ripristinare.
- Formato, per portarlo in un altro database:
    { "creato": "data e ora", "vinili": { "<chiave>": { ... } }, "trekking": { ... }, "citazioni": { ... } }
- Visite e amministratori non ci sono: il file è pubblico, come tutto il sito.
----------------------------------------------------------------------------------------------------------------------------------

FOTO DEI TREKKING (ottimizzate)
Nel sito NON ci sono più le foto originali: ci sono
  <cartella_foto>/N.webp       foto grande (lato lungo 1600 px)
  <cartella_foto>/mini/N.webp  miniatura della striscia (320 px)
Gli originali sono in C:\Users\adaid\git\PERSONALE\SITO\foto-originali\trekking (fuori dal sito, non su git).
PUBBLICARE UN TREKKING (dal PC)
  1. metti le foto in Desktop/Personale/Foto/Trekking, in una cartella che comincia con la data (2025-03-08 - ...)
  2. python py/scegli-foto.py   (si apre http://localhost:8790)
     Se l'uscita è nuova la trovi in fondo, sotto "Non ancora sul sito": "Crea l'uscita nella pagina admin" apre
     l'admin con titolo e date già scritti; aggiungi luogo e descrizioni, Salva, e torna alla pagina delle foto.
  3. clicca le foto (12 per uscita, 6 al giorno nei viaggi), mettile in ordine e premi "Prepara per il sito".
     "Vedi la pagina sul sito" mostra il risultato in locale.
  4. commit
Lo strumento fa da solo: riduce e numera le foto, toglie i dati nascosti (posizione GPS), scrive quante sono in
dati/trekking/foto.json, aggiorna dati/backup.json. L'archivio viene solo letto.
  Le scelte restano in ../scelte-foto.json; le foto messe a mano che vengono sostituite vanno in ../foto-tolte.
  La cartella delle foto la crea l'admin dal titolo. Il vecchio campo numero_foto del database non si usa più
  (vale solo se foto.json non si carica).
A MANO, per un nuovo trekking:
  1. copia le foto in img/trekking/<nuova-cartella>
  2. python py/rinomina.py img/trekking/<nuova-cartella>     (diventano 1.jpg, 2.jpg, ...; se ci sono già foto
                                                              ottimizzate continua dal numero successivo)
  3. python py/ottimizza-foto.py                              (crea webp + miniature, sposta gli originali nel backup)
  La cartella è quella scritta nel database (cartella_foto): la mostra dati/backup.json
Per aggiungere foto a un trekking già pubblicato i passi sono gli stessi, nella stessa cartella.
La firma sulle foto la mettono da soli scegli-foto.py e ottimizza-foto.py (testo e forza: FIRMA e FORZA_FIRMA in
ottimizza-foto.py). Le foto con "-WA" nel nome (WhatsApp) scelte con scegli-foto.py hanno la firma senza ©.
Foto con altre persone riconoscibili: solo se hanno detto di sì (lo promette anche privacy.html).
ottimizza-foto.py non sovrascrive mai una foto esistente: se un numero è già usato la lascia dov'è e lo segnala.
Numerazione sempre da 1 e senza buchi: se manca la foto 1 la pagina considera vuota tutta la cartella.
Serve Pillow:  pip install pillow
----------------------------------------------------------------------------------------------------------------------------------

VINILI
I vinili si aggiungono e modificano dalla pagina admin. Gli info.json li usa solo la versione 1 e stanno in v1/img/vinile/.
py/vinile.py NON sovrascrive gli info.json esistenti (SOVRASCRIVI_JSON = False).
----------------------------------------------------------------------------------------------------------------------------------

CARTINA 3D DEI TREKKING (js/cartina.js)
- Una regione diventa arancione da sola quando ha almeno un'uscita fatta; a righe se ha solo uscite in programma.
- Posizione di un'uscita: campi Latitudine e Longitudine nella pagina admin; se vuoti vale dati/trekking/coordinate.json
  (chiave dell'uscita: [latitudine, longitudine]). Senza posizione l'uscita compare solo come pulsante accanto alla cartina.
- I confini sono in dati/trekking/regioni.json, creato da py/cartina-regioni.py (dati ISTAT via openpolis, CC BY:
  la fonte scritta sotto la cartina va lasciata).
- Spagna e Portogallo hanno una cartina loro (spagna.json e portogallo.json, da geoBoundaries: CC BY 4.0 e ODbL 1.0, anche
  qui la fonte va lasciata). Per una nazione nuova servono i suoi confini: si aggiunge a NAZIONI in py/cartina-regioni.py
  e in js/cartina.js. Finché manca, l'uscita ha un pulsante che apre direttamente la sua pagina.

PAGINA TREKKING
Di seguito le icone da poter usare per la pagina trekking:
# ---------------------------------------------------------#
# || Attività      ||  Codice da mettere in "Icona"       ||
# ---------------------------------------------------------#
Montagna                fa-mountain
Vulcani / Fuoco         fa-fire-flame-curved (Ottima per l'Etna)
Mappa                   fa-map-location-dot
Albero / Bosco          fa-tree
Zaino                   fa-briefcase (o fa-bag-shopping se non hai il pack Pro)
Neve / Ghiaccio         fa-snowflake
Impronte                fa-shoe-prints
Bussola                 fa-compass
Tenda / Campeggio       fa-tent
Mare                    fa-water
Foglia / Natura         fa-leaf / fa-seedling
Indicazioni             fa-map-signs
----------------------------------------------------------------------------------------------------------------------------------
I trekking si aggiungono e modificano dalla pagina admin (admin.html), non a mano nei file JSON:
dati/backup.json viene riscritto da py/backup.py.
Ricordo che il campo:
"stato": può avere i seguenti valori:
"c" = completato
"w" = work in progress
"p" = programmato
      (se la data è passata e le foto sono nel sito, js/dati.js lo tratta da solo come completato)

------------------------------------------------------------------------------------------------------------------------
------------------------------------------------------------------------------------------------------------------------
------------------------------------------------------------------------------------------------------------------------
PAGINA VINILI
I vinili si aggiungono dalla pagina admin: "Compila da iTunes" trova da solo copertina, anno, genere e canzoni.
Le anteprime audio vengono cercate su iTunes al momento del clic. Se per un brano ne vuoi una precisa, nella console
di Firebase aggiungi al brano il campo "audio" con il link: la pagina admin non lo mostra, ma non lo cancella.

// URL di esempio per il satellite (Esri è ottimo perché non richiede API key immediate)
private satelliteUrl: string =
'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}';
// Layer per le VIE (quello che stai usando ora)
private roadsUrl: string =
'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/%7Bz%7D/%7By%7D/%7Bx%7D';

// Layer per CITTA' e CONFINI
private placesUrl: string =
'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/%7Bz%7D/%7By%7D/%7Bx%7D';

----------------------------------------------------------------------------------------------------------------------------------

ALTRE PASSIONI (tanto-altro.html, js/passioni.js)
- Tutto si fa dalla pagina admin, scheda "🔥 Passioni" (js/admin-passioni.js), anche dal telefono: testi, etichette, posizione,
  "Nascondi dal sito" e le tre foto del ventaglio. Online subito, senza commit.
- Le foto vengono rimpicciolite (1000 px) e firmate nel browser, poi salvate nel database in passioni_foto/<chiave>/f1, f2, f3,
  separate dai testi: la pagina le scarica solo quando servono.
- py/backup.py ne salva una copia in img/passioni/ (riserva se Firebase non risponde).
- Foto affiancate sotto "E la prossima?": stessa scheda dell'admin, secondo elenco a sinistra, "Nuova". La frase esce col mouse;
  nel database stanno in passioni/ con tipo: "scheda" (la foto è f1, x, y, w, h la parte che si vede, scelta con la cornice). Senza foto, lo spazio non compare.
  Su PC se ne vedono sei; da sette in su scorrono da sole verso sinistra e si fermano col mouse sopra.
- Una passione nascosta non compare nella pagina, ma resta nel database, che è leggibile da tutti.

PAGINE IN PAUSA
- In js/layout.js, elenchi TEMPO_LIBERO e INVENZIONI: "inPausa: true" spegne una pagina (menu e scheda della Home grigi, indirizzo
  diretto che rimanda alla Home). Per riaccenderla togliere inPausa: il resto torna com'era da solo.
- Per vederla mentre è spenta, sul PC: aggiungere ?anteprima all'indirizzo (es. bacheca.html?anteprima).

VISITE (contatore senza cookie)
- js/visite.js, incluso in tutte le pagine pubbliche della versione 2: a ogni pagina vista scrive un record nel nodo
  "visite" del Realtime Database (API REST, niente SDK). Salva pagina, provenienza, dispositivo, browser, sistema,
  lingua, fuso orario; eventi senza questi dettagli: cv (download), contatto, durata.
  NON salva IP e NON scrive nulla nel browser (né cookie né sessionStorage): le pagine di una stessa persona non
  sono collegabili. Se un giorno si rimette un codice visitatore, serve rivedere privacy.html e forse il consenso.
- "Visita" = pagina aperta arrivando da fuori (provenienza diversa da "interna").
- Non conta: localhost (per provarlo aggiungere ?traccia=1) e il browser da cui si entra nella pagina admin (localStorage "visite-escludi").
- Le pagine in pausa passano alla Home il sito di provenienza con ?rif=, che visite.js legge e toglie dall'indirizzo.
- Link marcati: ?da=linkedin (profilo LinkedIn), ?da=cv (curriculum) -> riconosciuti di sicuro.
- Admin, scheda "📊 Visite" (js/admin-visite.js): riepilogo, visite per giorno, segnali di interesse, classifiche,
  ultime visite. A ogni accesso cancella da sola le registrazioni più vecchie di 90 giorni: entrare almeno una volta
  al mese, perché la pagina Privacy lo promette.
- Caratteri e icone stanno in fonts/ (niente Google Fonts né Cloudflare). Se si aggiunge un servizio esterno,
  va scritto in privacy.html.
- Regole: nodo "visite" in firebase/database.rules.json (chiunque aggiunge, solo l'admin legge e cancella).

