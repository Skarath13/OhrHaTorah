import assert from 'node:assert/strict';
import test from 'node:test';
import { shabbatRefresh } from './shabbatRefresh.ts';
import {
    addCalendarDays,
    formatCongregationDate,
    formatCongregationTime,
    getNextFridayDate
} from './shabbatDetails.ts';

test('next Friday follows the congregation calendar across Pacific midnight', () => {
    const lateFridayPacific = new Date('2026-08-15T06:59:59.000Z');
    const startOfSaturdayPacific = new Date('2026-08-15T07:00:00.000Z');

    assert.equal(getNextFridayDate(lateFridayPacific), '2026-08-14');
    assert.equal(getNextFridayDate(startOfSaturdayPacific), '2026-08-21');
});

test('calendar offsets stay date-only and do not inherit the device timezone', () => {
    assert.equal(addCalendarDays('2026-08-14', 7), '2026-08-21');
    assert.equal(addCalendarDays('2026-12-25', 7), '2027-01-01');
});

test('candle lighting values render in the congregation timezone', () => {
    const candleLighting = '2026-08-14T19:21:00-07:00';

    assert.equal(formatCongregationDate(candleLighting), 'Aug 14, 2026');
    assert.equal(formatCongregationTime(candleLighting), '7:21 p.m.');
    assert.equal(formatCongregationTime('2026-08-15T09:05:00-07:00'), '9:05 a.m.');
});

function refreshControls() {
    const ownerDocument = { activeElement: null as unknown };
    const attributes = new Map<string, string>();
    const region = {
        ownerDocument,
        setAttribute(name: string, value: string) { attributes.set(name, value); },
        focus() { ownerDocument.activeElement = this; },
    } as unknown as HTMLElement;
    const retry = {
        hidden: true, textContent: 'Retry',
        setAttribute: region.setAttribute, addEventListener() {},
    } as unknown as HTMLButtonElement;
    return { ownerDocument, attributes, region, retry };
}

test('a stalled Shabbat lookup releases the widget and a focused retry recovers in place', async t => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const { region, retry, ownerDocument, attributes } = refreshControls();
    let requests = 0;
    let failures = 0;
    const refresh = shabbatRefresh(region, retry, async signal => {
        if (++requests === 1) {
            await new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(signal.reason)));
        }
    }, () => failures++);
    const stalled = refresh();
    assert.equal(attributes.get('aria-busy'), 'true');
    await refresh();
    assert.equal(requests, 1);
    t.mock.timers.tick(12_000);
    await stalled;
    assert.equal(failures, 1);
    assert.equal(retry.hidden, false);
    assert.equal(attributes.get('aria-disabled'), 'false');
    ownerDocument.activeElement = retry;
    const next = refresh();
    assert.equal(retry.textContent, 'Retrying…');
    await next;
    assert.equal(attributes.get('aria-busy'), 'false');
    assert.equal(retry.hidden, true);
    assert.equal(ownerDocument.activeElement, region);
    assert.equal(retry.textContent, 'Retry');
});

test('a failed week cancels its companion and a later automatic refresh leaves focus alone', async () => {
    const { region, retry, ownerDocument } = refreshControls();
    let first: AbortSignal | undefined;
    const refresh = shabbatRefresh(region, retry, async signal => {
        if (first) return;
        first = signal;
        throw new Error('Incomplete week');
    }, () => {});
    await refresh();
    assert.ok(first?.aborted);
    assert.equal(retry.hidden, false);
    await refresh();
    assert.equal(retry.hidden, true);
    assert.equal(ownerDocument.activeElement, null);
});
