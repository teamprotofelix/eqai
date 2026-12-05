import { WebGLRenderer } from '../vendor/three.module.min.js';
import { createPerformanceManager } from './performance-manager.js';

// A single renderer and frame clock can attach its canvas to any participating
// thumbnail. A scene supplies its own camera, update, resize and disposal.
export function createRendererManager(canvas, context, deviceLevel, report, onFailure) {
    const renderer = new WebGLRenderer({ canvas, context, alpha: true, powerPreference: 'low-power' });
    const quality = createPerformanceManager(deviceLevel);
    let scene;
    let mode;
    let host;
    let frame = null;
    let running = false;
    let lastDraw = null;
    let due = 0;
    let elapsed = 0;
    let frames = 0;
    let width = 0;
    let height = 0;
    let dpr = 0;

    function state(status) {
        if (!report) return;
        const { render, memory } = renderer.info;
        report({
            status, frames, fps: quality.stats.fps, average: quality.stats.average,
            target: quality.profile?.fps, width: canvas.width, height: canvas.height, dpr,
            active: running ? 1 : 0, calls: render.calls, triangles: render.triangles,
            geometries: memory.geometries, textures: memory.textures,
            context: context.isContextLost() ? 'lost' : 'ready', quality: quality.level,
            adjustments: quality.stats.adjustments
        });
    }

    function pause() {
        if (frame !== null) cancelAnimationFrame(frame);
        frame = lastDraw = null;
        due = 0;
        running = false;
        quality.pause(performance.now());
        state('paused');
    }

    function render(now) {
        frame = null;
        if (!running) return;
        if (now >= due - 1) {
            try {
                const started = performance.now();
                const profile = quality.profile;
                const nextDpr = Math.min(devicePixelRatio || 1, profile.dpr) * (profile.scale ?? 1);
                const nextWidth = host.clientWidth;
                const nextHeight = host.clientHeight;
                if (nextWidth && nextHeight) {
                    if (width !== nextWidth || height !== nextHeight || dpr !== nextDpr) {
                        width = nextWidth;
                        height = nextHeight;
                        dpr = nextDpr;
                        renderer.setDrawingBufferSize(width, height, dpr);
                        scene.resize(width / height);
                    }
                    if (lastDraw !== null) elapsed += Math.min((now - lastDraw) / 1000, .12);
                    scene.update(elapsed, profile.effects);
                    renderer.render(scene.scene, scene.camera);
                    if (!canvas.classList.contains('is-ready')) canvas.classList.add('is-ready');
                    frames++;
                    const change = lastDraw !== null && quality.record(now, performance.now() - started);
                    if (change === 'fallback') {
                        onFailure('performance');
                        return;
                    }
                    lastDraw = now;
                    const interval = 1000 / profile.fps;
                    due = due ? Math.max(now - interval, due) + interval : now + interval;
                    state('rendering');
                }
            } catch {
                onFailure('render-error');
                return;
            }
        }
        if (running) frame = requestAnimationFrame(render);
    }

    return {
        attach(nextHost) {
            host = nextHost;
            if (host && canvas.parentElement !== host) host.append(canvas);
        },
        setScene(nextScene) {
            scene?.dispose();
            scene = nextScene;
            width = 0;
            elapsed = 0;
        },
        setMode(nextMode) {
            if (mode === nextMode) return;
            mode = nextMode;
            quality.reset(mode, performance.now());
            due = 0;
        },
        resume() {
            if (running) return;
            quality.pause(performance.now());
            running = true;
            frame = requestAnimationFrame(render);
            state('starting');
        },
        pause,
        dispose() {
            pause();
            scene?.dispose();
            renderer.dispose();
        }
    };
}
