document.addEventListener("DOMContentLoaded", () => {
    const frontImg = document.querySelector('.profile-flip-card .front');
    const container = document.querySelector('.profile-flip-container');

    // Recupera l'ultima immagine dal localStorage
    // (v1 archiviata: chiave diversa da quella della versione 2, che ha le sue immagini)
    let lastImage = localStorage.getItem('lastProfileImageV1');

    if (lastImage && frontImg) {
        // Applichiamo subito l'immagine precedente
        frontImg.src = lastImage;

        // Rendiamo visibile solo dopo un micro-ritardo per essere sicuri che il browser l'abbia caricata
        setTimeout(() => {
            container.classList.add('flip-ready');
        }, 50);
    } else if (container) {
        // Se è la prima volta, rendiamo visibile quella di default
        container.classList.add('flip-ready');
    }

    // SALVATAGGIO: Salviamo sempre l'immagine "finale" (quella back)
    const currentBackImg = document.querySelector('.profile-flip-card .back');
    const indexImg = document.querySelector('.main-header .profile-img:not(.back)');

    if (currentBackImg) {
        localStorage.setItem('lastProfileImageV1', currentBackImg.getAttribute('src'));
    } else if (indexImg) {
        localStorage.setItem('lastProfileImageV1', indexImg.getAttribute('src'));
    }
});