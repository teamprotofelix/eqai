// Descend only when foreground samples miss the current frame budget consistently.
// Resuming after a pause begins a fresh sample window at the existing quality.
export const profiles = {
    high: { fps: 30, dpr: 1.5, effects: true },
    desk: { fps: 30, dpr: 1.25, effects: true },
    mobile: { fps: 24, dpr: 1, effects: true },
    economy: { fps: 20, dpr: 1, effects: false },
    low: { fps: 15, dpr: 1, scale: .82, effects: false }
};
const levels = ['high', 'desk', 'mobile', 'economy', 'low'];

export function createPerformanceManager(deviceLevel) {
    let index;
    let started;
    let frames;
    let processing;
    let badWindows;
    let fps;
    let average;
    let adjustments;

    function resetWindow(now) {
        started = now;
        frames = processing = 0;
    }

    function pause(now) {
        resetWindow(now);
        badWindows = fps = average = 0;
    }

    function reset(mode, now) {
        index = mode === 'eco' ? levels.indexOf('economy') : levels.indexOf(deviceLevel);
        adjustments = 0;
        pause(now);
    }

    function record(now, cpuTime) {
        frames++;
        processing += cpuTime;
        const windowTime = now - started;
        if (windowTime < 2000) return;
        fps = frames * 1000 / windowTime;
        average = processing / frames;
        const target = profiles[levels[index]].fps;
        badWindows = fps < target * .78 || average > 1000 / target * .74 ? badWindows + 1 : 0;
        resetWindow(now);
        if (badWindows < 2) return;
        badWindows = 0;
        if (index === levels.length - 1) return 'fallback';
        index++;
        adjustments++;
        return 'lowered';
    }

    return {
        reset, pause, record,
        get level() { return levels[index]; },
        get profile() { return profiles[levels[index]]; },
        get stats() { return { fps, average, adjustments }; }
    };
}
