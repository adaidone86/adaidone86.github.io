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
- Barra in alto, testata della pagina, popup della citazione e footer sono scritti UNA volta in js/layout.js.
  Ogni pagina indica solo cosa cambia, con attributi sul <body>, e richiama layout.js subito dopo:
    <body data-pagina="trekking"
          data-etichetta="🍌 Il lato libero"
          data-titolo="Trekking"
          data-sottotitolo="Sentieri, vette e natura: il mio diario di cammino."
          data-retro="img/trekking/copertina.webp"
          data-retro-alt="Antonino in cammino">
    <script src="js/layout.js"></script>
  data-pagina    = index, lavoro, trekking, vinili, setteh, bacheca (accende la voce giusta del menu;
                   con "index" non c'è la testata: la Home ha la sua apertura)
  data-retro     = immagine su cui gira la moneta della testata (parte da quella della pagina precedente)
  (le virgolette " dentro gli attributi vanno scritte &quot;)
- Stile comune: css/desktop/base.css (colori, caratteri, barra, testata, pulsanti, schede, footer, popup)
  + un CSS per pagina: home.css, trekking.css, escursione.css (pagina della singola uscita), vinili.css,
  progetti.css (Setteh e Bacheca). La pagina Lavoro usa solo base.css. Tutti esistono anche in css/mobile/.
- Classi utili già pronte in base.css: blocco / blocco stretto / bianco (sezioni), titolo-sezione,
  testo (+ capolettera), due-colonne, griglia-2/3/4, scheda, riquadro-giallo, etichette, linea-tempo,
  btn btn-serio / btn-banana / btn-chiaro, compare (compare in dissolvenza scorrendo).
- Menu "Tempo libero": per aggiungere una pagina basta una riga in TEMPO_LIBERO in js/layout.js.
- Link social ed email: solo in js/layout.js. Versione nel footer: js/versione.js.
- Popup: Modal.open(el) / Modal.close(el) (in layout.js): dissolvenza, Esc, clic sullo sfondo.
- Home: testi in index.html, comportamento in js/home.js (moneta, numeri e citazioni dai dati).
- Vinili (js/script-vinile.js): i dischi stanno in una cesta di legno, in piedi uno dietro l'altro, e si
  sfogliano con rotellina, trascinamento o frecce. Tirando SU il disco davanti (o con "Guardalo da
  vicino") il disco si solleva al centro e si gira col mouse/dito per vedere il retro: se il vinile ha il
  campo "retro" (immagine del retro della copertina) si vede quella, altrimenti un retro disegnato con
  titolo e tracklist. Il retro si aggiunge dalla pagina admin ("Retro della copertina") oppure mettendo
  retro.jpg nella cartella del disco e rilanciando py/indice-vinili.py. Un clic sul disco sollevato
  apre il giradischi.
  Cliccando il disco davanti si apre la scheda col
  giradischi, che è un piccolo gioco: clic sulla copertina (il disco esce a metà), lo trascini fuori
  (va in primo piano: qui si gira lato A / lato B, col pulsante o cliccando il disco), lo trascini sul
  piatto, accendi col pulsante ⏻ sul giradischi (il disco gira), trascini il braccio sul disco
  (compaiono le canzoni), clic su una canzone (la puntina scende sulla traccia e parte l'anteprima).
  Tutto si fa anche al contrario: puntina a riposo, spegni, disco via dal piatto, sulla copertina
  (torna a metà), clic sulla copertina (rientra) e "Rimettilo nella cesta". Col disco sul piatto il
  lato non si cambia; con la puntina sul disco il disco non si toglie. "Salta" va dritto alle canzoni.
  Lo stato del gioco è nell'oggetto `gioco` (parte 4 di script-vinile.js); le misure della scena
  (760x380) sono nelle costanti lì accanto e in vinili.css: se si sposta qualcosa vanno cambiate insieme.
  Le misure della scena (760x380) sono nelle costanti in cima alla parte 4 di script-vinile.js
  e in vinili.css: se si sposta qualcosa nella scena vanno cambiate insieme. Non usa più Swiper.
- Trekking: cliccando una card si apre escursione.html?id=<chiave dell'uscita> (js/escursione.js):
  racconto, poi le foto come polaroid collegate da una traccia che si disegna scorrendo, con un omino 🥾.
  Nei viaggi ogni giorno è una tappa sul percorso. Si vedono le prime 20 foto (8 per giorno nei viaggi):
  le altre col pulsante "Altre N foto". Cliccando una polaroid si apre la foto grande.
  La chiave è quella del database; per le uscite lette dai file è titolo+data (Dati.idTrek in dati.js).
- Sul telefono il menu diventa il pulsante ☰ (prima versione del telefono, da rifinire).
----------------------------------------------------------------------------------------------------------------------------------

VERSIONI
A ogni commit la versione aumenta di uno nell'ultimo numero (2.0.0 -> 2.0.1 -> 2.0.2 …):
  1. in js/versione.js aumentare VERSIONE_SITO (è il numero mostrato nel footer)
  2. creare il file versione/<numero> (es. versione/2.0.2, senza estensione)
     con dentro tutte le modifiche di quel commit
versione/1.0.0 = il sito com'era online prima del rinnovo; versione/2.0.0 = il sito rifatto;
dalla 2.0.1 in poi un file per ogni commit.

Le due versioni sono DUE SITI SEPARATI che raccontano le stesse cose in modo diverso:
- versione 2 (attuale, creata a dicembre 2026, nella cartella principale): adaidone86.github.io/
- v1/ (aprile 2026 - dicembre 2026, archivio da NON modificare): solo dall'indirizzo adaidone86.github.io/v1/
- nessuna delle due ha link verso l'altra (niente interruttore): chi è in una non vede l'altra
- in comune hanno solo le immagini della cartella img/ (../img/): per questo nella galleria della v1
  le foto sono le .webp nuove, perché le .jpg originali non sono più nel sito
- la v1 ha il suo CV (v1/dati/lavoro/CV.pdf) e i suoi dati (v1/dati/)
- uniche modifiche fatte alla copia v1: percorsi delle immagini, foto .webp, data di dismissione
  nel footer ("Aprile 2026 - Dicembre 2026") e noindex per i motori di ricerca
----------------------------------------------------------------------------------------------------------------------------------

FIREBASE: VINILI, TREKKING E CITAZIONI DAL DATABASE
Con Firebase collegato, vinili, trekking e citazioni si aggiungono e modificano dalla pagina
admin.html (anche dal telefono): appena salvi, il sito li mostra, senza commit.
Senza Firebase (js/firebase-config.js con null) il sito usa i file JSON in dati/, come prima.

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
  7. Apri admin.html, accedi, scheda "Importa / Backup": importa vinili, trekking e citazioni
     (copia nel database i dati attuali dei file JSON)

Da sapere:
- Le foto dei trekking restano file del sito (cartella + py/rinomina.py + py/ottimizza-foto.py + commit):
  dalla pagina admin si indicano solo cartella e numero di foto.
- Per i vinili la copertina è un indirizzo: "Compila da iTunes" la trova da solo
  (insieme ad anno, genere e tracklist); in alternativa img/vinile/<cartella>/cover.jpg.
- Nel database "km/dislivello" si chiama "km_dislivello" (Firebase non accetta la / nei nomi): il sito legge entrambi.
- Dopo l'importazione i file dati/*.json restano come riserva, ma non vengono più aggiornati:
  per una copia aggiornata usa "Scarica backup" nella pagina admin.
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

FOTO DEI TREKKING (ottimizzate)
Nel sito NON ci sono più le foto originali: ci sono
  <cartella_foto>/N.webp       foto grande (lato lungo 1600 px)
  <cartella_foto>/mini/N.webp  miniatura della striscia (320 px)
Gli originali sono in C:\Users\adaid\git\PERSONALE\SITO\foto-originali\trekking (fuori dal sito, non su git).
Per un nuovo trekking:
  1. copia le foto in img/trekking/<nuova-cartella>
  2. python py/rinomina.py img/trekking/<nuova-cartella>     (diventano 1.jpg, 2.jpg, ...)
  3. python py/ottimizza-foto.py                              (crea webp + miniature, sposta gli originali nel backup)
  4. nel JSON: "cartella_foto": "img/trekking/<nuova-cartella>", "numero_foto": quante sono
Serve Pillow:  pip install pillow
----------------------------------------------------------------------------------------------------------------------------------

VINILI
La pagina legge un solo file: dati/vinili/vinili.json (non chiede più nulla alle API di GitHub).
Dopo aver aggiunto o modificato un vinile (img/vinile/<cartella>/info.json + cover.jpg):
  python py/indice-vinili.py
py/vinile.py ora NON sovrascrive gli info.json esistenti (SOVRASCRIVI_JSON = False) e alla fine
rigenera da solo vinili.json.
----------------------------------------------------------------------------------------------------------------------------------

PAGINA TREKKING
Di seguito le icone da poter usare per la pagina trekking:
# ---------------------------------------------------------#
# || Attività      ||  Codice da mettere nel JSON (icona)  ||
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
Il Json deve essere così composto.
Se Trekking giornaliero:
{
"tipo": "giornaliero",
"stato": "c",
"titolo": "Mare, trekking e nuove amicizie",
"luogo": "Scarlino",
"data": "25/04/2026",
"km/dislivello": "11km / 350m",
"descrizione_breve": "Anello da Scarlino a Cala Violina: profumi di macchia mediterranea, mare blu e sabbia finissima",
"descrizione": "...",
"icona": "fa-map-location-dot",
"guida_nome": "Filippo Bianchi",
"guida_foto": "img/trekking/escursionisti/wemeet.png",
"guida_sito": "https://www.meetup.com/it-it/wemeet-toscana/",
"cartella_foto": "img/trekking/scarlino",
"numero_foto": 1
}


Se invece è un viaggio Trekking:
{
"tipo": "viaggio",
"stato": "c",
"titolo": "Sicilia: la perla nera del mediterraneo tra trekking, capperi e dammusi",
"luogo": "Pantelleria",
"date": {
"da": "07/05/2026",
"al": "10/05/2026"
},
"tappe": [
{
"giorno": "07/05/2026",
"km/dislivello": "8.5km/50m",
"descrizione_tappa": "Lago di Venere e Punta Spadillo - Trekking di benvenuto alla scoperta dell’incantevole costa nord Dati tecnici: Lunghezza: 8,5 km - Dislivello: +50 m/-300 m - Difficoltà: poco impegnativo.",
"cartella_foto": "img/trekking/pantelleria/g01",
"numero_foto": 1
},
{
"giorno": "08/05/2026",
"km/dislivello": "11km/500m",
"descrizione_tappa": "Piana di Ghirlanda - Un’immersione nel paesaggio pantesco, tra dammusi, capperi e passito Dati Tecnici: Lunghezza: 11 km - Dislivello: +300 m/-400 - Difficoltà: mediamente impegnativo.",
"cartella_foto": "img/trekking/pantelleria/g02",
"numero_foto": 1
},
{
"giorno": "09/05/2026",
"km/dislivello": "12km/650m",
"descrizione_tappa": "Montagna Grande - Trekking nel cuore dell’Isola, tra verdi crateri spenti e surreali fumarole attive Dati Tecnici: Lunghezza: 12 km - Dislivello: +650 m - Difficoltà: mediamente  impegnativo.",
"cartella_foto": "img/trekking/pantelleria/g03",
"numero_foto": 1
},
{
"giorno": "10/05/2026",
"km/dislivello": "0km/0m",
"descrizione_tappa": "Testimonianze del passato di un’isola straordinaria - sito archeologico del Sesi.",
"cartella_foto": "img/trekking/pantelleria/g04",
"numero_foto": 1
}
],
"descrizione_breve": "Pantelleria: tra laghi, dammusi e sapori UNESCO, un viaggio unico nella natura selvaggia della Perla Nera",
"descrizione": "Pantelleria è un'isola unica, sospesa tra influenze tunisine e siciliane, resa straordinaria dalla sua posizione che ha favorito un mix eccezionale di elementi naturali e culturali. La visita al Parco Nazionale dell'isola, il primo e unico in Sicilia, offre un’immersione totale in questo paesaggio esotico e affascinante: dal Lago di Venere all'Arco dell'Elefante, dai boschi di Montagna Grande alle vedute sconfinanti sul mare. Tra crateri spenti, piane fumaroliche e scogliere imponenti, Pantelleria rivela il suo carattere autentico, con i tipici dammusi, i muretti a secco e i giardini panteschi. In questa terra apparentemente ostile, nascono eccellenze gastronomiche come il cappero e il passito, riconosciute come patrimonio UNESCO. Un viaggio che unisce natura e sapori intensi, svelando il fascino della “Perla Nera” del Mediterraneo.",
"icona": "fa-compass",
"guida_nome": "Giacomo Criscenti",
"guida_foto": "img/trekking/escursionisti/itinerrando.png",
"guida_sito": "https://www.itinarrando.com/"
}
------------------------------------------------------------------------------------------------------------------------
Ricordo che il campo:
"stato": può avere i seguenti valori:
"c" = completato
"w" = work in progress
"p" = programmato

------------------------------------------------------------------------------------------------------------------------
------------------------------------------------------------------------------------------------------------------------
------------------------------------------------------------------------------------------------------------------------
PAGINA VINILI
Aggiungere Manualmente traccia audio sul json:
{
    "artista": "Jackson 5",
    "album": "ABC",
    "anno": "1970",
    "genere": "R&B/Soul",
    "descrizione": "L'energia contagiosa di un giovanissimo Michael Jackson.",
    "video": "https://www.youtube.com/watch?v=gjWbaCLq6L4&list=PL2720135626C6DF05",
    "tracklist": [
        {
        "disco": 1,
        "lato": "A",
        "n": 1,
        "titolo": "The Love You Save",
        "audio": "https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/d3/cc/ad/d3ccadba-3063-760d-73bb-eb8887432eb0/mzaf_12878611304078062054.plus.aac.p.m4a"
        },
        
        ......
    
    ]
}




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

PAGINE IN PAUSA
- In js/layout.js, elenco TEMPO_LIBERO: "inPausa: true" spegne una pagina (menu e scheda della Home grigi, indirizzo
  diretto che rimanda alla Home). Per riaccenderla togliere inPausa: il resto torna com'era da solo.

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

