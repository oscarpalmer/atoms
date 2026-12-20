import {expect, test} from 'vite-plus/test';
import {lazy, queue} from '../../src';
import {QUEUE_MESSAGE_CALLBACK} from '../../src/models/queue.model';
import {queueFixture} from '../.fixtures/queue.fixture';

const {asynchronous, synchronous} = queueFixture;

test('autostart', () =>
	new Promise<void>(done => {
		const queued = queue(asynchronous, {autostart: false});

		const now = Date.now();
		const values: number[] = [];

		let last: number;

		for (let index = 0; index < 5; index += 1) {
			void queued.add([index]).promise.then(value => {
				values.push(value);

				last = Date.now();
			});
		}

		expect(queued.autostart).toBe(false);
		expect(values).toEqual([]);

		expect(queue(asynchronous, {autostart: true}).autostart).toBe(true);
		expect(queue(asynchronous, {autostart: 'blah' as never}).autostart).toBe(true);

		setTimeout(() => {
			expect(values).toEqual([]);
			expect(last).toBeUndefined();

			queued.resume();
			queued.resume();
		}, 500);

		setTimeout(() => {
			expect(values).toEqual([0, 1, 2, 3, 4]);
			expect(last - now).toBeGreaterThanOrEqual(450 + 500);
			expect(last - now).toBeLessThan(550 + 500);

			done();
		}, 1100);
	}));

test('callback', () => {
	expect(() => queue('blah' as never)).toThrow(QUEUE_MESSAGE_CALLBACK);
});

test('concurrency', () =>
	new Promise<void>(done => {
		const queued = queue(asynchronous, {concurrency: 100});

		const now = Date.now();
		const values: number[] = [];

		let last: number;

		for (let index = 0; index < 5; index += 1) {
			void queued.add([index]).promise.then(value => {
				values.push(value);

				last = Date.now();
			});
		}

		expect(queued.concurrency).toBe(100);
		expect(values).toEqual([]);

		expect(queue(asynchronous, {concurrency: 0}).concurrency).toBe(1);
		expect(queue(asynchronous, {concurrency: -1}).concurrency).toBe(1);
		expect(queue(asynchronous, {concurrency: 'blah' as never}).concurrency).toBe(1);

		setTimeout(() => {
			expect(values).toEqual([0, 1, 2, 3, 4]);
			expect(last - now).toBeGreaterThanOrEqual(50);
			expect(last - now).toBeLessThan(150);

			done();
		}, 150);
	}));

test('maximum size', () => {
	const queued = queue(synchronous, {
		autostart: false,
		maximum: 2,
	});

	void queued.add([0]).promise.catch(() => {});
	void queued.add([1]).promise.catch(() => {});

	expect(queued.maximum).toBe(2);
	expect(() => queued.add([2])).toThrow('Queue has reached its maximum size');

	expect(queue(synchronous, {maximum: -99}).maximum).toBe(0);
	expect(queue(synchronous, {maximum: 'blah' as never}).maximum).toBe(0);

	queued.clear();
});

test('onIdle', async () => {
	const events: string[] = [];

	const queued = queue(asynchronous, {
		onIdle() {
			events.push('queue');
		},
	});

	const promises = [1, 2].map(value =>
		queued
			.add([value], {
				onIdle() {
					events.push(`idle ${value}`);
				},
			})
			.promise.then(() => {
				events.push(`item ${value}`);
			}),
	);

	await Promise.all(promises);
	await wait();

	expect(events).toEqual(['item 1', 'item 2', 'queue', 'idle 1', 'idle 2']);

	// Already idle, so nothing should be called
	queued.clear();
	queued.resume();

	await wait();

	expect(events.length).toBe(5);

	// Item callbacks are only called once, while queue callbacks are called each time
	await queued.add([3]).promise;
	await wait();

	expect(events.slice(5)).toEqual(['queue']);
});

test('onIdle: adding items', async () => {
	let idled = 0;

	const queued = queue(synchronous, {
		onIdle() {
			idled += 1;
		},
	});

	await queued.add([1]).promise;
	await queued.add([2]).promise;

	expect(idled).toBe(0);

	let last: Promise<unknown> | undefined;

	void queued.add([3], {
		onIdle() {
			last = queued.add([4]).promise;
		},
	});

	await wait();

	expect(await last).toBe(await synchronous(4));

	await wait();

	expect(idled).toBe(2);

	// Item callbacks should wait if the queue callback adds more items
	const events: string[] = [];

	const refilled = queue(synchronous, {
		onIdle() {
			events.push('queue');

			if (events.length === 1) {
				void refilled.add([6]);
			}
		},
	});

	void refilled.add([5], {
		onIdle() {
			events.push('item');
		},
	});

	await wait();

	expect(events).toEqual(['queue', 'queue', 'item']);
});

test('onIdle: clear + remove', async () => {
	let idled = 0;

	const queued = queue(synchronous, {
		autostart: false,
		onIdle() {
			idled += 1;
		},
	});

	const item = queued.add([1]);

	item.promise.catch(() => {});

	queued.remove(item.id);

	await wait();

	expect(idled).toBe(1);

	queued.add([2]).promise.catch(() => {});
	queued.add([3]).promise.catch(() => {});

	queued.clear();

	await wait();

	expect(idled).toBe(2);
});

test('onIdle: error', async () => {
	let idled = 0;

	const queued = queue(synchronous, {
		onIdle() {
			idled += 1;

			throw new Error('Queue');
		},
	});

	void queued.add([1], {
		onIdle() {
			throw new Error('Item');
		},
	});

	await wait();

	expect(idled).toBe(1);
	expect(queued.active).toBe(false);

	expect(await queued.add([2]).promise).toBe(await synchronous(2));
});

test('onIdle: error, asynchronous', async () => {
	let idled = 0;

	const queued = queue(synchronous, {
		async onIdle() {
			idled += 1;

			throw new Error('Queue');
		},
	});

	// Unhandled rejections fail the test run, so the errors need to be swallowed
	void queued.add([1], {
		async onIdle() {
			idled += 1;

			throw new Error('Item');
		},
	});

	await wait();

	expect(idled).toBe(2);
	expect(queued.active).toBe(false);

	expect(await queued.add([2]).promise).toBe(await synchronous(2));
});

test('onIdle: lazy promises', async () => {
	let idled = 0;

	const queued = queue(synchronous, {
		onIdle: () =>
			lazy(async () => {
				idled += 1;
			}),
	});

	// Rejections from returned lazy promises are swallowed after starting them
	await queued.add([1], {
		onIdle: () =>
			lazy(async () => {
				idled += 1;

				throw new Error('Item');
			}),
	}).promise;

	await wait();

	expect(idled).toBe(2);
});

test('onIdle: running', async () => {
	let running = 0;

	const active: number[] = [];

	const queued = queue(
		async (time: number) => {
			running += 1;

			await wait(time);

			running -= 1;
		},
		{
			concurrency: 2,
			onIdle() {
				active.push(running);
			},
		},
	);

	void queued.add([50]);
	void queued.add([10]);

	await wait(100);

	expect(active).toEqual([0]);

	void queued.add([25]);
	void queued.add([25]);

	queued.add([25]).promise.catch(() => {});
	queued.clear();

	// Results are kept until the queue is resumed, so it should not be idle while paused
	queued.pause();

	await wait(50);

	expect(active).toEqual([0]);

	queued.resume();

	await wait();

	expect(active).toEqual([0, 0]);
});

function wait(time?: number): Promise<void> {
	return new Promise(resolve => setTimeout(resolve, time ?? 0));
}
