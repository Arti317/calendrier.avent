/* =========================================
   CALENDRIER DE L'AVENT
========================================= */


/* =========================================
   ÉLÉMENTS HTML
========================================= */

const dayCards = document.querySelectorAll(".day-card");
const questionText = document.getElementById("question-text");
const countdown = document.getElementById("countdown");
const countdownLabel = document.querySelector(".countdown-label");
const revealMessage = document.getElementById("reveal-message");
const revealStatusText = document.getElementById("reveal-status-text");
const responsesSection = document.getElementById("responses");
const responsesTitle = responsesSection.querySelector("h2");
const answerInput = document.getElementById("answer-input");
const submitButton = document.getElementById("submit-answer");
const myResponse = document.getElementById("my-response");
const otherResponse = document.getElementById("other-response");

/* Message d'état sous le bouton d'envoi (créé ici) */

const answerStatus = document.createElement("p");
answerStatus.className = "answer-status";
submitButton.insertAdjacentElement("afterend", answerStatus);

function setStatus(message) {
    answerStatus.textContent = message;
}


/* =========================================
   CONFIGURATION
========================================= */

const ADVENT_MONTH = 12;
const FIRST_DAY = 1;
const LAST_DAY = 24;
const REVEAL_HOUR = 20; // heure de révélation des réponses

const ICON_LOCKED = "🔒";
const ICON_AVAILABLE = "🎁";
const ICON_OPENED = "🔓";

const STORAGE_KEY = "advent-opened-days";
const MAX_ANSWER_LENGTH = 2000;

/* ----- À REMPLIR avec les infos de ton projet Firebase ----- */

const FIREBASE_PROJECT_ID = "calendar-61ed2";
const FIREBASE_API_KEY = "AIzaSyCrrXDS44x-iylSrduDhWNzdcRpNVYf8Jw";


/* =========================================
   QUESTIONS
========================================= */

const questions = {

    1: "Quelle chanson pourrais-tu écouter en boucle sans jamais t'en lasser ?",
    2: "Quel film ou quelle série peux-tu revoir 10 fois sans te lasser ?",
    3: "Quel est ton plat préféré au monde ?",
    4: "Si tu pouvais avoir un super-pouvoir complètement inutile, lequel choisirais-tu ?",
    5: "Quel jeu (vidéo ou de société) te rend imbattable ?",
    6: "Quelle est la chose la plus drôle qui te soit arrivée récemment ?",
    7: "Si tu gagnais 1 000 000 € demain, quelle serait la première chose que tu ferais ?",
    8: "Quel est ton talent caché (ou ton talent le plus inutile) ?",
    9: "Quelle appli ne pourrais-tu absolument pas supprimer de ton téléphone ?",
    10: "Quelle est ta peur la plus ridicule ?",
    11: "Si tu pouvais dîner avec un personnage (réel ou fictif), qui choisirais-tu ?",
    12: "Quel pays ou quelle ville rêves-tu de visiter ?",
    13: "Quelle qualité te décrit le mieux, selon toi ?",
    14: "Quelle qualité apprécies-tu le plus chez un ami ?",
    15: "Si ta vie était un film, quel serait son titre et son genre ?",
    16: "Qu'est-ce que tu aimerais apprendre à faire un jour ?",
    17: "Si on partait en week-end ensemble demain, qu'est-ce qu'on ferait ?",
    18: "Quel est le dernier gros fou rire que tu as eu, et pourquoi ?",
    19: "Quel artiste ou groupe t'accompagne depuis le plus longtemps ?",
    20: "Quelle petite manie inoffensive as-tu que tout le monde trouve bizarre ?",
    21: "Si tu pouvais vivre dans l'univers d'un film, d'une série ou d'un jeu, lequel choisirais-tu ?",
    22: "Quel rêve ou projet aimerais-tu réaliser dans les 5 prochaines années ?",
    23: "Quelle est la dernière chose qui t'a fait te dire « ça, c'est une bonne journée » ?",
    24: "Quelle a été ta question préférée de ce calendrier, et pourquoi ?"

};


/* =========================================
   LIEN PERSONNEL
   Format : index.html?c=CODE_SECRET&p=a   (ou p=b)
   - c : code secret commun aux deux personnes
   - p : qui tu es (a ou b)
========================================= */

const urlParams = new URLSearchParams(window.location.search);

const pairCode = urlParams.get("c") || "";
const me = urlParams.get("p") || "";
const partner = me === "a" ? "b" : "a";

const isConfigured = FIREBASE_PROJECT_ID !== "TON_PROJECT_ID";

const hasPersonalLink =
    /^[A-Za-z0-9_-]{12,60}$/.test(pairCode) &&
    (me === "a" || me === "b");

const syncEnabled = isConfigured && hasPersonalLink;

answerInput.maxLength = MAX_ANSWER_LENGTH;


/* =========================================
   DATE (avec mode test)
   Pour tester : ajoute &date=2026-12-05 à l'adresse
   (ou &date=2026-12-05T19:59 pour tester l'heure)
========================================= */

const dateOffset = (() => {

    const param = urlParams.get("date");

    if (!param) {
        return 0;
    }

    const match = param.match(
        /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?$/
    );

    if (!match) {
        return 0;
    }

    const real = new Date();

    const fake = new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        match[4] !== undefined ? Number(match[4]) : real.getHours(),
        match[5] !== undefined ? Number(match[5]) : real.getMinutes(),
        real.getSeconds()
    );

    return fake - real;

})();

function getNow() {
    return new Date(Date.now() + dateOffset);
}


/* =========================================
   ÉTAT DU CALENDRIER
========================================= */

/* Retourne la phase : "before", "during" ou "after" */

function getAdventState(now) {

    const month = now.getMonth() + 1;
    const day = now.getDate();

    if (month === ADVENT_MONTH) {

        if (day >= FIRST_DAY && day <= LAST_DAY) {
            return { phase: "during", day: day };
        }

        return { phase: "after", day: day };

    }

    return { phase: "before", day: 0 };

}

/* Les réponses d'un jour sont visibles :
   - les jours passés : toujours
   - le jour même : à partir de 20h */

function isRevealed(day) {

    const now = getNow();
    const state = getAdventState(now);

    if (state.phase !== "during") {
        return false;
    }

    if (day < state.day) {
        return true;
    }

    return day === state.day && now.getHours() >= REVEAL_HOUR;

}


/* =========================================
   CASES OUVERTES (mémorisées dans le navigateur)
========================================= */

function loadOpenedDays() {

    try {

        const saved = JSON.parse(
            localStorage.getItem(STORAGE_KEY)
        );

        return Array.isArray(saved) ? saved : [];

    } catch (error) {

        return [];

    }

}

function saveOpenedDays() {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(openedDays)
        );

    } catch (error) {

        /* Stockage indisponible : on continue sans mémoriser */

    }

}

let openedDays = loadOpenedDays();

/* Case actuellement affichée dans la section question */

let selectedDay = null;

/* Jour affiché : la case cliquée, sinon le jour du jour */

function getShownDay() {

    const state = getAdventState(getNow());

    if (state.phase !== "during") {
        return null;
    }

    return selectedDay !== null ? selectedDay : state.day;

}


/* =========================================
   AFFICHAGE DES CASES
========================================= */

function setCardIcon(card, icon) {

    const iconElement = card.querySelector(".day-icon");

    if (iconElement) {
        iconElement.textContent = icon;
    }

}

function renderCalendar() {

    const state = getAdventState(getNow());

    dayCards.forEach((card) => {

        const day = Number(card.dataset.day);

        card.classList.remove("active", "opened", "locked");

        card.disabled = false;

        /* Hors période ou jour futur : cadenas fermé */

        if (state.phase !== "during" || day > state.day) {

            card.classList.add("locked");
            card.disabled = true;
            setCardIcon(card, ICON_LOCKED);

            return;

        }

        /* Case déjà ouverte : cadenas ouvert */

        if (openedDays.includes(day)) {

            card.classList.add("opened");
            setCardIcon(card, ICON_OPENED);

            return;

        }

        /* Case ouvrable : cadeau */

        card.classList.add("active");
        setCardIcon(card, ICON_AVAILABLE);

    });

}


/* =========================================
   AFFICHAGE DE LA QUESTION
========================================= */

function displayQuestion() {

    const state = getAdventState(getNow());

    if (state.phase === "before") {

        questionText.textContent =
            "Le calendrier sera disponible du 1er au 24 décembre 🎄";

        return;

    }

    if (state.phase === "after") {

        questionText.textContent =
            "Le calendrier est terminé, joyeux Noël ! 🎄";

        return;

    }

    questionText.textContent = questions[getShownDay()];

}


/* =========================================
   STOCKAGE PARTAGÉ (Firebase Firestore, API REST)
   Une réponse = un document : pairs/CODE/answers/JOUR_QUI
========================================= */

function answerUrl(day, who) {

    return (
        "https://firestore.googleapis.com/v1/projects/" +
        FIREBASE_PROJECT_ID +
        "/databases/(default)/documents/pairs/" +
        pairCode +
        "/answers/" +
        day + "_" + who +
        "?key=" + FIREBASE_API_KEY
    );

}

/* Retourne le texte, ou null s'il n'y a pas encore de réponse */

async function fetchAnswer(day, who) {

    const response = await fetch(answerUrl(day, who));

    if (response.status === 404) {
        return null;
    }

    if (!response.ok) {
        throw new Error("HTTP " + response.status);
    }

    const data = await response.json();

    return data.fields && data.fields.text
        ? data.fields.text.stringValue
        : null;

}

async function saveAnswer(day, text) {

    const response = await fetch(answerUrl(day, me), {

        method: "PATCH",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({
            fields: {
                text: { stringValue: text },
                updatedAt: {
                    timestampValue: new Date().toISOString()
                }
            }
        })

    });

    if (!response.ok) {
        throw new Error("HTTP " + response.status);
    }

}


/* =========================================
   AFFICHAGE DES RÉPONSES
========================================= */

const NO_ANSWER = "Réponse non disponible.";

let loadToken = 0;
let partnerAnswered = false;

async function loadResponses(fillInput) {

    const token = ++loadToken;
    const day = getShownDay();

    if (fillInput) {
        setStatus("");
    }

    if (day === null) {

        responsesTitle.textContent = "✨ Vos réponses";
        myResponse.textContent = NO_ANSWER;
        otherResponse.textContent = NO_ANSWER;

        return;

    }

    responsesTitle.textContent = `✨ Vos réponses — jour ${day}`;

    if (!syncEnabled) {

        myResponse.textContent = NO_ANSWER;
        otherResponse.textContent = NO_ANSWER;

        return;

    }

    const revealed = isRevealed(day);

    try {

        const [mine, theirs] = await Promise.all([
            fetchAnswer(day, me),
            revealed ? fetchAnswer(day, partner) : Promise.resolve(null)
        ]);

        /* Une requête plus récente a pris le relais */

        if (token !== loadToken) {
            return;
        }

        myResponse.textContent =
            mine || "Tu n'as pas encore répondu.";

        if (fillInput) {
            answerInput.value = mine || "";
        }

        partnerAnswered = Boolean(theirs);

        otherResponse.textContent = revealed
            ? (theirs || "Ton ami n'a pas encore répondu.")
            : `🔒 Disponible à ${REVEAL_HOUR}h00`;

    } catch (error) {

        if (token !== loadToken) {
            return;
        }

        myResponse.textContent = "⚠️ Impossible de charger les réponses.";
        otherResponse.textContent = "⚠️ Impossible de charger les réponses.";

    }

}


/* =========================================
   ENVOI D'UNE RÉPONSE
========================================= */

submitButton.addEventListener("click", async () => {

    if (!hasPersonalLink) {

        setStatus("🔗 Ouvre ton lien personnel pour pouvoir répondre.");

        return;

    }

    if (!isConfigured) {

        setStatus("⚠️ Le site n'est pas encore configuré (Firebase).");

        return;

    }

    const day = getShownDay();

    if (day === null) {

        setStatus("Le calendrier n'est pas encore ouvert.");

        return;

    }

    const text = answerInput.value.trim();

    if (!text) {

        setStatus("Écris ta réponse avant de l'envoyer 🙂");

        return;

    }

    submitButton.disabled = true;

    setStatus("Envoi en cours…");

    try {

        await saveAnswer(day, text);

        setStatus("✅ Réponse enregistrée !");

        await loadResponses(false);

    } catch (error) {

        setStatus("⚠️ Envoi impossible, réessaie dans un instant.");

    } finally {

        submitButton.disabled = false;

    }

});


/* =========================================
   CLIC SUR LES CASES
========================================= */

dayCards.forEach((card) => {

    card.addEventListener("click", () => {

        const day = Number(card.dataset.day);
        const state = getAdventState(getNow());

        /* Pas pendant l'Avent, ou jour futur */

        if (state.phase !== "during" || day > state.day) {
            return;
        }

        /* Ouvrir la case (et la mémoriser) */

        if (!openedDays.includes(day)) {

            openedDays.push(day);
            saveOpenedDays();

        }

        selectedDay = day;

        lastRevealKey = getRevealKey();

        renderCalendar();
        displayQuestion();
        loadResponses(true);

        document
            .querySelector(".question-section")
            .scrollIntoView({
                behavior: "smooth"
            });

    });

});


/* =========================================
   COMPTE À REBOURS
========================================= */

function pad(number) {
    return String(number).padStart(2, "0");
}

function formatDuration(milliseconds, withDays) {

    const totalSeconds = Math.max(
        0,
        Math.floor(milliseconds / 1000)
    );

    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;

    if (withDays) {

        return (
            `${days} j : ` +
            `${pad(hours)} : ` +
            `${pad(minutes)} : ` +
            `${pad(seconds)}`
        );

    }

    return (
        `${pad(Math.floor(totalSeconds / 3600))} : ` +
        `${pad(minutes)} : ` +
        `${pad(seconds)}`
    );

}

function setRevealed(isRevealedNow) {

    responsesSection.classList.toggle("revealed", isRevealedNow);

}

function updateCountdown() {

    const now = getNow();
    const state = getAdventState(now);


    /* Avant l'Avent : décompte jusqu'au 1er décembre */

    if (state.phase === "before") {

        const target = new Date(
            now.getFullYear(),
            ADVENT_MONTH - 1,
            FIRST_DAY,
            0, 0, 0, 0
        );

        countdownLabel.textContent =
            "🕐 Ouverture du calendrier dans :";

        countdown.textContent =
            formatDuration(target - now, true);

        revealMessage.textContent =
            "🔒 Ouverture le 1er décembre";

        revealStatusText.textContent =
            "🔒 Les réponses seront révélées pendant l'Avent";

        setRevealed(false);

        return;

    }


    /* Après l'Avent */

    if (state.phase === "after") {

        countdownLabel.textContent = "🎄";

        countdown.textContent = "Joyeux Noël !";

        revealMessage.textContent =
            "✨ Merci d'avoir joué !";

        revealStatusText.textContent =
            "✨ Le calendrier est terminé";

        setRevealed(true);

        return;

    }


    /* Pendant l'Avent : décompte jusqu'à l'heure de révélation */

    const target = new Date(now);

    target.setHours(REVEAL_HOUR, 0, 0, 0);

    const difference = target - now;

    countdownLabel.textContent =
        "🕐 Révélation du jour dans :";

    if (difference <= 0) {

        countdown.textContent = "00 : 00 : 00";

        revealMessage.textContent =
            "✨ Réponses disponibles !";

        revealStatusText.textContent =
            "✨ Vos réponses sont disponibles !";

        setRevealed(true);

        return;

    }

    countdown.textContent =
        formatDuration(difference, false);

    revealMessage.textContent =
        `🔒 Révélation à ${REVEAL_HOUR}h00`;

    revealStatusText.textContent =
        `🔒 Révélation à ${REVEAL_HOUR}h00`;

    setRevealed(false);

}


/* =========================================
   MISE À JOUR À CHAQUE SECONDE
========================================= */

/* Mémorise la phase/le jour pour rafraîchir
   les cases au changement de jour (minuit) */

let lastStateKey = null;

/* Mémorise le jour affiché + s'il est révélé, pour
   recharger les réponses pile à 20h00 */

let lastRevealKey = null;

let tickCount = 0;

function getRevealKey() {

    const day = getShownDay();

    return day === null ? "none" : `${day}-${isRevealed(day)}`;

}

function tick() {

    const state = getAdventState(getNow());
    const stateKey = `${state.phase}-${state.day}`;

    tickCount++;

    if (stateKey !== lastStateKey) {

        /* Nouveau jour (ou premier lancement) */

        lastStateKey = stateKey;
        selectedDay = null;
        lastRevealKey = getRevealKey();

        renderCalendar();
        displayQuestion();
        loadResponses(true);

    } else if (getRevealKey() !== lastRevealKey) {

        /* 20h00 vient de passer : on affiche les réponses */

        lastRevealKey = getRevealKey();

        loadResponses(false);

    } else if (
        tickCount % 30 === 0 &&
        syncEnabled &&
        !partnerAnswered &&
        getShownDay() !== null &&
        isRevealed(getShownDay())
    ) {

        /* Révélé mais l'ami n'a pas encore répondu :
           on revérifie toutes les 30 secondes */

        loadResponses(false);

    }

    updateCountdown();

}


/* =========================================
   LANCEMENT
========================================= */

tick();

setInterval(tick, 1000);