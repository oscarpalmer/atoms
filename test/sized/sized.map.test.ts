import {expect, test} from 'vite-plus/test';
import {SizedMap} from '../../src';
import {sizedFixture} from '../.fixtures/sized.fixture';

const {actualMax, joinMap, niceMax} = sizedFixture;

const entries: [number, string][] = [
	[0, 'a'],
	[1, 'b'],
	[2, 'c'],
];

test('clear', () => {
	const map = new SizedMap<unknown, string>(entries);

	map.clear();

	expect(map.size).toBe(0);

	// Keys added after clearing are still moved, even if the key is `undefined`
	map.set(undefined, 'd');
	map.set(3, 'e');
	map.get(undefined);

	expect(joinMap(map)).toBe('3:e; undefined:d');
});

test('create with entries', () => {
	const map = new SizedMap(entries);

	expect(map.full).toBe(false);
	expect(map.maximum).toBe(niceMax);
	expect(map.size).toBe(3);
	expect(joinMap(map)).toBe('0:a; 1:b; 2:c');
});

test('create with maximum', () => {
	const map = new SizedMap(2);

	expect(map.full).toBe(false);
	expect(map.maximum).toBe(2);
	expect(map.size).toBe(0);
});

test('create with more entries than maximum', () => {
	const map = new SizedMap([...entries, [3, 'd'], [4, 'e']], 3);

	expect(map.full).toBe(true);
	expect(map.maximum).toBe(3);
	expect(map.size).toBe(3);
	expect(joinMap(map)).toBe('2:c; 3:d; 4:e');
});

test('create with too large maximum', () => {
	expect(new SizedMap(actualMax + 1).maximum).toBe(actualMax);
});

test('delete newest key', () => {
	const map = new SizedMap<unknown, string>([[undefined, 'a'], ...entries]);

	map.delete(2);

	// With no newest key, `undefined` must not be mistaken for it and skip being moved
	map.get(undefined);

	expect(joinMap(map)).toBe('0:a; 1:b; undefined:a');
});

test('full', () => {
	const map = new SizedMap(2);

	map.set(0, 'a');

	expect(map.full).toBe(false);

	map.set(1, 'b');

	expect(map.full).toBe(true);
});

test('get missing key', () => {
	const map = new SizedMap(entries);

	expect(map.get(123)).toBeUndefined();
	expect(joinMap(map)).toBe('0:a; 1:b; 2:c');
});

test('get newest key', () => {
	const map = new SizedMap(entries, 3);

	expect(map.get(2)).toBe('c');
	expect(joinMap(map)).toBe('0:a; 1:b; 2:c');
});

test('get older key', () => {
	const map = new SizedMap(entries, 3);

	expect(map.get(1)).toBe('b');
	expect(joinMap(map)).toBe('0:a; 2:c; 1:b');
});

test('get protects key from eviction', () => {
	const map = new SizedMap(entries, 3);

	map.get(0);
	map.set(3, 'd');

	expect(joinMap(map)).toBe('2:c; 0:a; 3:d');
});

test('onEviction', () => {
	const evicted: [number, string][] = [];

	const map = new SizedMap(entries, {
		maximum: 3,
		onEviction: (key, value) => {
			evicted.push([key, value]);
		},
	});

	// Getting, replacing, deleting, and filling up do not evict anything
	map.get(0);
	map.set(1, 'd');
	map.delete(2);
	map.set(3, 'e');

	expect(evicted).toEqual([]);

	map.set(4, 'f');

	expect(evicted).toEqual([[0, 'a']]);

	map.clear();

	expect(evicted).toHaveLength(1);
});

test('onEviction called after update', () => {
	let keys: number[] = [];

	const map: SizedMap<number, string> = new SizedMap(entries, {
		maximum: 3,
		onEviction: () => {
			keys = [...map.keys()];
		},
	});

	map.set(3, 'd');

	expect(keys).toEqual([1, 2, 3]);
});

test('onEviction invalid', () => {
	const map = new SizedMap(entries, {
		maximum: 3,
		onEviction: 123 as never,
	});

	map.set(3, 'd');

	expect(joinMap(map)).toBe('1:b; 2:c; 3:d');
});

test('onEviction setting key', () => {
	const map: SizedMap<unknown, unknown> = new SizedMap<unknown, unknown>(entries, {
		maximum: 3,
		onEviction: key => {
			map.set('last', key);
		},
	});

	map.set(3, 'd');

	// Adding `last` for the first time evicts another key, which then replaces its value
	expect(joinMap(map)).toBe('2:c; 3:d; last:1');
});

test('onEviction throwing', () => {
	const error = new Error('test');

	const map = new SizedMap(entries, {
		maximum: 3,
		onEviction: () => {
			throw error;
		},
	});

	expect(() => map.set(3, 'd')).toThrow(error);
	expect(joinMap(map)).toBe('1:b; 2:c; 3:d');
});

test('onEviction undefined key', () => {
	const evicted: unknown[][] = [];

	const map = new SizedMap<unknown, unknown>([[undefined, undefined]], {
		maximum: 1,
		onEviction: (...parameters) => {
			evicted.push(parameters);
		},
	});

	map.set(0, 'a');

	expect(evicted).toEqual([[undefined, undefined]]);
});

test('onEviction without entries', () => {
	const evicted: unknown[][] = [];

	const options = {
		maximum: 1,
		onEviction: (...parameters: unknown[]) => {
			evicted.push(parameters);
		},
	};

	for (const map of [new SizedMap(options), new SizedMap(undefined, options)]) {
		map.set(0, 'a');
		map.set(1, 'b');
	}

	expect(evicted).toEqual([
		[0, 'a'],
		[0, 'a'],
	]);
});

test('peek', () => {
	const map = new SizedMap(entries, 3);

	expect(map.peek(0)).toBe('a');
	expect(map.peek(123)).toBeUndefined();

	// Unlike `get`, peeking at an older key does not move it
	expect(joinMap(map)).toBe('0:a; 1:b; 2:c');
});

test('set existing key', () => {
	const map = new SizedMap(entries, 3);

	map.set(1, 'd');

	expect(joinMap(map)).toBe('0:a; 2:c; 1:d');
});

test('set when full', () => {
	const map = new SizedMap(entries, 3);

	map.set(3, 'd');

	expect(map.full).toBe(true);
	expect(map.size).toBe(3);
	expect(joinMap(map)).toBe('1:b; 2:c; 3:d');
});
