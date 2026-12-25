// Run from the repository root with Playwright and Chromium installed.
// Start `python -m http.server 8765`, or pass EQAI_GATEWAY_URL for the deployed preview.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { chromium } = require('playwright');

const url = process.env.EQAI_GATEWAY_URL || 'http://127.0.0.1:8765/';
const screenshots = process.env.EQAI_SCREENSHOT_DIR;
const widths = [320, 375, 390, 768, 960, 961, 1024, 1440, 1920];
const languages = {
    ko: ['생태계', '실무', '지식', '지능', '연구', '학습', '협력'],
    en: ['Ecosystem', 'Work', 'Knowledge', 'Intelligence', 'Research', 'Learning', 'Network'],
    ja: ['エコシステム', '実務', '知識', '知能', '研究', '学習', '連携']
};
const effectsLabels = {
    ko: '3D 및 동적 그래픽 효과',
    en: '3D and animated graphics',
    ja: '3D・アニメーション効果'
};
const targets = [
    'https://ecosystem.moip.ai.kr/',
    'https://github.com/teamprotofelix/EQAI_Ecosystem'
];

function sectionUrl(query = '', fragment = '') {
    const address = new URL(url);
    address.search = query;
    address.hash = fragment;
    return address.href;
}

async function openPage(browser, options = {}, init) {
    const context = await browser.newContext(options);
    if (init) await context.addInitScript(init);
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    return { context, page, errors };
}

async function motion(page, state) {
    await page.waitForFunction(expected => {
        const figure = document.querySelector('.ecosystem-map');
        const animatedParts = [
            getComputedStyle(figure.querySelector('.ecosystem-particle')),
            getComputedStyle(figure.querySelector('.ecosystem-hub'), '::before'),
            getComputedStyle(figure.querySelector('.ecosystem-node'), '::before')
        ];
        return figure.dataset.motion === expected && animatedParts.every(style => {
            if (expected === 'off') return style.animationName === 'none';
            return style.animationName !== 'none' && style.animationPlayState === expected;
        });
    }, state, { polling: 50 });
}

async function checkLayout(page, width, lang) {
    const nav = page.locator('#siteNav');
    const menu = page.locator('#navToggle');
    const navLink = page.locator('#navLinks a[href="#ecosystem"]');
    const nodes = page.locator('.ecosystem-node');
    assert.deepEqual(await nodes.allInnerTexts(), languages[lang].slice(1));
    assert.equal(await page.locator('#livingCardToggle').getAttribute('aria-label'), effectsLabels[lang]);
    assert.equal(await page.locator('#tech + #ecosystem + #partners').count(), 1);
    if (await menu.isVisible()) await menu.click();
    assert.equal(await navLink.innerText(), languages[lang][0]);
    const navigation = await nav.evaluate(element => {
        const header = element.getBoundingClientRect();
        const links = [...element.querySelectorAll('.nav-links a')].map(link => link.getBoundingClientRect());
        const actions = element.querySelector('.nav-actions').getBoundingClientRect();
        const brand = element.querySelector('.nav-brand').getBoundingClientRect();
        const toggle = element.querySelector('.nav-toggle').getBoundingClientRect();
        const list = element.querySelector('.nav-links').getBoundingClientRect();
        return {
            controlsFit: actions.right <= header.right && brand.left >= header.left &&
                (toggle.width ? brand.right <= toggle.left && toggle.right <= actions.left : brand.right <= list.left && list.right <= actions.left),
            linksFit: links.every(link => link.left >= header.left && link.right <= header.right &&
                (toggle.width ? link.top >= header.bottom : link.top >= header.top && link.bottom <= header.bottom)),
            singleRow: toggle.width > 0 || links.every(link => Math.abs(link.y - links[0].y) < 1)
        };
    });
    assert.ok(Object.values(navigation).every(Boolean), JSON.stringify({ width, lang, navigation }));

    await navLink.click();
    assert.equal(new URL(page.url()).hash, '#ecosystem');
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    await page.waitForFunction(() => {
        const section = document.querySelector('#ecosystem').getBoundingClientRect();
        const nav = document.querySelector('#siteNav').getBoundingClientRect();
        return section.top >= nav.bottom - 1 && section.top < nav.bottom + 55;
    });

    const layout = await page.locator('#ecosystem').evaluate(section => {
        const graph = section.querySelector('.ecosystem-graph').getBoundingClientRect();
        const actionLinks = [...section.querySelectorAll('.ecosystem-actions a')];
        const labels = [...section.querySelectorAll('.ecosystem-node')].map(node =>
            [...node.children].find(label => label.getClientRects().length).getBoundingClientRect()
        );
        const graphsFit = labels.every(label => label.left >= graph.left && label.right <= graph.right &&
            label.top >= graph.top && label.bottom <= graph.bottom);
        const labelsApart = labels.every((a, index) => labels.slice(index + 1).every(b =>
            a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top
        ));
        return {
            noHorizontalScroll: document.documentElement.scrollWidth <= innerWidth,
            graphsFit,
            labelsApart,
            touchTargets: actionLinks.every(link => link.getBoundingClientRect().height >= 44) &&
                [...section.querySelectorAll('.ecosystem-node')].every(node => node.getBoundingClientRect().height >= 44)
        };
    });
    assert.ok(Object.values(layout).every(Boolean), JSON.stringify({ width, lang, layout }));
}

async function checkLinks(page) {
    for (const area of ['.ecosystem-actions', '.ecosystem-footer-links']) {
        const links = page.locator(`${area} a`);
        assert.equal(await links.count(), targets.length);
        for (const [index, target] of targets.entries()) {
            const link = links.nth(index);
            assert.equal(await link.getAttribute('href'), target);
            assert.equal(await link.getAttribute('target'), '_blank');
            const rel = (await link.getAttribute('rel')).split(/\s+/);
            assert.ok(rel.includes('noopener') && rel.includes('noreferrer'));
        }
    }
}

async function checkInteraction(browser) {
    const { context, page, errors } = await openPage(browser, { viewport: { width: 1440, height: 920 } });
    try {
        await page.goto(sectionUrl('lang=en&theme=dark'), { waitUntil: 'domcontentloaded' });
        await motion(page, 'paused');
        await page.locator('#navLinks a[href="#ecosystem"]').click();
        await motion(page, 'running');
        const particle = page.locator('.ecosystem-particle').first();
        const position = await particle.evaluate(element => getComputedStyle(element).transform);
        await page.waitForFunction(previous =>
            getComputedStyle(document.querySelector('.ecosystem-particle')).transform !== previous, position);

        const work = page.getByRole('button', { name: 'Work', exact: true });
        const knowledge = page.getByRole('button', { name: 'Knowledge', exact: true });
        await work.hover();
        assert.equal(await page.locator('#ecosystem-detail-work').isVisible(), true);
        await work.focus();
        const cdp = await context.newCDPSession(page);
        const { root } = await cdp.send('DOM.getDocument');
        const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.ecosystem-node[data-domain="work"]' });
        const { nodes: [workAccessibility] } = await cdp.send('Accessibility.getPartialAXTree', { nodeId });
        assert.match(workAccessibility.description.value, /Tools for IP examination/);
        await work.press('Tab');
        assert.equal(await knowledge.evaluate(node => node === document.activeElement), true);
        assert.equal(await page.locator('#ecosystem-detail-knowledge').isVisible(), true);
        await knowledge.press('Enter');
        assert.equal(await knowledge.getAttribute('aria-pressed'), 'true');
        await knowledge.press('Escape');
        assert.equal(await knowledge.getAttribute('aria-pressed'), 'false');
        assert.equal(await page.locator('#ecosystem-detail-overview').isVisible(), true);

        const secondTab = await context.newPage();
        await secondTab.bringToFront();
        const nativeHidden = await page.evaluate(() => document.hidden);
        if (!nativeHidden) {
            // Headless implementations may report both tabs as visible.
            await page.evaluate(() => {
                Object.defineProperty(document, 'hidden', { configurable: true, value: true });
                document.dispatchEvent(new Event('visibilitychange'));
            });
        }
        await motion(page, 'paused');
        await secondTab.close();
        await page.bringToFront();
        if (!nativeHidden) {
            await page.evaluate(() => {
                delete document.hidden;
                document.dispatchEvent(new Event('visibilitychange'));
            });
        }
        await motion(page, 'running');

        await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }));
        await motion(page, 'paused');
        await page.locator('#navLinks a[href="#ecosystem"]').click();
        await motion(page, 'running');

        const toggle = page.locator('#livingCardToggle');
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-checked'), 'false');
        await motion(page, 'off');
        await page.reload({ waitUntil: 'domcontentloaded' });
        await toggle.waitFor({ state: 'visible' });
        await page.waitForFunction(() => !document.getElementById('livingCardToggle').disabled);
        assert.equal(await toggle.getAttribute('aria-checked'), 'false');
        await motion(page, 'off');
        await toggle.click();
        assert.equal(await toggle.getAttribute('aria-checked'), 'true');
        await page.locator('#navLinks a[href="#ecosystem"]').click();
        await motion(page, 'running');
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await motion(page, 'off');
        await page.emulateMedia({ reducedMotion: 'no-preference' });
        await motion(page, 'running');

        const animationCount = () => page.locator('.ecosystem-map').evaluate(map =>
            map.getAnimations({ subtree: true }).filter(animation => animation.animationName?.startsWith('ecosystem-')).length
        );
        await cdp.send('Performance.enable');
        const memory = async () => {
            await cdp.send('HeapProfiler.collectGarbage');
            const { metrics } = await cdp.send('Performance.getMetrics');
            return Object.fromEntries(metrics.filter(metric => ['JSHeapUsedSize', 'JSEventListeners'].includes(metric.name))
                .map(metric => [metric.name, metric.value]));
        };
        // Warm up all language/theme settings before taking the baseline.
        for (let i = 0; i < 6; i++) {
            await page.locator('#langToggle').click();
            await page.locator('#themeToggle').click();
        }
        const initial = await memory();
        assert.equal(await animationCount(), 13);
        for (let i = 0; i < 24; i++) {
            await page.locator('#langToggle').click();
            await page.locator('#themeToggle').click();
        }
        const final = await memory();
        assert.equal(await animationCount(), 13);
        console.log('Animations: 13 before and after 24 language/theme switches. Heap and listener samples:', initial, final);

        const serviceIds = await page.locator('.service-card').evaluateAll(cards => cards.map(card => card.id));
        const serviceLinks = await page.locator('#serviceGrid .service-card').evaluateAll(cards => cards.map(card => card.href));
        assert.equal(serviceIds.length, 27);
        await page.locator('#serviceSearch').fill('no-matching-ecosystem-service-987654321');
        assert.equal(await page.locator('#emptyState').isVisible(), true);
        assert.equal(await page.locator('.service-card:visible').count(), 0);
        assert.equal(await page.locator('#ecosystem').isVisible(), true);
        await page.locator('#serviceSearch').clear();
        assert.deepEqual(await page.locator('.service-card').evaluateAll(cards => cards.map(card => card.id)), serviceIds);
        assert.deepEqual(await page.locator('#serviceGrid .service-card').evaluateAll(cards => cards.map(card => card.href)), serviceLinks);
        await checkLinks(page);
        assert.deepEqual(errors, []);
        console.log(`Interaction, keyboard descriptions, motion changes, navigation, links and service search passed (tab visibility: ${nativeHidden ? 'native' : 'simulated hidden flag'}).`);
    } finally {
        await context.close();
    }
}

async function checkFallback(browser) {
    const { context, page, errors } = await openPage(browser,
        { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
        () => Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 2 })
    );
    try {
        await page.goto(sectionUrl('lang=ja&theme=light', 'ecosystem'), { waitUntil: 'domcontentloaded' });
        await motion(page, 'off');
        const node = page.getByRole('button', { name: '研究', exact: true });
        await node.tap();
        assert.equal(await node.getAttribute('aria-pressed'), 'true');
        assert.equal(await page.locator('#ecosystem-detail-research').isVisible(), true);
        await node.tap();
        assert.equal(await node.getAttribute('aria-pressed'), 'false');
        assert.deepEqual(errors, []);
        console.log('Low-power static fallback and Japanese mobile touch passed.');
    } finally {
        await context.close();
    }
}

async function checkOffline(browser) {
    const { context, page, errors } = await openPage(browser, { viewport: { width: 390, height: 844 } },
        () => {
            if (sessionStorage.getItem('eqai-test-seeded')) return;
            sessionStorage.setItem('eqai-test-seeded', '1');
            caches.open('eqai-shell-v10');
            caches.open('eqai-shell-v12');
            caches.open('eqai-shell-v13');
            caches.open('eqai-shell-v14');
        }
    );
    try {
        await page.goto(sectionUrl('', 'ecosystem'), { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(async () => {
            if (!navigator.serviceWorker.controller) return false;
            const keys = await caches.keys();
            return keys.includes('eqai-shell-v15') && !keys.includes('eqai-shell-v10') && !keys.includes('eqai-shell-v12') && !keys.includes('eqai-shell-v13') && !keys.includes('eqai-shell-v14');
        });
        await context.setOffline(true);
        const cachedPage = await page.reload({ waitUntil: 'domcontentloaded' });
        assert.equal(cachedPage.fromServiceWorker(), true);
        assert.equal(await page.locator('#ecosystem').isVisible(), true);
        await page.waitForFunction(() => document.querySelector('.ecosystem-map')?.dataset.initialized === 'true');
        assert.notEqual(await page.locator('.ecosystem-node').first().evaluate(node => getComputedStyle(node).position), 'static');
        assert.equal(await page.locator('.service-card').count(), 27);
        assert.equal(await page.locator('#card-cases').getAttribute('href'), 'https://consultation.moip.ai.kr/');
        assert.equal(await page.locator('#card-openmodel').getAttribute('href'), 'https://open.moip.ai.kr/');
        const cachedDeepLink = await page.goto(sectionUrl('lang=en', 'ecosystem'), { waitUntil: 'domcontentloaded' });
        assert.equal(cachedDeepLink.fromServiceWorker(), true);
        assert.equal(await page.locator('#ecosystem-title').innerText(), 'EQAI ECOSYSTEM');
        const notice = await page.goto(new URL('paused/quality.html', url).href, { waitUntil: 'domcontentloaded' });
        assert.equal(notice.fromServiceWorker(), true);
        assert.equal(await page.locator('#api-sprite').evaluate(async img => { await img.decode(); return img.naturalWidth > 1000; }), true);
        assert.deepEqual(errors, []);
        console.log('Service worker activation, obsolete cache cleanup and offline HTML, CSS, JS and retirement notice passed.');
    } finally {
        await context.close();
    }
}

(async () => {
    const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined });
    try {
        if (screenshots) await fs.mkdir(screenshots, { recursive: true });
        for (const width of widths) {
            const { context, page, errors } = await openPage(browser, { viewport: { width, height: 900 } });
            try {
                for (const theme of ['dark', 'light']) {
                    for (const lang of Object.keys(languages)) {
                        await page.goto(sectionUrl(`lang=${lang}&theme=${theme}`), { waitUntil: 'domcontentloaded' });
                        assert.equal(await page.locator('html').getAttribute('data-theme'), theme);
                        await checkLayout(page, width, lang);
                        if (screenshots && ((width === 1440 && theme === 'dark' && lang === 'en') ||
                            (width === 390 && theme === 'light' && lang === 'ko'))) {
                            await page.evaluate(() => document.fonts.ready);
                            await page.locator('#ecosystem').screenshot({ path: path.join(screenshots, `ecosystem-${width}-${theme}.png`) });
                        }
                    }
                }
                assert.deepEqual(errors, []);
                console.log(`${width}px: all six language/theme combinations, mobile menu and layout passed.`);
            } finally {
                await context.close();
            }
        }
        await checkInteraction(browser);
        await checkFallback(browser);
        await checkOffline(browser);
    } finally {
        await browser.close();
    }
})().catch(error => {
    console.error(error);
    process.exitCode = 1;
});
