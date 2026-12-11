import {expect, test} from 'vite-plus/test';
import {clone, getValue, initializeCloner, type PlainObject} from '../../src';

test('array buffer', () => {
	const data = new ArrayBuffer(8);
	const cloned = clone(data);

	expect(cloned).not.toBe(data);
	expect(cloned.byteLength).toBe(data.byteLength);
});

test('data view', () => {
	const data = new DataView(new ArrayBuffer(8));
	const cloned = clone(data);

	expect(cloned).not.toBe(data);
	expect(cloned.byteLength).toBe(data.byteLength);
	expect(cloned.byteOffset).toBe(data.byteOffset);
});

test('date', () => {
	const data = new Date();
	const cloned = clone(data);

	expect(cloned).not.toBe(data);
	expect(cloned.getTime()).toBe(data.getTime());

	cloned.setFullYear(2000);

	expect(data.getFullYear()).not.toBe(cloned.getFullYear());
});

test('function', () => {
	const data = () => {};
	const cloned = clone(data);

	expect(cloned).toBe(undefined);
});

test('nested', () => {
	const data = {
		bigint: 123n,
		boolean: true,
		null: null,
		date: new Date(),
		number: 123,
		string: 'hello, world',
		undefined: undefined,
	};

	const cloned = clone(data);

	expect(cloned).not.toBe(data);

	expect(cloned.bigint).toBe(data.bigint);
	expect(cloned.boolean).toBe(data.boolean);
	expect(cloned.date).not.toBe(data.date);
	expect(cloned.date.getTime()).toBe(data.date.getTime());
	expect(cloned.null).toBe(data.null);
	expect(cloned.number).toBe(data.number);
	expect(cloned.string).toBe(data.string);
	expect(cloned.undefined).toBe(data.undefined);

	data.bigint = 456n;
	data.boolean = false;
	data.date.setFullYear(2000);
	data.number = 456;
	data.string = 'goodbye, world';

	expect(cloned.bigint).not.toBe(data.bigint);
	expect(cloned.boolean).not.toBe(data.boolean);
	expect(cloned.date.getFullYear()).not.toBe(data.date.getFullYear());
	expect(cloned.number).not.toBe(data.number);
	expect(cloned.string).not.toBe(data.string);
});

test('node', () => {
	const data = document.createElement('div');
	const cloned = clone(data);

	expect(cloned).not.toBe(data);

	cloned.textContent = 'A node';

	expect(data.textContent).toBe('');
});

test('object keys', () => {
	const symbol = Symbol('key');

	const data = JSON.parse(
		'{"__proto__": {"polluted": true}, "constructor": 1, "prototype": 2}',
	) as PlainObject;

	Object.defineProperty(data, 'hidden', {enumerable: false, value: 3});

	data[symbol] = {value: 4};

	const cloned = clone(data);

	// An own '__proto__' key is copied as a key, not used as the clone's prototype
	expect(Object.getPrototypeOf(cloned)).toBe(Object.prototype);
	expect(Object.hasOwn(cloned, '__proto__')).toBe(true);
	expect(cloned['__proto__']).toEqual({polluted: true});
	expect(cloned['__proto__']).not.toBe(data['__proto__']);

	expect(cloned.constructor).toBe(1);
	expect(cloned.prototype).toBe(2);

	expect(Object.hasOwn(cloned, 'hidden')).toBe(false);

	expect(cloned[symbol]).toEqual({value: 4});
	expect(cloned[symbol]).not.toBe(data[symbol]);

	expect(({} as PlainObject).polluted).toBeUndefined();
});

test('primitive', () => {
	const primitives = [null, undefined, true, 1, BigInt(1), 'foo'];

	const replacements = [undefined, null, false, 2, BigInt(2), 'bar'];

	for (const data of primitives) {
		const index = primitives.indexOf(data);

		let cloned = clone(data);

		expect(cloned).toBe(data);

		cloned = replacements[index];

		expect(cloned).not.toBe(data);
	}
});

test('regular expression', () => {
	const data = /test/;
	const cloned = clone(data);

	expect(cloned).not.toBe(data);
});

test('symbol', () => {
	const data = Symbol('abc');
	const cloned = clone(data);

	expect(cloned).not.toBe(data);
	expect(cloned.description).toBe(data.description);

	expect(initializeCloner({copySymbols: true}).clone(data)).toBe(data);
});

test('depth', () => {
	const values = [
		[1, 2, 3],
		{a: 1, b: 2},
		new ArrayBuffer(8),
		new DataView(new ArrayBuffer(8)),
		new Map([
			['a', 1],
			['b', 2],
		]),
		document.createElement('div'),
		/test/,
		new Set([1, 2, 3]),
		new Int8Array([1, 2, 3]),
		new WeakMap(),
		new WeakSet(),
	];

	for (const value of values) {
		const data: PlainObject = {};
		const parts: number[] = [];

		let current = data;

		for (let index = 0; index < 1_000; index += 1) {
			parts.push(index);

			if (index === 999) {
				current[index] = value;

				current = current[index] as PlainObject;
			} else {
				current = current[index] = {};
			}
		}

		const cloned = clone(data);

		const key = parts.join('.');

		const last = getValue(cloned, key) as PlainObject;

		expect(last).toBe(value);
	}
});

test('references', () => {
	const values = [
		[],
		{},
		[1, 2, 3],
		{a: 1, b: 2},
		new ArrayBuffer(8),
		new DataView(new ArrayBuffer(8)),
		new Map([
			['a', 1],
			['b', 2],
		]),
		document.createElement('div'),
		/test/,
		new Set([1, 2, 3]),
		new Int8Array([1, 2, 3]),
		new WeakMap(),
		new WeakSet(),
	];

	for (const value of values) {
		const index = values.indexOf(value);

		const data = {
			value,
			nested: {
				value,
			},
		};

		const cloned = clone(data);

		expect(cloned).not.toBe(data);

		if (values.length - index < 3) {
			expect(cloned.value).toBe(data.value);
			expect(cloned.nested.value).toBe(data.nested.value);
		} else {
			expect(cloned.value).not.toBe(data.value);
			expect(cloned.nested.value).not.toBe(data.nested.value);
		}

		expect(cloned.value).toEqual(data.value);
		expect(cloned.nested.value).toEqual(data.nested.value);

		expect(cloned.value).toBe(cloned.nested.value);
	}
});
