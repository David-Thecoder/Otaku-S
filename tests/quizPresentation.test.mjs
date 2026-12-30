import test from 'node:test';
import assert from 'node:assert/strict';

const progressRatio = (current, total) => total > 0 ? Math.min(1, Math.max(0, current / total)) : 0;
const timerTone = seconds => seconds <= 5 ? 'danger' : seconds <= 10 ? 'warning' : 'normal';

test('progress is bounded', () => { assert.equal(progressRatio(3, 10), .3); assert.equal(progressRatio(12, 10), 1); assert.equal(progressRatio(1, 0), 0); });
test('timer urgency is deterministic', () => { assert.equal(timerTone(30), 'normal'); assert.equal(timerTone(10), 'warning'); assert.equal(timerTone(5), 'danger'); });
