// Run with `node tests/mobile-visibility.cjs` (Playwright + Chromium required).
// Optional: EQAI_TEST_INDEX=/path/to/old-index.html verifies the regression fails.
// EQAI_SCREENSHOT_DIR=/path saves real viewport screenshots; no DOM/style overrides.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium, devices } = require('playwright');

const root = path.resolve(__dirname, '..');
const shots = process.env.EQAI_SCREENSHOT_DIR;
const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    let file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep) && file !== root) { res.writeHead(403).end(); return; }
    if (pathname === '/' && process.env.EQAI_TEST_INDEX) file = process.env.EQAI_TEST_INDEX;
    else if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
    fs.readFile(file, (error, body) => {
        res.writeHead(error ? 404 : 200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
        res.end(error ? 'Not found' : body);
    });
});

async function settled(page) {
    await page.evaluate(() => new Promise(resolve => {
        let previous = scrollY, stable = 0;
        function frame() {
            stable = Math.abs(scrollY - previous) < 0.5 ? stable + 1 : 0;
            previous = scrollY;
            if (stable >= 8) resolve(); else requestAnimationFrame(frame);
        }
        requestAnimationFrame(frame);
    }));
}

async function readable(card) {
    await card.scrollIntoViewIfNeeded();
    const state = await card.evaluate(element => {
        const ancestors = [];
        for (let node = element; node; node = node.parentElement) {
            const style = getComputedStyle(node);
            ancestors.push({ tag: node.id || node.tagName, opacity: style.opacity, display: style.display, visibility: style.visibility });
        }
        const rect = element.getBoundingClientRect();
        const y = (Math.max(rect.top, 80) + Math.min(rect.bottom, innerHeight)) / 2;
        const hit = document.elementFromPoint(rect.x + rect.width / 2, y);
        return { ancestors, hit: !!hit && element.contains(hit), inViewport: rect.top < innerHeight && rect.bottom > 0 };
    });
    assert.ok(state.ancestors.every(s => Number(s.opacity) >= 0.9 && s.display !== 'none' && s.visibility === 'visible'), JSON.stringify(state));
    assert.ok(state.inViewport && state.hit, 'Card is in view and unobscured');
    const picture = card.locator('img');
    await picture.evaluate(img => {
        if (img.complete && img.naturalWidth) return;
        return new Promise((resolve, reject) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', () => reject(new Error('Image failed to load: ' + img.src)), { once: true });
            img.loading = 'eager';
        });
    });
    await picture.evaluate(img => img.decode());
}

async function allCards(page) {
    const cards = page.locator('.service-card');
    assert.equal(await cards.count(), 27);
    for (const card of await cards.all()) await readable(card);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'No horizontal overflow');
}

async function screenshot(page, name) {
    if (!shots) return;
    fs.mkdirSync(shots, { recursive: true });
    await page.evaluate(() => { location.hash = 'services'; });
    await settled(page);
    await page.screenshot({ path: path.join(shots, name + '.jpg'), type: 'jpeg', quality: 75 });
}

(async () => {
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    const base = 'http://127.0.0.1:' + server.address().port;
    const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (fs.existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined);
    const browser = await chromium.launch({ executablePath, headless: true, args: ['--no-sandbox'] });
    try {
        console.log('Chromium', browser.version(), '(mobile emulation, not an Android device)');
        for (const scenario of [
            { name: 'viewport-360', viewport: { width: 360, height: 640 } },
            { name: 'pixel-390', ...devices['Pixel 5'], viewport: { width: 390, height: 844 } },
            { name: 'landscape', ...devices['Pixel 5'], viewport: { width: 844, height: 390 } },
            { name: 'desktop', viewport: { width: 1440, height: 1000 } }
        ]) {
            const { name, ...options } = scenario;
            const context = await browser.newContext({ ...options, reducedMotion: 'no-preference' });
            // Tests exercise local app HTML, JS and images. External fonts/icons and
            // destination pages are stubbed, never presented as production checks.
            await context.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.fulfill({ status: 200, body: '', contentType: route.request().resourceType() === 'stylesheet' ? 'text/css' : 'text/html' }));
            const page = await context.newPage();
            const errors = [], failed = [];
            page.on('pageerror', error => errors.push(error.message));
            page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
            page.on('requestfailed', request => failed.push(request.url()));
            page.on('response', response => { if (response.url().startsWith(base) && response.status() >= 400) failed.push(response.url()); });
            await page.goto(base + '/');
            assert.equal(await page.locator('#services .section-lead, #services .filter-btn').count(), 0);
            assert.equal(await page.locator('#serviceSearch').isVisible(), true);
            assert.equal(await page.locator('#serviceGrid .service-card').count(), 20);
            for (const [id, href] of [['cases', 'https://consultation.moip.ai.kr/'], ['openmodel', 'https://open.moip.ai.kr/']]) {
                const service = page.locator('#card-' + id);
                assert.equal(await service.getAttribute('href'), href);
                assert.equal(await service.getAttribute('target'), '_blank');
                assert.equal(await service.getAttribute('rel'), 'noopener noreferrer');
            }
            const researchCards = page.locator('#researchGrid .research-card');
            assert.equal(await researchCards.count(), 7);
            const logos = researchCards.last();
            assert.equal(await logos.getAttribute('id'), 'card-logos-01');
            assert.equal(await logos.getAttribute('href'), 'https://logos.moip.ai.kr/');
            assert.equal(await logos.getAttribute('target'), '_blank');
            assert.equal(await logos.locator('.service-thumb > .badge-beta').textContent(), '베타');
            const spacetime = researchCards.nth(5);
            assert.equal(await spacetime.getAttribute('id'), 'card-ai-spacetime-lab');
            assert.equal(await spacetime.locator('.research-site-link').getAttribute('href'), 'https://spacetime.moip.ai.kr/');
            assert.equal(await spacetime.locator('.github-link').getAttribute('href'), 'https://github.com/teamprotofelix/AI_Spacetime_Lab');
            const invention = page.locator('#partners .partner-card').nth(2);
            assert.equal(await invention.getAttribute('id'), 'card-ai-invention-office');
            assert.equal(await invention.locator('.aio-site').getAttribute('href'), 'https://invention.moip.ai.kr/');
            assert.equal(await invention.locator('.github-link').getAttribute('href'), 'https://github.com/teamprotofelix/AI_Invention_Office');
            await page.evaluate(() => { location.hash = 'services'; });
            await settled(page);
            await readable(page.locator('#serviceGrid .service-card').first());
            await allCards(page);
            console.log('PASS', name, 'normal-motion initial visit, service anchor and all 27 cards/ancestors/images');

            for (const lang of ['ko', 'en', 'ja']) {
                while (await page.getAttribute('html', 'lang') !== lang) await page.locator('#langToggle').click();
                for (const theme of ['dark', 'light']) {
                    if (await page.getAttribute('html', 'data-theme') !== theme) await page.locator('#themeToggle').click();
                    await page.locator('#serviceSearch').fill('skill');
                    assert.equal(await page.locator('.service-card:not(.is-hidden)').count(), 1);
                    await readable(page.locator('.service-card[href="https://skill.inwardis.chatgpt.site/"]'));
                    await page.locator('#serviceSearch').fill('진단기준 아카이브');
                    assert.equal(await page.locator('.service-card:not(.is-hidden)').count(), 1);
                    await readable(page.locator('#card-diagnosis-criteria-archive'));
                    await page.locator('#serviceSearch').fill('진단시트');
                    assert.equal(await page.locator('.service-card:not(.is-hidden)').count(), 1);
                    await readable(page.locator('#card-diagnosis-sheet'));
                    await page.locator('#serviceSearch').fill('설문조사');
                    assert.equal(await page.locator('.service-card:not(.is-hidden)').count(), 1);
                    await readable(page.locator('#card-ai-quality-survey'));
                    assert.equal(await page.locator('#research').isVisible(), false);
                    await page.locator('#serviceSearch').fill('no-such-eqai-card');
                    assert.equal(await page.locator('.service-card:not(.is-hidden)').count(), 0);
                    assert.equal(await page.locator('#emptyState').isVisible(), true);
                    await page.locator('#serviceSearch').fill('continuity dummy');
                    assert.equal(await page.locator('#serviceGrid').isVisible(), false);
                    assert.equal(await page.locator('#services-title').isVisible(), true);
                    assert.equal(await page.locator('.service-card:not(.is-hidden)').count(), 1);
                    await readable(page.locator('#researchGrid #card-continuity-dummy'));
                    await page.locator('#serviceSearch').fill('');
                    assert.equal(await page.locator('.service-card:not(.is-hidden)').count(), 27);
                    await allCards(page);
                    const retired = page.locator('#card-quality');
                    assert.equal(await retired.locator('.badge-paused').textContent(), { ko: '운영중단', en: 'Discontinued', ja: '運営終了' }[lang]);
                    assert.equal(await retired.getAttribute('href'), 'paused/quality.html');
                    assert.equal(await retired.evaluate(e => e.previousElementSibling.id), 'card-claimscheck');
                    assert.equal(await page.locator('#emptyState').isVisible(), false);
                    if (['viewport-360', 'desktop'].includes(name)) await screenshot(page, name + '-' + lang + '-' + theme);
                }
            }
            // Language and theme changes preserve the search query.
            await page.locator('#serviceSearch').fill('skill');
            await page.locator('#langToggle').click(); await page.locator('#themeToggle').click();
            assert.equal(await page.locator('#serviceSearch').inputValue(), 'skill');
            assert.equal(await page.locator('.service-card:not(.is-hidden)').count(), 1);
            await page.locator('#serviceSearch').fill('');

            for (const hash of ['#services', '#research']) {
                await page.goto(base + '/' + hash); await settled(page);
                await readable(page.locator(hash + ' .service-card').first());
                await page.reload(); await settled(page);
                await readable(page.locator(hash + ' .service-card').first());
            }
            await page.goto(base + '/#services'); await page.goto(base + '/#research'); await page.goBack();
            await settled(page); await readable(page.locator('#serviceGrid .service-card').first());
            await page.setViewportSize({ width: options.viewport.height, height: options.viewport.width });
            await readable(page.locator('#serviceGrid .service-card').last());
            await page.setViewportSize(options.viewport);
            // A real second tab/background transition; headless lifecycle fidelity is limited.
            const second = await context.newPage(); await second.bringToFront(); await page.bringToFront(); await second.close();
            await readable(page.locator('#serviceGrid .service-card').first());
            if (options.viewport.width < 768) {
                await page.locator('#navToggle').click();
                assert.equal(await page.locator('#navToggle').getAttribute('aria-expanded'), 'true');
                await page.locator('#siteNav a[href="#services"]').click();
                assert.equal(await page.locator('#navToggle').getAttribute('aria-expanded'), 'false');
            }
            const card = page.locator('#card-diagnosis-criteria-archive');
            await card.focus(); await page.keyboard.press('Tab'); await page.keyboard.press('Shift+Tab');
            assert.equal(await card.evaluate(e => e === document.activeElement && getComputedStyle(e).outlineStyle === 'solid'), true);
            assert.equal(await card.getAttribute('rel'), 'noopener noreferrer');
            const opened = page.waitForEvent('popup'); await page.keyboard.press('Enter');
            const popup = await opened; await popup.waitForLoadState();
            assert.equal(popup.url(), 'https://eqrules.moip.ai.kr/'); await popup.close();
            const survey = page.locator('#card-ai-quality-survey');
            await survey.focus();
            assert.equal(await survey.getAttribute('rel'), 'noopener noreferrer');
            const surveyOpened = page.waitForEvent('popup'); await page.keyboard.press('Enter');
            const surveyPopup = await surveyOpened; await surveyPopup.waitForLoadState();
            assert.equal(surveyPopup.url(), 'https://query.eqai-6414.chatgpt.site/'); await surveyPopup.close();
            for (const [id, href] of [['cases', 'https://consultation.moip.ai.kr/'], ['openmodel', 'https://open.moip.ai.kr/']]) {
                const service = page.locator('#card-' + id);
                await service.focus();
                const opening = page.waitForEvent('popup'); await page.keyboard.press('Enter');
                const destination = await opening; await destination.waitForLoadState();
                assert.equal(destination.url(), href); await destination.close();
            }
            await page.locator('#card-quality').click();
            await page.waitForURL(base + '/paused/quality.html');
            await page.locator('#notice-title').waitFor();
            assert.match(await page.locator('#notice-message').innerText(), /Anthropic.*ChatGPT/);
            assert.equal(await page.locator('#api-sprite').evaluate(async img => { await img.decode(); return img.naturalWidth > 1000 && img.naturalHeight > 700; }), true);
            assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
            await page.locator('[data-step="3"]').click();
            assert.equal(await page.locator('#sprite-stage').getAttribute('data-frame'), '3');
            await page.locator('#replay').click();
            assert.equal(await page.locator('#sprite-stage').getAttribute('data-frame'), '0');
            await page.locator('#return-link').click();
            await page.waitForURL(base + '/#services');
            assert.deepEqual(errors, []); assert.deepEqual(failed, []);
            console.log('PASS', name, '6 language/theme combinations, search, anchors, reload, history, resize, tab return, keyboard, no local errors');
            await context.close();
        }
        const cosmos = await browser.newContext({ viewport: { width: 1280, height: 900 } });
        await cosmos.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.fulfill({ status: 200, body: '' }));
        const page = await cosmos.newPage();
        await page.goto(base + '/?lang=ko');
        const hero = page.locator('#heroParticles');
        const frame = () => hero.evaluate(canvas => canvas.toDataURL());
        const links = page.locator('.constellation-star');
        const noema = page.locator('#card-noema-portal');
        const noemaStar = page.locator('.constellation-star[href="#card-noema-portal"]');
        const match = await links.evaluateAll(stars => stars.every(star =>
            star.getAttribute('aria-label') === document.querySelector(star.hash).querySelector('.card-title').textContent
        ));
        assert.equal(await links.count(), 27);
        assert.equal(match, true);
        const headline = page.locator('.main-title');
        assert.equal(await headline.textContent(), 'Examination Quality AI');
        assert.equal(await page.locator('.hero-principles > span').count(), 3);
        assert.equal(await page.locator('.hero a:not(.constellation-star)').count(), 0);
        assert.equal(await page.locator('.section-head h2[data-title-reveal]').count(), 5);
        const marker = links.first();
        const initialMarker = await marker.getAttribute('style');
        await page.waitForFunction(initial => document.querySelector('.constellation-star').getAttribute('style') !== initial, initialMarker);
        await marker.hover();
        // Wait for the page's pointerover handler before sampling the moving target.
        await page.waitForFunction(() => {
            const star = document.querySelector('.constellation-star');
            return star.matches(':hover') && document.querySelector('.constellation-caption').textContent === star.dataset.title;
        });
        const hoveredMarker = await marker.getAttribute('style');
        await page.waitForTimeout(150);
        assert.equal(await marker.getAttribute('style'), hoveredMarker, 'A hovered star holds its click target');
        const badge = page.locator('#card-marie-control .badge');
        assert.deepEqual(await badge.evaluate(element => {
            const rect = element.getBoundingClientRect();
            const thumb = element.parentElement.getBoundingClientRect();
            return [rect.top - thumb.top, thumb.right - rect.right];
        }), [10, 10]);
        assert.equal(await badge.textContent(), '신규');
        const archive = page.locator('#card-diagnosis-criteria-archive');
        assert.deepEqual(await archive.evaluate(element => [element.previousElementSibling.id, element.nextElementSibling.id]), ['card-cases', 'card-diagnosis-sheet']);
        assert.equal(await archive.locator('.card-title').textContent(), '진단기준 아카이브');
        assert.equal(await archive.locator('.chip').textContent(), '진단관');
        assert.deepEqual(await archive.locator('img').evaluate(async img => {
            img.loading = 'eager';
            await img.decode();
            return [img.naturalWidth, img.naturalHeight];
        }), [1280, 720]);
        const archiveBadge = archive.locator('.badge-live');
        assert.equal(await archiveBadge.textContent(), '운영 중');
        assert.deepEqual(await archiveBadge.evaluate(element => {
            const rect = element.getBoundingClientRect();
            const thumb = element.parentElement.getBoundingClientRect();
            return [rect.top - thumb.top, thumb.right - rect.right];
        }), [10, 10]);
        const sheet = page.locator('#card-diagnosis-sheet');
        assert.equal(await sheet.evaluate(element => element.nextElementSibling.id), 'card-ai-quality-survey');
        assert.equal(await sheet.getAttribute('href'), 'https://sheet.eqai-6414.chatgpt.site/');
        assert.equal(await sheet.getAttribute('target'), '_blank');
        assert.equal(await sheet.getAttribute('rel'), 'noopener noreferrer');
        assert.equal(await sheet.locator('.card-title').textContent(), '진단시트');
        assert.equal(await sheet.locator('.chip').textContent(), '진단관');
        const sheetBadge = sheet.locator('.badge-live');
        assert.equal(await sheetBadge.textContent(), '운영 중');
        assert.deepEqual(await sheetBadge.evaluate(element => {
            const rect = element.getBoundingClientRect();
            const thumb = element.parentElement.getBoundingClientRect();
            return [rect.top - thumb.top, thumb.right - rect.right, getComputedStyle(element).backgroundColor];
        }), [10, 10, 'rgba(16, 185, 129, 0.9)']);
        const survey = page.locator('#card-ai-quality-survey');
        assert.equal(await survey.evaluate(element => element.nextElementSibling.id), 'card-marie-control');
        assert.equal(await survey.locator('.card-title').textContent(), 'AI 품질진단 시스템 설문조사');
        assert.equal(await survey.locator('.chip').textContent(), '진단관');
        const surveyBadge = survey.locator('.badge-live');
        assert.equal(await surveyBadge.textContent(), '운영 중');
        assert.deepEqual(await surveyBadge.evaluate(element => {
            const rect = element.getBoundingClientRect();
            const thumb = element.parentElement.getBoundingClientRect();
            return [rect.top - thumb.top, thumb.right - rect.right, getComputedStyle(element).backgroundColor];
        }), [10, 10, 'rgba(16, 185, 129, 0.9)']);
        const reviewer = page.locator('#card-quri-reviewer');
        const checklist = page.locator('#card-quri-checklist');
        assert.deepEqual(await reviewer.evaluate(element => [element.previousElementSibling.id, element.nextElementSibling.id]), ['card-prompt-manager', 'card-quri-checklist']);
        assert.deepEqual(await page.locator('#serviceGrid .service-card').evaluateAll(cards => cards.slice(-4).map(card => card.id)),
            ['card-notice', 'card-search-agent', 'card-claimscheck', 'card-quality']);
        const retired = page.locator('#card-quality');
        assert.equal(await retired.getAttribute('href'), 'paused/quality.html');
        assert.equal(await retired.getAttribute('target'), '_self');
        assert.equal(await retired.getAttribute('data-status'), 'discontinued');
        assert.equal(await retired.locator('.badge-paused').textContent(), '운영중단');
        assert.equal(await retired.locator('.badge-paused').evaluate(e => getComputedStyle(e).backgroundColor), 'rgba(100, 116, 139, 0.95)');
        assert.equal(await page.locator('a[href^="https://quality.moip.ai.kr"]').count(), 0);
        for (const id of ['search-agent', 'claimscheck']) {
            const card = page.locator('#card-' + id);
            assert.equal(await card.getAttribute('href'), 'paused/' + id + '.html');
            assert.equal(await card.locator('.badge-paused').textContent(), '일시정지');
        }
        assert.equal(await checklist.evaluate(element => element.nextElementSibling.id), 'card-arcade');
        for (const [card, href] of [[reviewer, 'https://aireviewer.moip.ai.kr/'], [checklist, 'https://checklist.moip.ai.kr/']]) {
            assert.equal(await card.getAttribute('href'), href);
            assert.equal(await card.getAttribute('target'), '_blank');
            assert.equal(await card.getAttribute('rel'), 'noopener noreferrer');
            const beta = card.locator('.badge-beta');
            assert.equal(await beta.textContent(), '베타');
            assert.deepEqual(await beta.evaluate(element => {
                const rect = element.getBoundingClientRect();
                const thumb = element.parentElement.getBoundingClientRect();
                return [rect.top - thumb.top, thumb.right - rect.right, getComputedStyle(element).backgroundColor];
            }), [10, 10, 'rgba(251, 191, 36, 0.95)']);
        }
        const dummy = page.locator('#researchGrid #card-continuity-dummy');
        assert.equal(await noema.evaluate(element => element.nextElementSibling.id), 'card-continuity-dummy');
        assert.equal(await dummy.locator('.badge-experimental').textContent(), '실험용');
        assert.equal(await dummy.locator('.card-note').count(), 1);
        assert.equal(await noema.getAttribute('href'), 'https://creative-lab.moip.ai.kr/');
        // Use a bitmap crop around the word, excluding the independently twinkling background.
        const letterDensity = () => hero.evaluate(canvas => {
            const { width, height } = canvas;
            const pixels = canvas.getContext('2d').getImageData(width * .29, height * .36, width * .42, height * .28).data;
            let count = 0;
            for (let i = 0; i < pixels.length; i += 4) {
                if (pixels[i] > 140 && pixels[i + 1] > 165 && pixels[i + 3] > 180) count++;
            }
            return count;
        });
        const letters = await letterDensity();
        assert.ok(letters > 100);
        const bounds = await hero.boundingBox();
        await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        async function waitForDensity(predicate) {
            const deadline = Date.now() + 5000;
            while (Date.now() < deadline) {
                if (predicate(await letterDensity())) return;
                await page.waitForTimeout(50);
            }
            assert.fail('The EQAI particle shape did not change as expected');
        }
        await waitForDensity(density => density < letters * .75);
        await page.mouse.move(5, 5);
        await waitForDensity(density => density > letters * .95);
        await page.locator('#serviceSearch').fill('notice');
        await noemaStar.focus();
        await page.keyboard.press('Enter');
        assert.equal(new URL(page.url()).hash, '#card-noema-portal');
        assert.equal(await page.locator('#serviceSearch').inputValue(), '');
        assert.equal(await noema.evaluate(el => el === document.activeElement), true);
        await readable(noema);
        assert.deepEqual(await noema.locator('img').evaluate(img => [img.naturalWidth, img.naturalHeight]), [1280, 720]);
        const title = noema.locator('.card-title');
        assert.equal(await title.textContent(), 'NOEMA 포털');
        const overlay = noema.locator('.title-reveal');
        await page.waitForFunction(() => !document.querySelector('#card-noema-portal .title-reveal').hasAttribute('data-glyphs'));
        await page.locator('#langToggle').click();
        await page.locator('#card-noema-portal h3').scrollIntoViewIfNeeded();
        await page.waitForFunction(() => document.querySelector('#card-noema-portal .title-reveal').hasAttribute('data-glyphs'));
        assert.equal(await overlay.getAttribute('aria-hidden'), 'true');
        assert.equal(await title.textContent(), 'NOEMA Portal');
        await page.waitForFunction(() => !document.querySelector('#card-noema-portal .title-reveal').hasAttribute('data-glyphs'));
        assert.equal(await page.locator('.thought-experiment, script[src="./thought-experiment.js"]').count(), 0);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.waitForTimeout(100);
        const still = await frame();
        const staticMarker = await marker.getAttribute('style');
        await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
        await page.waitForTimeout(150);
        assert.equal(await frame(), still);
        assert.equal(await marker.getAttribute('style'), staticMarker);
        assert.equal(await page.locator('.title-reveal[data-glyphs]').count(), 0);
        await cosmos.close();
        console.log('PASS drifting stars, globe and idle letters, title animation, NOEMA image, removed experiment and reduced motion');

        // Separate robustness checks: these are fault injection, not the original reproduction.
        for (const mode of ['reduced-motion', 'no-observer', 'observer-throws', 'observer-silent', 'canvas-null', 'canvas-throws']) {
            const context = await browser.newContext({ viewport: { width: 360, height: 640 }, reducedMotion: mode === 'reduced-motion' ? 'reduce' : 'no-preference' });
            await context.route('**/*', route => route.request().url().startsWith(base + '/') ? route.continue() : route.fulfill({ status: 200, body: '' }));
            const page = await context.newPage(); const errors = [];
            page.on('pageerror', e => errors.push(e.message));
            await page.addInitScript(mode => {
                if (mode === 'no-observer') delete window.IntersectionObserver;
                if (mode === 'observer-throws') window.IntersectionObserver = class { constructor() { throw Error('injected observer failure'); } };
                if (mode === 'observer-silent') window.IntersectionObserver = class { observe() {} unobserve() {} disconnect() {} };
                if (mode === 'canvas-null') HTMLCanvasElement.prototype.getContext = () => null;
                if (mode === 'canvas-throws') HTMLCanvasElement.prototype.getContext = () => { throw Error('injected canvas failure'); };
            }, mode);
            await page.goto(base + '/#services');
            await readable(page.locator('#serviceGrid .service-card').first());
            await readable(page.locator('.research-card').first());
            await page.locator('#serviceSearch').fill('skill');
            await page.locator('#langToggle').click(); await page.locator('#themeToggle').click();
            assert.equal(await page.locator('.service-card:not(.is-hidden)').count(), 1);
            await readable(page.locator('.service-card:not(.is-hidden)'));
            assert.deepEqual(errors, []);
            if (mode.startsWith('canvas-')) {
                await page.reload();
                assert.equal(await page.getAttribute('html', 'data-theme'), await page.evaluate(() => localStorage.getItem('moip_theme')));
                await readable(page.locator('#serviceGrid .service-card').first());
            }
            console.log('PASS robustness', mode, '(expected errors:', errors.length + ')');
            await context.close();
        }
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => server.close());
