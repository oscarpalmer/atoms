import {expect, test} from 'vite-plus/test';
import {keyedQueue, queue} from '../../src';
import {QUEUE_MESSAGE_KEY} from '../../src/models/queue.model';

test('queue, keyed', () =>
	new Promise<void>(done => {
		expect(queue.keyed).toBe(keyedQueue);

		const keyed = keyedQueue(
			(key: string, value: number) =>
				new Promise<void>(resolve => {
					setTimeout(() => {
						result[key] ??= [];

						result[key].push(value);

						resolve();
					}, 100);
				}),
			{
				autostart: false,
				concurrency: 1,
				maximum: 3,
			},
		);

		expect(() => keyedQueue('blah' as never)).toThrow();

		const result: Record<string, number[]> = {};

		expect(keyed.active).toEqual([]);
		expect(keyed.autostart).toBe(false);
		expect(keyed.concurrency).toBe(1);
		expect(keyed.empty).toEqual([]);
		expect(keyed.full).toEqual([]);
		expect(keyed.items).toEqual({});
		expect(keyed.keys).toEqual([]);
		expect(keyed.maximum).toBe(3);
		expect(keyed.paused).toEqual([]);
		expect(keyed.queues).toBe(0);

		keyed.add('a', [1]).promise.catch(() => {});
		keyed.add('a', [2]).promise.catch(() => {});
		keyed.add('a', [3]).promise.catch(() => {});

		keyed.add('b', [1]).promise.catch(() => {});
		keyed.add('b', [2]).promise.catch(() => {});
		keyed.add('b', [3]).promise.catch(() => {});

		expect(() => keyed.add('a', [4])).toThrow();
		expect(() => keyed.add('b', [4])).toThrow();

		expect(keyed.active).toEqual([]);
		expect(keyed.autostart).toBe(false);
		expect(keyed.concurrency).toBe(1);
		expect(keyed.empty).toEqual([]);
		expect(keyed.items).toEqual({a: 3, b: 3});
		expect(keyed.full).toEqual(['a', 'b']);
		expect(keyed.keys).toEqual(['a', 'b']);
		expect(keyed.maximum).toBe(3);
		expect(keyed.paused).toEqual(['a', 'b']);
		expect(keyed.queues).toBe(2);

		expect(result).toEqual({});

		keyed.resume();

		setTimeout(() => {
			keyed.pause('a');
			keyed.pause();
		}, 75);

		setTimeout(() => {
			expect(keyed.active).toEqual([]);
			expect(keyed.autostart).toBe(false);
			expect(keyed.concurrency).toBe(1);
			expect(keyed.empty).toEqual([]);
			expect(keyed.items).toEqual({a: 2, b: 2});
			expect(keyed.full).toEqual([]);
			expect(keyed.keys).toEqual(['a', 'b']);
			expect(keyed.maximum).toBe(3);
			expect(keyed.paused).toEqual(['a', 'b']);
			expect(keyed.queues).toBe(2);

			expect(result).toEqual({
				a: [1],
				b: [1],
			});

			keyed.remove('a', 3);
			keyed.remove('b');
			keyed.remove('c');

			keyed.resume('a');
			keyed.resume('b');

			expect(() => keyed.add(123 as never, [1])).toThrow(QUEUE_MESSAGE_KEY);
		}, 125);

		setTimeout(() => {
			expect(keyed.active).toEqual([]);
			expect(keyed.autostart).toBe(false);
			expect(keyed.concurrency).toBe(1);
			expect(keyed.empty).toEqual(['a']);
			expect(keyed.items).toEqual({a: 0});
			expect(keyed.full).toEqual([]);
			expect(keyed.keys).toEqual(['a']);
			expect(keyed.maximum).toBe(3);
			expect(keyed.paused).toEqual([]);
			expect(keyed.queues).toBe(1);

			keyed.clear();
			keyed.remove();

			expect(keyed.active).toEqual([]);
			expect(keyed.autostart).toBe(false);
			expect(keyed.concurrency).toBe(1);
			expect(keyed.empty).toEqual([]);
			expect(keyed.items).toEqual({});
			expect(keyed.full).toEqual([]);
			expect(keyed.keys).toEqual([]);
			expect(keyed.maximum).toBe(3);
			expect(keyed.paused).toEqual([]);
			expect(keyed.queues).toBe(0);

			expect(result).toEqual({
				a: [1, 2],
				b: [1],
			});

			done();
		}, 500);
	}));

test('is: status', async () => {
	const keyed = keyedQueue(async (_: string) => wait(25), {maximum: 1});

	// No queues
	for (const method of ['isActive', 'isEmpty', 'isFull', 'isPaused'] as const) {
		expect(keyed[method]()).toBe(method === 'isEmpty');
		expect(keyed[method]('a')).toBe(method === 'isEmpty');

		expect(() => keyed[method](123 as never)).toThrow(QUEUE_MESSAGE_KEY);
		expect(() => keyed[method]('')).toThrow(QUEUE_MESSAGE_KEY);
	}

	// Checking a key should not create a queue for it
	expect(keyed.keys).toEqual([]);

	// Running item in `a`; running and waiting items in `b`
	const items = [keyed.add('a', []), keyed.add('b', []), keyed.add('b', [])];

	expect(keyed.isActive()).toBe(true);
	expect(keyed.isActive('a')).toBe(true);
	expect(keyed.isActive('b')).toBe(true);
	expect(keyed.isActive('c')).toBe(false);

	// Only `true` when all queues are empty
	expect(keyed.isEmpty()).toBe(false);
	expect(keyed.isEmpty('a')).toBe(true);
	expect(keyed.isEmpty('b')).toBe(false);

	expect(keyed.isFull()).toBe(true);
	expect(keyed.isFull('a')).toBe(false);
	expect(keyed.isFull('b')).toBe(true);

	expect(keyed.isPaused()).toBe(false);

	await Promise.all(items.map(item => item.promise));
	await wait();

	keyed.pause('b');

	expect(keyed.isActive()).toBe(false);
	expect(keyed.isActive('a')).toBe(false);

	expect(keyed.isEmpty()).toBe(true);
	expect(keyed.isEmpty('b')).toBe(true);
	expect(keyed.isFull()).toBe(false);

	expect(keyed.isPaused()).toBe(true);
	expect(keyed.isPaused('a')).toBe(false);
	expect(keyed.isPaused('b')).toBe(true);
});

test('keyedQueue.toJSON', () => {
	function roundTrip(value: unknown): unknown {
		return JSON.parse(JSON.stringify(value));
	}

	const keyed = keyedQueue(async (_: string) => {}, {autostart: false, maximum: 1});

	expect(roundTrip(keyed)).toStrictEqual({
		active: [],
		empty: [],
		full: [],
		items: {},
		keys: [],
		paused: [],
		queues: 0,
	});

	void keyed.add('first', []);

	expect(roundTrip(keyed)).toStrictEqual({
		active: [],
		empty: [],
		full: ['first'],
		items: {first: 1},
		keys: ['first'],
		paused: ['first'],
		queues: 1,
	});
});

test('cleanup', async () => {
	let peak = 0;
	let running = 0;

	const callback = async (_: string) => {
		running += 1;
		peak = Math.max(peak, running);

		await wait(25);

		running -= 1;
	};

	const keyed = keyedQueue(callback, {cleanup: true});

	await keyed.add('a', []).promise;
	await wait();

	expect(keyed.keys).toEqual([]);

	// A queue with running items should be kept, to respect its concurrency
	void keyed.add('a', []);

	keyed.clear('a');

	expect(keyed.keys).toEqual(['a']);

	await keyed.add('a', []).promise;
	await wait();

	expect(peak).toBe(1);
	expect(keyed.keys).toEqual([]);

	// Paused queues should be kept until resumed
	keyed.add('a', []).promise.catch(() => {});
	keyed.add('b', []).promise.catch(() => {});

	keyed.pause('a');

	await wait(50);

	keyed.clear();

	expect(keyed.keys).toEqual(['a']);

	keyed.resume();

	expect(keyed.keys).toEqual([]);

	const kept = keyedQueue(callback);

	await kept.add('a', []).promise;
	await wait();

	expect(kept.keys).toEqual(['a']);
});

test('onIdle', async () => {
	const idled: string[] = [];

	const keyed = keyedQueue(async (_: string, time: number) => wait(time), {
		cleanup: true,
		onIdle(key) {
			idled.push(key);
		},
	});

	void keyed.add('a', [50]);
	void keyed.add('b', [10]);

	await wait(100);

	expect(idled).toEqual(['b', 'a']);

	// Replaced queues should not affect, or be mistaken for, the new one
	void keyed.add('a', [10]);

	keyed.remove('a');

	const {promise} = keyed.add('a', [50]);

	await wait(25);

	expect(idled).toEqual(['b', 'a']);
	expect(keyed.keys).toEqual(['a']);

	await promise;
	await wait();

	expect(idled).toEqual(['b', 'a', 'a']);
	expect(keyed.keys).toEqual([]);
});

function wait(time?: number): Promise<void> {
	return new Promise(resolve => setTimeout(resolve, time ?? 0));
}
