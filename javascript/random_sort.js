function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
}

const randomSortOrders = new Map();
const originalCardOrders = new Map();

function getRandomSortCardKey(card) {
    const name = (card.getAttribute("data-name") || "").trim();
    const path = card.dataset.sortPath || "";
    if (name || path) return JSON.stringify([name, path]);
    return card.dataset.sortName || null;
}

function getRandomSortableCards(page) {
    return Array.from(page.children).filter(card => {
        return !card.matches('[data-no-random="true"], [data-no-favorite="true"], .forge-prompt-sets-add-card');
    });
}

function rememberRandomSortOrder(page, cards) {
    if (!page.id) {
        return;
    }

    const order = cards.map(getRandomSortCardKey).filter(Boolean);
    if (order.length) {
        randomSortOrders.set(page.id, order);
    }
}

function applyRandomSortOrder(page, savedOrder = randomSortOrders.get(page.id)) {
    if (!savedOrder) {
        return;
    }

    const cards = getRandomSortableCards(page);
    // Keep every DOM node, including cards with identical names and paths.
    const buckets = new Map();
    for (const card of cards) {
        const key = getRandomSortCardKey(card);
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(card);
    }
    const orderedCards = [];
    const used = new Set();
    for (const key of savedOrder) {
        const card = buckets.get(key)?.shift();
        if (card) {
            orderedCards.push(card);
            used.add(card);
        }
    }
    for (const card of cards) {
        if (!used.has(card)) orderedCards.push(card);
    }

    if (orderedCards.every((card, index) => card === cards[index])) {
        return;
    }

    orderedCards.forEach(card => page.appendChild(card));
}

function applyAllRandomSortOrders() {
    gradioApp().querySelectorAll('.extra-network-cards').forEach(applyRandomSortOrder);
}

function clearRandomSortOrderForControl(control) {
    const controls = control.closest('[id$="_controls"]');
    if (!controls) {
        return;
    }

    const pageId = controls.id.replace(/_controls$/, "_cards");
    randomSortOrders.delete(pageId);
    originalCardOrders.delete(pageId);
    controls.querySelector(".random-lora-sort-btn")?.setAttribute("aria-pressed", "false");
}

function randomSortCardsInPage(page) {
    const cards = getRandomSortableCards(page);

    if (!page.id || cards.length < 2) return;
    if (!originalCardOrders.has(page.id)) {
        originalCardOrders.set(page.id, cards.map(getRandomSortCardKey));
    }
    shuffleArray(cards);

    cards.forEach(card => {
        page.appendChild(card);
    });

    rememberRandomSortOrder(page, cards);
}

function randomSortCardsForControl(control, reset = false) {
    if (!control.id) {
        return;
    }

    const pageId = control.id.replace(/_controls$/, "_cards");
    const page = gradioApp().querySelector(`#${pageId}`);
    if (!page) return;

    if (reset) {
        const original = originalCardOrders.get(pageId);
        if (!original) return;
        clearRandomSortOrderForControl(control);
        applyRandomSortOrder(page, original);
    } else {
        randomSortCardsInPage(page);
        control.querySelector(".random-lora-sort-btn")?.setAttribute("aria-pressed", String(randomSortOrders.has(pageId)));
    }
}

function createRandomSortButton() {
    gradioApp().querySelectorAll(".extra-network-control").forEach(container => {
        if (container.querySelector(":scope > .random-lora-sort-btn")) {
            return;
        }

        const button = document.createElement("button");
        button.type = "button";
        button.className = "random-lora-sort-btn";
        button.textContent = "🎲";
        button.title = "Click to shuffle. Right-click or Shift+click to restore the original order.";
        button.setAttribute("aria-pressed", String(randomSortOrders.has(container.id?.replace(/_controls$/, "_cards"))));
        button.setAttribute("aria-label", "Shuffle cards");
        button.style.marginLeft = "0px";
        button.style.padding = "6px 2px";
        button.style.borderRadius = "6px";
        button.style.fontSize = "20px";
        button.style.cursor = "pointer";
        button.onclick = event => randomSortCardsForControl(container, event.shiftKey);
        button.oncontextmenu = event => {
            event.preventDefault();
            event.stopPropagation();
            randomSortCardsForControl(container, true);
        };
        container.appendChild(button);
    });
}

onUiLoaded(() => {
    document.addEventListener("click", event => {
        const target = event.target instanceof Element ? event.target : null;
        const control = target && target.closest(".extra-network-control--sort, .extra-network-control--sort-dir");
        if (control) {
            clearRandomSortOrderForControl(control);
        }
    }, true);

    createRandomSortButton();
});

onUiUpdate(() => {
    createRandomSortButton();
    if (randomSortOrders.size) {
        applyAllRandomSortOrders();
    }
});
