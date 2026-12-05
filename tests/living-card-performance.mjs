import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPerformanceManager } from '../assets/3d/core/performance-manager.js';

function feed(controller, start, msPerFrame, windowCount, cpuMs) {
    let now = start;
    let transition;
    for (let window = 0; window < windowCount; window++) {
        for (let elapsed = 0; elapsed < 2000; elapsed += msPerFrame) {
            now += msPerFrame;
            transition = controller.record(now, cpuMs);
        }
    }
    return { now, transition };
}

test('quality lowers only after consecutive slow foreground windows', () => {
    const quality = createPerformanceManager('high');
    quality.reset('auto', 0);
    let result = feed(quality, 0, 100, 1, 1);
    assert.equal(quality.level, 'high');
    result = feed(quality, result.now, 25, 1, 1);
    result = feed(quality, result.now, 100, 1, 1);
    assert.equal(quality.level, 'high');
    result = feed(quality, result.now, 100, 1, 1);
    assert.equal(result.transition, 'lowered');
    assert.equal(quality.level, 'desk');
    assert.equal(quality.stats.adjustments, 1);
});

test('power saving reduces effects and a sustained minimum-quality miss falls back', () => {
    const quality = createPerformanceManager('mobile');
    quality.reset('eco', 0);
    assert.equal(quality.profile.effects, false);
    let result = feed(quality, 0, 100, 2, 5);
    assert.equal(quality.level, 'low');
    assert.equal(result.transition, 'lowered');
    assert.equal(quality.profile.fps, 15);
    result = feed(quality, result.now, 100, 2, 5);
    assert.equal(result.transition, 'fallback');
});

test('resuming resets the sample window and preserves the current profile', () => {
    const quality = createPerformanceManager('mobile');
    quality.reset('auto', 0);
    feed(quality, 0, 100, 1, 45);
    quality.pause(120000);
    assert.equal(quality.stats.fps, 0);
    const result = feed(quality, 120000, 100, 1, 45);
    assert.equal(result.transition, undefined);
    assert.equal(quality.level, 'mobile');
});
