import {expect, test} from 'vite-plus/test';
import {clone, equal, initializeEqualizer} from '../../src';
import {equalFixture} from '../.fixtures/equal.fixture';
import {TestNotFoundError, TestTimeoutError} from '../.fixtures/result.fixture';

const {
	anyValues,
	arrayBuffers,
	dataViews,
	dates,
	errors,
	primitives,
	references,
	strings,
	symbols,
} = equalFixture;

test('any', () => {
	expect(equal.initialize).toBe(initializeEqualizer);

	const equalizer = initializeEqualizer({
		relaxedNullish: true,
	});

	const {length} = anyValues;

	for (let outerIndex = 0; outerIndex < length; outerIndex += 1) {
		const outer = anyValues[outerIndex];

		for (let innerIndex = 0; innerIndex < length; innerIndex += 1) {
			const inner = anyValues[innerIndex];

			expect(equal(outer, inner)).toBe(outerIndex === innerIndex);

			expect(equalizer.compare(outer, inner)).toBe(
				(outerIndex < 2 && innerIndex < 2) || outerIndex === innerIndex,
			);
		}
	}
});

test('array buffer', () => {
	expect(equal(arrayBuffers[0], arrayBuffers[1])).toBe(true);
	expect(equal(arrayBuffers[0], arrayBuffers[2])).toBe(false);

	expect(equal(new Uint8Array([1, 2, 3]).buffer, new Uint8Array([1, 2, 3]).buffer)).toBe(true);
	expect(equal(new Uint8Array([1, 2, 3]).buffer, new Uint8Array([1, 2, 4]).buffer)).toBe(false);
});

test('circular', () => {
	const first: Record<string, unknown> = {value: 1};
	const second: Record<string, unknown> = {value: 1};
	const third: Record<string, unknown> = {value: 2};

	first.self = first;
	second.self = second;
	third.self = third;

	expect(equal(first, second)).toBe(true);
	expect(equal(first, third)).toBe(false);

	const firstParent: Record<string, unknown> = {name: 'parent'};
	const secondParent: Record<string, unknown> = {name: 'parent'};

	firstParent.child = {name: 'child', parent: firstParent};
	secondParent.child = {name: 'child', parent: secondParent};

	expect(equal(firstParent, secondParent)).toBe(true);

	(secondParent.child as Record<string, unknown>).name = 'other';

	expect(equal(firstParent, secondParent)).toBe(false);

	const firstArray: unknown[] = [1];
	const secondArray: unknown[] = [1];

	firstArray.push(firstArray);
	secondArray.push(secondArray);

	expect(equal(firstArray, secondArray)).toBe(true);

	const firstMap = new Map<string, unknown>([['value', 1]]);
	const secondMap = new Map<string, unknown>([['value', 1]]);

	firstMap.set('self', firstMap);
	secondMap.set('self', secondMap);

	expect(equal(firstMap, secondMap)).toBe(true);

	secondMap.set('value', 2);

	expect(equal(firstMap, secondMap)).toBe(false);
});

test('data view', () => {
	expect(equal(dataViews[0], dataViews[1])).toBe(true);
	expect(equal(dataViews[0], dataViews[2])).toBe(false);
	expect(equal(dataViews[3], dataViews[4])).toBe(false);

	const bytes = new Uint8Array([1, 2, 3, 1, 2, 3]).buffer;

	// Only the bytes within each view are compared
	expect(equal(new DataView(bytes, 0, 3), new DataView(bytes, 3, 3))).toBe(true);
	expect(equal(new DataView(bytes, 0, 3), new DataView(bytes, 1, 3))).toBe(false);
});

test('date', () => {
	expect(equal(dates[0], dates[1])).toBe(true);
	expect(equal(dates[0], dates[2])).toBe(false);
});

test('error', () => {
	expect(equal(errors[0], errors[1])).toBe(true);
	expect(equal(errors[0], errors[2])).toBe(false);
});

test('error: properties', () => {
	const first = Object.assign(new Error('failure'), {code: 'A'});
	const second = Object.assign(new Error('failure'), {code: 'A'});
	const third = Object.assign(new Error('failure'), {code: 'B'});

	expect(equal(first, second)).toBe(true);
	expect(equal(first, third)).toBe(false);
	expect(equal(first, third, {ignoreKeys: ['code']})).toBe(true);
	expect(equal(first, new Error('failure'))).toBe(false);

	expect(equal(new TestNotFoundError({id: 1}), new TestNotFoundError({id: 1}))).toBe(true);
	expect(equal(new TestNotFoundError({id: 1}), new TestNotFoundError({id: 2}))).toBe(false);
	expect(equal(new TestNotFoundError({id: 1}), new TestTimeoutError())).toBe(false);

	expect(
		equal(
			new TestTimeoutError({cause: new TestNotFoundError({id: 1})}),
			new TestTimeoutError({cause: new TestNotFoundError({id: 1})}),
		),
	).toBe(true);

	expect(
		equal(
			new TestTimeoutError({cause: new TestNotFoundError({id: 1})}),
			new TestTimeoutError({cause: new TestNotFoundError({id: 2})}),
		),
	).toBe(false);
});

test('object', () => {
	expect(equal({a: 1, b: 2}, {a: 1, b: 2})).toBe(true);
	expect(equal({a: 1, b: 2}, {b: 2, a: 1})).toBe(true);
	expect(equal({a: 1, b: 2}, {a: 1, b: 3})).toBe(false);
	expect(equal({a: 1, b: 2}, {a: 1})).toBe(false);
});

test('object: many keys', () => {
	const obj = {
		a: 1,
		b: 2,
		c: 3,
		d: 4,
		e: 5,
		f: 6,
		g: 7,
		h: 8,
		i: 9,
		j: 10,
		l: 11,
		m: 12,
		n: 13,
		o: 14,
		p: 15,
		q: 16,
		r: 17,
		s: 18,
		t: 19,
		u: 20,
		v: 21,
		w: 22,
		x: 23,
		y: 24,
		z: 25,
	};

	expect(equal(obj, obj)).toBe(true);
	expect(equal(obj, {...obj})).toBe(true);
	expect(equal(obj, {...obj, o: 99})).toBe(false);
});

test('object: symbol keys', () => {
	const hidden = Symbol('hidden');
	const shown = Symbol('shown');

	const value: Record<PropertyKey, unknown> = {a: 1, [shown]: {b: 2}};

	Object.defineProperty(value, hidden, {enumerable: false, value: 3});

	// Only enumerable symbol keys are compared, like string keys _(and like `clone` copies them)_
	expect(equal(value, clone(value))).toBe(true);
	expect(equal(clone(value), value)).toBe(true);

	expect(equal(value, {a: 1, [shown]: {b: 2}})).toBe(true);
	expect(equal(value, {a: 1, [shown]: {b: 3}})).toBe(false);
	expect(equal(value, {a: 1})).toBe(false);

	// A symbol key that is enumerable on only one side is not a match
	const other: Record<PropertyKey, unknown> = {a: 1};

	Object.defineProperty(other, shown, {enumerable: false, value: {b: 2}});

	expect(equal(value, other)).toBe(false);
	expect(equal(other, value)).toBe(false);

	// Same symbol keys, in a different order
	const extra = Symbol('extra');

	expect(equal({[shown]: 1, [extra]: 2}, {[extra]: 2, [shown]: 1})).toBe(true);
	expect(equal({[shown]: 1, [extra]: 2}, {[extra]: 2, [hidden]: 1})).toBe(false);
});

test('options', () => {
	const symbol = Symbol('test');

	const firstObject = {[symbol]: 99, 1: 'x', a: 1, b: 2};
	const secondObject = {[symbol]: 99, 1: 'x', a: 1, b: 2, c: 3};

	expect(equal(firstObject, secondObject)).toBe(false);

	expect(equal(firstObject, secondObject, {ignoreKeys: 'c'})).toBe(true);
	expect(equal(firstObject, secondObject, {ignoreKeys: ['c']})).toBe(true);
	expect(equal(firstObject, secondObject, {ignoreKeys: /^c/})).toBe(true);
	expect(equal(firstObject, secondObject, {ignoreKeys: [/^c/]})).toBe(true);

	// Ignored keys in both objects, with different values and positions
	expect(equal({a: 1, c: 1}, {a: 1, c: 2}, {ignoreKeys: 'c'})).toBe(true);
	expect(equal({c: 1, a: 1}, {a: 1, c: 2}, {ignoreKeys: /^c/})).toBe(true);
	expect(equal({a: 1, c: 1}, {a: 2, c: 1}, {ignoreKeys: 'c'})).toBe(false);

	const firstString = 'alpha';
	const secondString = 'aLpHa';

	expect(equal(firstString, secondString)).toBe(false);
	expect(equal(firstString, secondString, {ignoreCase: 123} as never)).toBe(false);
	expect(equal(firstString, secondString, false)).toBe(false);
	expect(equal(firstString, secondString, true)).toBe(true);
	expect(equal(firstString, secondString, {ignoreCase: true})).toBe(true);
});

test('primitive', () => {
	for (const [first, second, result] of primitives) {
		expect(equal(first, second)).toBe(result as never);
	}

	expect(equal(strings[0], strings[1])).toBe(false);
	expect(equal(strings[0], strings[1], true)).toBe(true);
});

test('regular expression', () => {
	expect(equal(/foo/, /foo/)).toBe(true);
	expect(equal(/foo/g, /foo/i)).toBe(false);
	expect(equal(/foo/, /bar/)).toBe(false);
});

test('shared array buffer', () => {
	const first = new SharedArrayBuffer(4);
	const second = new SharedArrayBuffer(4);

	expect(equal(first, second)).toBe(true);
	expect(equal(first, new ArrayBuffer(4))).toBe(false);

	new Uint8Array(second)[0] = 1;

	expect(equal(first, second)).toBe(false);

	// Browsers only define 'SharedArrayBuffer' in cross-origin isolated contexts
	const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'SharedArrayBuffer');

	Reflect.deleteProperty(globalThis, 'SharedArrayBuffer');

	try {
		expect(equal(new Date(0), new Date(0))).toBe(true);
		expect(equal(new Map([[1, 2]]), new Map([[1, 2]]))).toBe(true);
	} finally {
		Object.defineProperty(globalThis, 'SharedArrayBuffer', descriptor as PropertyDescriptor);
	}
});

test('symbol', () => {
	expect(equal(symbols[0], symbols[0])).toBe(true);
	expect(equal(symbols[0], symbols[1])).toBe(false);
});

test('references', () => {
	expect(equal(references[0], references[0])).toBe(true);
	expect(equal(references[0], references[1])).toBe(false);
});
