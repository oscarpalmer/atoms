import {expect, test} from 'vite-plus/test';
import {lazy, memoize, noop} from '../../src';

test('memoize: asynchronous', async () => {
	const memoized = memoize(async (value: number) => {
		if (value === 99) {
			throw new Error();
		}

		return value * 2;
	});

	expect(memoized.maximum).toBe(1024);
	expect(memoized.size).toBe(0);

	expect(await memoized.run(2)).toBe(4);
	expect(await memoized.run(3)).toBe(6);

	expect(memoized.size).toBe(2);

	expect(await memoized.run(2)).toBe(4);
	expect(await memoized.run(3)).toBe(6);

	expect(memoized.size).toBe(2);

	await expect(memoized.run(99)).rejects.toThrow();

	memoized.clear();

	expect(memoized.size).toBe(0);
});

test('memoize: defaults', () => {
	expect(memoize(noop).maximum).toBe(1024);
	expect(memoize(noop, {cacheSize: 128}).maximum).toBe(128);
	expect(memoize(noop, 0 as never).maximum).toBe(1024);
	expect(memoize(noop, {cacheSize: -1}).maximum).toBe(1024);
	expect(memoize(noop, {cacheSize: 'blah' as never}).maximum).toBe(1024);
	expect(memoize(noop, {}).maximum).toBe(1024);
});

test('memoize: error', () => {
	expect(() => memoize('blah' as never)).toThrow();
});

test('memoize: key parts', () => {
	let count = 0;

	const memoized = memoize((...parameters: unknown[]) => {
		count += 1;

		return parameters.length;
	});

	const object = {id: 1};
	const symbol = Symbol('key');

	// Each set of parameters must get its own key, without colliding with any other set
	const parameters: unknown[][] = [
		[],
		[''],
		['n1_n2'],
		[1, 2],
		[1n, 2n],
		['1', '2'],
		['a_b'],
		['a', 'b'],
		[true, false],
		[false, true],
		[undefined, undefined],
		[null, null],
		[symbol, symbol],
		[object, object],
		[object, {id: 1}],
		[noop, noop],
	];

	const {length} = parameters;

	for (let index = 0; index < length; index += 1) {
		expect(memoized.run(...parameters[index])).toBe(parameters[index].length);
	}

	expect(count).toBe(length);
	expect(memoized.size).toBe(length);

	for (let index = 0; index < length; index += 1) {
		expect(memoized.has(...parameters[index])).toBe(true);
		expect(memoized.get(...parameters[index])).toBe(parameters[index].length);
		expect(memoized.run(...parameters[index])).toBe(parameters[index].length);
	}

	expect(count).toBe(length);

	// Symbols and objects are keyed by identity, not by description or structure
	expect(memoized.has(Symbol('key'), Symbol('key'))).toBe(false);
	expect(memoized.has({id: 1}, {id: 1})).toBe(false);

	expect(memoized.delete(symbol, symbol)).toBe(true);
	expect(memoized.delete(symbol, symbol)).toBe(false);
	expect(memoized.has(symbol, symbol)).toBe(false);

	expect(memoized.size).toBe(length - 1);

	// Clearing also releases symbol identifiers, so symbols are keyed anew
	memoized.clear();

	expect(memoized.has(symbol, symbol)).toBe(false);
	expect(memoized.run(symbol, symbol)).toBe(2);
	expect(memoized.has(symbol, symbol)).toBe(true);
	expect(memoized.has(Symbol('key'), Symbol('key'))).toBe(false);
	expect(count).toBe(length + 1);
});

test('memoize: cache key', () => {
	const memoized = memoize((_: string, value: number) => value * 2);

	expect(memoized.run('a_x', 2)).toBe(4);
	expect(memoized.run('b_y', 2)).toBe(4);
	expect(memoized.run('a_x', 3)).toBe(6);
	expect(memoized.run('b_y', 3)).toBe(6);

	expect(memoized.size).toBe(4);

	expect(memoized.has('a_x', 2)).toBe(true);
	expect(memoized.has('b_y', 2)).toBe(true);
	expect(memoized.has('a_x', 3)).toBe(true);
	expect(memoized.has('b_y', 3)).toBe(true);

	expect(memoized.get('a_x', 2)).toBe(4);
	expect(memoized.get('b_y', 2)).toBe(4);
	expect(memoized.get('a_x', 3)).toBe(6);
	expect(memoized.get('b_y', 3)).toBe(6);
});

test('memoize: promise in synchronous', () => {
	const memoized = memoize((value: number) => Promise.resolve(value * 2));

	expect(() => memoized.run(2)).toThrow();
});

test('memoize: synchronous', () => {
	const memoized = memoize((value: number) => value * 2);

	expect(memoized.maximum).toBe(1024);
	expect(memoized.size).toBe(0);

	expect(memoized.has(2)).toBe(false);
	expect(memoized.has(3)).toBe(false);
	expect(memoized.get(2)).toBeUndefined();
	expect(memoized.get(3)).toBeUndefined();

	expect(memoized.run(2)).toBe(4);
	expect(memoized.run(3)).toBe(6);
	expect(memoized.size).toBe(2);

	expect(memoized.has(2)).toBe(true);
	expect(memoized.has(3)).toBe(true);
	expect(memoized.get(2)).toBe(4);
	expect(memoized.get(3)).toBe(6);

	expect(memoized.run(2)).toBe(4);
	expect(memoized.run(3)).toBe(6);

	expect(memoized.delete(2)).toBe(true);

	expect(memoized.size).toBe(1);

	expect(memoized.has(2)).toBe(false);
	expect(memoized.has(3)).toBe(true);
	expect(memoized.get(2)).toBeUndefined();
	expect(memoized.get(3)).toBe(6);

	memoized.clear();

	expect(memoized.size).toBe(0);

	expect(memoized.has(2)).toBe(false);
	expect(memoized.has(3)).toBe(false);
	expect(memoized.get(2)).toBeUndefined();
	expect(memoized.get(3)).toBeUndefined();

	const keyed = memoize((_: string, value: number) => value * 3);

	expect(keyed.run('a', 2)).toBe(6);
	expect(keyed.run('b', 2)).toBe(6);
	expect(keyed.run('a', 3)).toBe(9);
	expect(keyed.run('b', 3)).toBe(9);

	expect(keyed.size).toBe(4);

	expect(keyed.has('a', 2)).toBe(true);
	expect(keyed.has('b', 2)).toBe(true);
	expect(keyed.has('a', 3)).toBe(true);
	expect(keyed.has('b', 3)).toBe(true);

	expect(keyed.get('a', 2)).toBe(6);
	expect(keyed.get('b', 2)).toBe(6);
	expect(keyed.get('a', 3)).toBe(9);
	expect(keyed.get('b', 3)).toBe(9);

	keyed.delete('a', 2);
	keyed.delete('b', 2);
	keyed.delete('a', 3);
	keyed.delete('b', 3);

	expect(keyed.size).toBe(0);

	expect(keyed.has('a', 2)).toBe(false);
	expect(keyed.has('b', 2)).toBe(false);
	expect(keyed.has('a', 3)).toBe(false);
	expect(keyed.has('b', 3)).toBe(false);

	expect(keyed.get('a', 2)).toBeUndefined();
	expect(keyed.get('b', 2)).toBeUndefined();
	expect(keyed.get('a', 3)).toBeUndefined();
	expect(keyed.get('b', 3)).toBeUndefined();

	const callbacked = memoize(value => value ** 2, {
		cacheKey: value => value % 2 === 0,
	});

	expect(callbacked.run(2)).toBe(4);
	expect(callbacked.run(4)).toBe(4);
	expect(callbacked.run(3)).toBe(9);
	expect(callbacked.run(5)).toBe(9);

	expect(callbacked.size).toBe(2);

	expect(callbacked.has(2)).toBe(true);
	expect(callbacked.has(3)).toBe(true);

	expect(callbacked.get(2)).toBe(4);
	expect(callbacked.get(4)).toBe(4);
	expect(callbacked.get(3)).toBe(9);
	expect(callbacked.get(5)).toBe(9);

	callbacked.delete(2);
	callbacked.delete(3);

	expect(callbacked.size).toBe(0);

	expect(callbacked.has(2)).toBe(false);
	expect(callbacked.has(3)).toBe(false);

	expect(callbacked.get(2)).toBeUndefined();
	expect(callbacked.get(3)).toBeUndefined();
});

test('memoize: asynchronous deduplication', async () => {
	let count = 0;

	const memoized = memoize(async (value: number) => {
		count += 1;

		await new Promise(resolve => setTimeout(resolve, 10));

		return value * 2;
	});

	const results = await Promise.all([memoized.run(2), memoized.run(2), memoized.run(2)]);

	expect(results).toEqual([4, 4, 4]);
	expect(count).toBe(1);
	expect(memoized.size).toBe(1);
	expect(memoized.get(2)).toBeInstanceOf(Promise);

	expect(await memoized.run(2)).toBe(4);
	expect(count).toBe(1);
});

test('memoize: asynchronous rejection', async () => {
	let count = 0;

	const memoized = memoize(async (value: number) => {
		count += 1;

		if (count < 3) {
			throw new Error('Test error');
		}

		return value;
	});

	await expect(memoized.run(1)).rejects.toThrow('Test error');
	await Promise.resolve();

	expect(memoized.has(1)).toBe(false);
	expect(memoized.size).toBe(0);

	await expect(memoized.run(1)).rejects.toThrow('Test error');
	await expect(memoized.run(1)).resolves.toBe(1);

	expect(memoized.has(1)).toBe(true);
	expect(count).toBe(3);
});

test('memoize: asynchronous rejection after replacement', async () => {
	const rejectors: Array<(reason: unknown) => void> = [];
	const resolvers: Array<(value: number) => void> = [];

	let count = 0;

	const memoized = memoize(
		async () =>
			new Promise<number>((resolve, reject) => {
				count += 1;

				if (count === 1) {
					rejectors.push(reject);
				} else {
					resolvers.push(resolve);
				}
			}),
		{cacheKey: () => 'key'},
	);

	const first = memoized.run();

	memoized.clear();

	const second = memoized.run();

	rejectors[0](new Error('Test error'));

	await expect(first).rejects.toThrow('Test error');

	// Any parameters map to the same cache key
	expect(memoized.has()).toBe(true);

	resolvers[0](123);

	expect(await second).toBe(123);
	expect(await memoized.run()).toBe(123);
	expect(count).toBe(2);
});

test('memoize: synchronous lazy promises are not started', async () => {
	let called = 0;

	const memoized = memoize(() =>
		lazy(async () => {
			called += 1;
		}),
	);

	expect(() => memoized.run()).toThrow();

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(called).toBe(0);
});

test('memoize: synchronous rejected promises are not unhandled', async () => {
	const memoized = memoize(() => Promise.reject(new Error('Test error')));

	expect(() => memoized.run()).toThrow();

	await new Promise(resolve => setTimeout(resolve, 10));
});
