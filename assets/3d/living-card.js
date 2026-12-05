const KEY = 'eqai-living-card-mode';
const scenes = {
    'case-management': async () => (await import('./scenes/case-management.js')).createCaseManagement
};
const translations = {
    ko: ['자동', '절전', '정적 이미지'],
    en: ['Automatic', 'Power saving', 'Static image'],
    ja: ['自動', '省電力', '静止画像']
};
const select = document.getElementById('livingCardMode');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const debug = new URLSearchParams(location.search).get('debug3d') === '1' ? document.createElement('pre') : null;
let debugFrame = 0;
let metrics = {};
let mode = 'auto';
let host;
let canvas;
let context;
let manager;
let sceneId;
let failure;
let lost = false;
let near = false;
let visible = false;
let leaving = false;
let generation = 0;
let loading = false;
let approach;
let visibility;

try {
    const saved = localStorage.getItem(KEY);
    if (['auto', 'eco', 'static'].includes(saved)) mode = saved;
} catch { /* The control still works when storage is disabled. */ }

if (debug) {
    debug.className = 'living-card-debug';
    debug.setAttribute('aria-hidden', 'true');
    document.body.append(debug);
}

function report(state) {
    if (!debug) return;
    metrics = state;
    // Publish machine-readable counters for benchmark assertions. Throttle DOM text.
    if (state.status === 'rendering' && performance.now() - debugFrame < 500) return;
    debugFrame = performance.now();
    debug.dataset.state = JSON.stringify(state);
    debug.textContent = [
        `3D ${state.status} · ${state.quality ?? '—'} · WebGL ${state.context ?? '—'}`,
        `${state.fps?.toFixed(1) ?? '—'} / ${state.target ?? '—'} FPS · ${state.average?.toFixed(2) ?? '—'} ms CPU/frame`,
        `${state.width ?? 0}×${state.height ?? 0} · DPR ${state.dpr?.toFixed(2) ?? '—'} · scenes ${state.active ?? 0} · frames ${state.frames ?? 0}`,
        `calls ${state.calls ?? 0} · triangles ${state.triangles ?? 0} · geometry ${state.geometries ?? 0} · textures ${state.textures ?? 0}`,
        `adjustments ${state.adjustments ?? 0} · fallback ${state.reason ?? '—'}`
    ].join('\n');
}

function release() {
    generation++;
    loading = false;
    manager?.dispose();
    manager = null;
    if (canvas) {
        const oldCanvas = canvas;
        canvas = null;
        if (context && !context.isContextLost()) context.getExtension('WEBGL_lose_context')?.loseContext();
        oldCanvas.remove();
    }
    context = null;
    lost = false;
}

function fallback(reason) {
    report({
        ...metrics, status: 'static', active: 0, fps: 0, reason,
        context: lost ? 'lost' : context ? 'ready' : 'none'
    });
}

function fail(reason) {
    failure = reason;
    release();
    fallback(reason);
}

function eligible() {
    return host?.isConnected && !host.closest('.is-hidden') &&
        !leaving && !document.hidden && mode !== 'static' && !motion.matches;
}

async function prepare() {
    loading = true;
    const ticket = ++generation;
    const id = sceneId;
    try {
        canvas = document.createElement('canvas');
        canvas.className = 'living-card-canvas';
        canvas.setAttribute('aria-hidden', 'true');
        const options = { alpha: true, antialias: false, powerPreference: 'low-power' };
        try { context = canvas.getContext('webgl2', { ...options, failIfMajorPerformanceCaveat: true }); }
        catch { /* Unsupported WebGL is handled below. */ }
        if (!context) {
            fail('webgl-unavailable');
            return;
        }
        canvas.addEventListener('webglcontextlost', event => {
            event.preventDefault();
            if (event.currentTarget !== canvas) return;
            lost = true;
            canvas.classList.remove('is-ready');
            manager?.pause();
            fallback('context-lost');
        });
        canvas.addEventListener('webglcontextrestored', event => {
            if (event.currentTarget !== canvas) return;
            lost = false;
            sync();
        });
        host.append(canvas);
        report({ status: 'loading', active: 0, context: 'ready' });
        const [{ createRendererManager }, createScene] = await Promise.all([
            import('./core/renderer-manager.js'),
            scenes[id]()
        ]);
        if (ticket !== generation) return;
        loading = false;
        if (!eligible() || !near || lost) {
            if (!lost) {
                release();
                report({ status: 'waiting', active: 0, context: 'none' });
            }
            return;
        }
        const coarse = matchMedia('(pointer: coarse)').matches;
        const cores = navigator.hardwareConcurrency;
        const level = coarse ? 'mobile' : cores >= 8 && devicePixelRatio > 1.25 ? 'high' : 'desk';
        manager = createRendererManager(canvas, context, level, debug && report, fail);
        manager.setMode(mode);
        manager.setScene(createScene());
        sync();
    } catch {
        if (ticket === generation) fail('load-or-initialization-error');
    }
}

function sync() {
    if (failure || mode === 'static' || motion.matches || !approach) {
        if (canvas) release();
        fallback(failure ?? (!approach ? 'visibility-observer-unavailable' : motion.matches ? 'reduced-motion' : 'static-mode'));
        return;
    }
    if (lost) {
        fallback('context-lost');
        return;
    }
    if (!eligible() || !visible || !near) {
        manager?.pause();
        if (eligible() && near && !canvas && !loading) void prepare();
        else if (!canvas && !loading) report({ status: 'waiting', active: 0, context: 'none' });
        return;
    }
    if (manager) {
        manager.attach(host);
        manager.setMode(mode);
        manager.resume();
    } else if (!loading) {
        // A loss during the module load may restore before the renderer exists.
        if (canvas) release();
        void prepare();
    }
}

function bindCard() {
    const labels = translations[document.documentElement.lang] ?? translations.ko;
    [...select.options].forEach((option, index) => { option.textContent = labels[index]; });
    const nextHost = document.querySelector('[data-scene-3d]');
    if (host === nextHost) return;
    approach?.disconnect();
    visibility?.disconnect();
    if (host && sceneId !== nextHost?.getAttribute('data-scene-3d')) release();
    host = nextHost;
    sceneId = host?.getAttribute('data-scene-3d');
    near = visible = false;
    if (host && scenes[sceneId]) {
        if (canvas) host.append(canvas);
        approach?.observe(host);
        visibility?.observe(host);
    }
    sync();
}

try {
    approach = new IntersectionObserver(([entry]) => {
        if (entry.target !== host) return;
        near = entry.isIntersecting;
        sync();
    }, { rootMargin: '180px 0px' });
    visibility = new IntersectionObserver(([entry]) => {
        if (entry.target !== host) return;
        visible = entry.isIntersecting && entry.intersectionRatio > 0;
        sync();
    }, { threshold: [0, .01] });
} catch {
    approach?.disconnect();
    approach = visibility = null;
}

select.value = mode;
select.disabled = false;
select.addEventListener('change', () => {
    mode = select.value;
    try { localStorage.setItem(KEY, mode); } catch { /* Optional persistence. */ }
    if (failure === 'performance') failure = null;
    sync();
});
document.addEventListener('eqai:cards-rendered', bindCard);
document.addEventListener('eqai:cards-filtered', sync);
document.addEventListener('visibilitychange', sync);
motion.addEventListener('change', sync);
window.addEventListener('pagehide', event => {
    leaving = true;
    sync();
    if (!event.persisted) release();
});
window.addEventListener('pageshow', () => {
    leaving = false;
    sync();
});
bindCard();
