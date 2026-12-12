function setupNetwork(figure, effectsToggle) {
    if (!figure || !effectsToggle || figure.dataset.initialized) return;
    figure.dataset.initialized = 'true';

    const lifecycle = new AbortController();
    const { signal } = lifecycle;
    const nodes = [...figure.querySelectorAll('.ecosystem-node')];
    const decorations = [...figure.querySelectorAll('[data-domain]:not(.ecosystem-node)')];
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
    const lowPower = (navigator.deviceMemory > 0 && navigator.deviceMemory <= 2) ||
        (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 2);
    let onScreen = false;
    let pageInactive = false;
    let observer;

    function syncMotion() {
        const allowed = observer && !lowPower && !reducedMotion.matches &&
            effectsToggle.getAttribute('aria-checked') === 'true' && !effectsToggle.disabled;
        const state = !allowed ? 'off' : onScreen && !pageInactive && !document.hidden ? 'running' : 'paused';
        if (figure.dataset.motion !== state) figure.dataset.motion = state;
    }

    // A missing observer leaves the concept map static.
    try {
        observer = new IntersectionObserver(([entry]) => {
            onScreen = entry.isIntersecting && entry.intersectionRatio > 0;
            syncMotion();
        });
        observer.observe(figure.querySelector('.ecosystem-graph'));
    } catch {
        observer = undefined;
    }

    const toggleObserver = new MutationObserver(syncMotion);
    toggleObserver.observe(effectsToggle, { attributes: true, attributeFilter: ['aria-checked', 'disabled'] });
    reducedMotion.addEventListener('change', syncMotion, { signal });
    document.addEventListener('visibilitychange', syncMotion, { signal });
    window.addEventListener('pagehide', event => {
        pageInactive = true;
        syncMotion();
        if (!event.persisted) {
            observer?.disconnect();
            toggleObserver.disconnect();
            lifecycle.abort();
        }
    }, { signal });
    window.addEventListener('pageshow', () => {
        pageInactive = false;
        syncMotion();
    }, { signal });
    syncMotion();

    let selected = null;
    let hovered = null;
    let focused = null;

    function showDomain() {
        const active = hovered ?? focused ?? selected;
        if (active) figure.dataset.activeDomain = active;
        else delete figure.dataset.activeDomain;

        for (const node of nodes) {
            node.setAttribute('aria-pressed', String(node.dataset.domain === selected));
            node.classList.toggle('is-highlighted', node.dataset.domain === active);
        }
        for (const element of decorations) {
            element.classList.toggle('is-highlighted', element.dataset.domain === active);
        }
    }

    for (const node of nodes) {
        const { domain } = node.dataset;
        node.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
            hovered = domain;
            showDomain();
        }, { signal });
        node.addEventListener('focus', () => {
            hovered = null;
            focused = domain;
            showDomain();
        }, { signal });
        node.addEventListener('blur', () => {
            focused = null;
            showDomain();
        }, { signal });
        node.addEventListener('click', () => {
            hovered = null;
            selected = selected === domain ? null : domain;
            showDomain();
        }, { signal });
    }

    figure.addEventListener('pointerleave', () => {
        hovered = null;
        showDomain();
    }, { signal });
    figure.addEventListener('keydown', event => {
        if (event.key !== 'Escape') return;
        selected = hovered = focused = null;
        showDomain();
    }, { signal });
}

setupNetwork(document.querySelector('.ecosystem-map'), document.getElementById('livingCardToggle'));
