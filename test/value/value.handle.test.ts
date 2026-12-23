import {expect, test} from 'vite-plus/test';
import {getValue, hasValue, type ResultLike, setValue} from '../../src';
import {valueFixture} from '../.fixtures/value.fixture';
import {hasValueResult} from '../../src/internal/value/has';

const {nested} = valueFixture;

test('getValue', () => {
	expect(getValue(nested, 'a.c.d')).toBe(nested.a.c.d);

	expect(getValue(nested, '')).toBe(undefined);
	expect(getValue(nested, 'a.B.1.C.1', true)).toBe(undefined);
	expect(getValue(nested, 'a.b.99.c')).toBe(undefined);
	expect(getValue(nested, 'a.c.d.e')).toBe(undefined);

	expect(getValue(nested, '__proto__')).toBe(undefined);
	expect(getValue(nested, 'constructor')).toBe(undefined);
	expect(getValue(nested, 'prototype')).toBe(undefined);
});

test('hasValue', () => {
	expect(hasValue.get).toBe(hasValueResult);

	expect(hasValue(nested, 'a.c.d')).toBe(true);
	expect(hasValue(nested, 'a.C.d', true)).toBe(true);
	expect(hasValue(nested, 'a.C.d', false)).toBe(false);
	expect(hasValue(nested, 'a.C.d', 'blah' as never)).toBe(false);

	expect(hasValue(nested, '')).toBe(false);
	expect(hasValue(nested, 'a.B.1.C.1', true)).toBe(false);
	expect(hasValue(nested, 'a.b.99.c')).toBe(false);

	expect(hasValue(nested, '__proto__')).toBe(false);
	expect(hasValue(nested, 'constructor')).toBe(false);
	expect(hasValue(nested, 'prototype')).toBe(false);

	let result: ResultLike<unknown, unknown> = hasValueResult(nested, 'a.c.d');

	expect(result.ok && result.value === 123).toBe(true);

	result = hasValueResult(nested, '');

	expect(result.ok === false && result.error === 'Expected path to be a string').toBe(true);

	result = hasValueResult(nested, 'a.B.1.C.1', true);

	expect(result.ok === false && result.error === 'Expected property to exist in object').toBe(true);

	result = hasValueResult(nested, 'a.b.99.c');

	expect(result.ok === false && result.error === 'Expected property to exist in object').toBe(true);

	result = hasValueResult(nested, 'a.c.d.e');

	expect(result.ok === false && result.error === 'Expected property to exist in object').toBe(true);

	result = hasValueResult(nested, '__proto__');

	expect(result.ok === false && result.error === 'Access to this property is not allowed').toBe(
		true,
	);

	result = hasValueResult(nested, 'constructor');

	expect(result.ok === false && result.error === 'Access to this property is not allowed').toBe(
		true,
	);

	result = hasValueResult('blah' as never, 'a.b.c.d');

	expect(result.ok === false && result.error === 'Expected data to be an object').toBe(true);
});

test('setValue', () => {
	expect(setValue(nested, '', undefined)).toBe(nested);
	expect(nested.update).toBe(0);

	setValue(nested, 'update', current => current + 1);
	setValue(nested, 'in.a.NeStEd.array.3', 123, true);
	setValue(nested, 'in.a.nested.map.3', 123);
	setValue(nested, 'in.a.NeStEd.object.3', 123, true);
	setValue(nested, 'in.a.nested.set.3', 123);
	setValue(nested, 'in.a.nEw.array.5', 123);

	expect(nested.update).toBe(1);
	expect(nested.in.a.nested.array[3]).toEqual(123);
	expect(nested.in.a.nested.map.get('3')).toEqual(undefined);
	expect((nested.in.a.nested.object as never)['3']).toEqual(123);

	setValue(nested, 'change.hmm.huh', 123);
	setValue(nested, 'update', current => current * 5);

	// @ts-expect-error - Testing created objects
	expect(nested.change.hmm.huh).toEqual(123);
	expect(nested.update).toBe(5);

	setValue(nested, 'change.hmm.0.id', 123);
	setValue(nested, 'update', current => current ** 2);

	// @ts-expect-error - Testing created arrays
	expect(nested.change.hmm[0].id).toEqual(123);
	expect(nested.update).toBe(25);

	expect(nested.in.a.nested.set.has(123)).toBe(false);

	let setArray = Array.from(nested.in.a.nested.set);

	expect(setArray.length).toBe(0);
	expect(setArray[0]).toEqual(undefined);

	setValue(nested, 'in.a.nested.set.0', 456);

	expect(nested.in.a.nested.set.has(123)).toBe(false);
	expect(nested.in.a.nested.set.has(456)).toBe(false);

	setArray = Array.from(nested.in.a.nested.set);

	expect(setArray.length).toBe(0);
	expect(setArray[0]).toEqual(undefined);

	// @ts-expect-error - Testing created objects
	expect(nested.in.a.nEw.array[5]).toEqual(123);

	setValue(nested, '__proto__', 123);
	setValue(nested, 'constructor', 123);
	setValue(nested, 'prototype', 123);

	expect(nested.constructor).toBe(nested.constructor);

	// @ts-expect-error - Testing JS internals
	expect(nested.__proto__).toBe(nested.__proto__);
	// @ts-expect-error - Testing JS internals
	expect(nested.prototype).toBe(nested.prototype);
});

test('setValue: ignore case', () => {
	expect(setValue({A: null}, 'a.b', 9, true)).toEqual({A: {b: 9}});
	expect(setValue({A: 1}, 'a.b', 9, true)).toEqual({A: {b: 9}});
	expect(setValue({X: {A: null}}, 'x.a.0.c', 9, true)).toEqual({X: {A: [{c: 9}]}});

	expect(setValue({A: null}, 'a.b', 9)).toEqual({A: null, a: {b: 9}});
	expect(setValue({}, 'A.B', 9, true)).toEqual({a: {b: 9}});
});

test('setValue: unsafe paths', () => {
	const paths = [
		'a.__proto__.b',
		'a.constructor',
		'a[prototype].b',
		'Constructor.prototype.polluted',
	];

	for (const path of paths) {
		const data: Record<string, unknown> = {};

		expect(setValue(data, path, 123)).toBe(data);

		// Nothing is written, not even the path leading up to the unsafe part
		expect(Object.keys(data)).toEqual([]);
		expect(Object.getPrototypeOf(data)).toBe(Object.prototype);
	}

	expect(({} as Record<string, unknown>).b).toBeUndefined();
	expect(({} as Record<string, unknown>).polluted).toBeUndefined();
});

test('setValue: large index', () => {
	const data: Record<string, unknown> = {};

	setValue(data, 'items.100000000.name', 'value');

	const items = data.items as unknown[];

	// A sparse array, not one filled with a hundred million `undefined` values
	expect(items.length).toBe(100_000_001);
	expect(Object.keys(items)).toEqual(['100000000']);
	expect(getValue(data, 'items.100000000.name')).toBe('value');
});

test('getValue: repeated paths', () => {
	const data = {Outer: {Inner: [1, {Value: 'x'}]}};

	// Parsed paths are reused, so the same path must keep working, with and without ignoring case
	for (let index = 0; index < 3; index += 1) {
		expect(getValue(data, 'Outer.Inner.1.Value')).toBe('x');
		expect(getValue(data, 'Outer.Inner[1].Value')).toBe('x');
		expect(getValue(data, 'outer.inner.1.value')).toBeUndefined();
		expect(getValue(data, 'outer.inner.1.value', true)).toBe('x');
		expect(getValue(data, 'OUTER.INNER.1.VALUE', true)).toBe('x');
	}
});
