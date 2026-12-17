import {expect, test} from 'vite-plus/test';
import {
	isArrayOrPlainObject,
	isAsyncFunction,
	isConstructor,
	isEmpty,
	isInstanceOf,
	isKey,
	isNonArrayOrPlainObject,
	isNonAsyncFunction,
	isNonConstructor,
	isNonEmpty,
	isNonInstanceOf,
	isNonKey,
	isNonNullable,
	isNonNullableOrEmpty,
	isNonNullableOrWhitespace,
	isNonNumber,
	isNonNumerical,
	isNonObject,
	isNonPlainObject,
	isNonPrimitive,
	isNonPromise,
	isNonPropertyKey,
	isNonSafeNumber,
	isNonTemplateStringsArray,
	isNonThenable,
	isNonTypedArray,
	isNullable,
	isNullableOrEmpty,
	isNullableOrWhitespace,
	isNumber,
	isNumerical,
	isObject,
	isPlainObject,
	isPrimitive,
	isPromise,
	isPropertyKey,
	isSafeNumber,
	isTemplateStringsArray,
	isThenable,
	isTypedArray,
} from '../src';
import {isFixture} from './.fixtures/is.fixture';

const {values, length} = isFixture;

test('isArrayOrPlainObject', () => {
	const expected = Array.from({length}, (_, index) => [2, 15, 16].includes(index));

	let index = 0;

	for (; index < length; index += 1) {
		expect(isArrayOrPlainObject(values[index])).toBe(expected[index]);
		expect(isNonArrayOrPlainObject(values[index])).not.toBe(expected[index]);
	}
});

test('isAsyncFunction', () => {
	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isAsyncFunction(value)).toBe(false);
		expect(isNonAsyncFunction(value)).toBe(true);
	}

	const asyncFunctions = [async function () {}, async () => {}];

	for (const fn of asyncFunctions) {
		expect(isAsyncFunction(fn)).toBe(true);
		expect(isNonAsyncFunction(fn)).toBe(false);
	}
});

test('isConstructor', () => {
	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isConstructor(value)).toBe(false);
		expect(isNonConstructor(value)).toBe(true);
	}

	const constructors = [Array, Object, Map, Set, Date, RegExp, Promise, Error];

	for (const constructor of constructors) {
		expect(isConstructor(constructor)).toBe(true);
		expect(isNonConstructor(constructor)).toBe(false);
	}
});

test('isEmpty', () => {
	for (let index = 0; index < length; index += 1) {
		const result = index < 3 || index === 4 || index === 15 || index > 17;
		const value = values[index];

		expect(isEmpty(value)).toBe(result);
		expect(isNonEmpty(value)).not.toBe(result);
	}

	const items = [
		[],
		[null],
		[undefined],
		[123],
		{},
		{key: null},
		{key: undefined},
		{key: 123},
		new Map(),
		new Set(),
		new Map([['key', null]]),
		new Set([undefined]),
		new Map([['key', 123]]),
		new Set([123]),
	];

	const result = [
		true,
		true,
		true,
		false,
		true,
		true,
		true,
		false,
		true,
		true,
		true,
		true,
		false,
		false,
	];

	for (let index = 0; index < items.length; index += 1) {
		const item = items[index];

		expect(isEmpty(item)).toBe(result[index]);
		expect(isNonEmpty(item)).not.toBe(result[index]);
	}
});

test('isInstanceOf', () => {
	for (let index = 0; index < length; index += 1) {
		const result = index === 2 || index === 3 || index > 14;
		const value = values[index];

		expect(isInstanceOf(Object, value)).toBe(result);
		expect(isNonInstanceOf(Object, value)).not.toBe(result);
	}

	const items = [[], {}, new Map(), new Set(), new Date(), /test/, Promise.resolve(), new Error()];

	for (let index = 0; index < items.length; index += 1) {
		const item = items[index];

		expect(isInstanceOf(Object, item)).toBe(true);
		expect(isNonInstanceOf(Object, item)).toBe(false);
	}
});

test('isKey', () => {
	const indices = [4, 5, 6, 7, 8, 9, 10, 11];

	for (let index = 0; index < length; index += 1) {
		const result = indices.includes(index);
		const value = values[index];

		expect(isKey(value)).toBe(result);
		expect(isNonKey(value)).not.toBe(result);
	}
});

test('isNonNullable', () => {
	const expected = Array.from({length}, (_, index) => index > 1);

	for (let index = 0; index < length; index += 1) {
		expect(isNonNullable(values[index])).toBe(expected[index]);
	}
});

test('isNullable', () => {
	const expected = Array.from({length}, (_, index) => index < 2);

	for (let index = 0; index < length; index += 1) {
		expect(isNullable(values[index])).toBe(expected[index]);
	}
});

test('isNullableOrEmpty', () => {
	const values = [
		undefined,
		null,
		'',
		[],
		{},
		new Map(),
		new Set(),
		' ',
		'123',
		'123.456',
		'test',
		0,
		123,
		123.456,
		true,
		false,
		Symbol('test'),
		[1, 2, 3],
		() => {},
		() => 'hello, world',
	];

	const expected = Array.from({length}, (_, index) => index < 7);

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isNullableOrEmpty(value)).toBe(expected[index]);
		expect(isNonNullableOrEmpty(value)).not.toBe(expected[index]);
	}
});

test('isNullableOrWhitespace', () => {
	const values = [
		undefined,
		null,
		'',
		' ',
		[],
		{},
		new Map(),
		new Set(),
		'123',
		'123.456',
		'test',
		0,
		123,
		123.456,
		true,
		false,
		Symbol('test'),
		[1, 2, 3],
		() => {},
		() => 'hello, world',
	];

	const expected = Array.from({length}, (_, index) => index < 8);

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isNullableOrWhitespace(value)).toBe(expected[index]);
		expect(isNonNullableOrWhitespace(value)).not.toBe(expected[index]);
	}
});

test('isNumber', () => {
	const expected = Array.from({length}, (_, index) => [9, 10, 11].includes(index));

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isNumber(value)).toBe(expected[index]);
		expect(isNonNumber(value)).not.toBe(expected[index]);
	}
});

test('isNumerical', () => {
	const expected = Array.from({length}, (_, index) => [6, 7, 9, 10, 11].includes(index));

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isNumerical(value)).toBe(expected[index]);
		expect(isNonNumerical(value)).not.toBe(expected[index]);
	}
});

test('isObject', () => {
	const expected = Array.from(
		{length},
		(_, index) => index === 2 || index === 3 || index === 17 || index > 14,
	);

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isObject(value)).toBe(expected[index]);
		expect(isNonObject(value)).not.toBe(expected[index]);
	}
});

test('isPlainObject', () => {
	const expected = Array.from({length}, (_, index) => index === 15);

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isPlainObject(value)).toBe(expected[index]);
		expect(isNonPlainObject(value)).not.toBe(expected[index]);
	}
});

test('isPrimitive', () => {
	const expected = Array.from({length}, (_, index) => index !== 2 && index !== 3 && index < 15);

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isPrimitive(value)).toBe(expected[index]);
		expect(isNonPrimitive(value)).not.toBe(expected[index]);
	}
});

test('isPropertyKey', () => {
	const invalid = [undefined, null, false, true, 123n, {}, [], () => {}, new Map(), new Set()];

	let {length} = invalid;

	for (let index = 0; index < length; index += 1) {
		const value = invalid[index];

		expect(isPropertyKey(value)).toBe(false);
		expect(isNonPropertyKey(value)).toBe(true);
	}

	const valid = [123, 'foo bar', Symbol('foo baz')];

	length = valid.length;

	for (let index = 0; index < length; index += 1) {
		const value = valid[index];

		expect(isPropertyKey(value)).toBe(true);
		expect(isNonPropertyKey(value)).toBe(false);
	}
});

test('isPromise', () => {
	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isPromise(value)).toBe(false);
		expect(isNonPromise(value)).toBe(true);
	}

	const promises = [Promise.resolve(123), new Promise(() => {}), (async () => {})()];

	for (const promise of promises) {
		expect(isPromise(promise)).toBe(true);
		expect(isNonPromise(promise)).toBe(false);
	}
});

test('isSafeNumber', () => {
	const expected = Array.from({length}, (_, index) => [9, 10, 11].includes(index));

	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isSafeNumber(value)).toBe(expected[index]);
		expect(isNonSafeNumber(value)).not.toBe(expected[index]);
	}

	const safe = [-0, -123.456, Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER];

	for (const value of safe) {
		expect(isSafeNumber(value)).toBe(true);
		expect(isNonSafeNumber(value)).toBe(false);
	}

	const unsafe = [
		Number.MIN_SAFE_INTEGER - 1,
		Number.MAX_SAFE_INTEGER + 1,
		Number.NEGATIVE_INFINITY,
		Number.POSITIVE_INFINITY,
		Number.NaN,
		123n,
	];

	for (const value of unsafe) {
		expect(isSafeNumber(value)).toBe(false);
		expect(isNonSafeNumber(value)).toBe(true);
	}
});

test('isTemplateStringsArray', () => {
	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isTemplateStringsArray(value)).toBe(false);
		expect(isNonTemplateStringsArray(value)).toBe(true);
	}

	function tester(strings: TemplateStringsArray) {
		expect(isTemplateStringsArray(strings)).toBe(true);
		expect(isNonTemplateStringsArray(strings)).toBe(false);
	}

	// oxlint-disable-next-line no-unused-expressions Actually used, so no worries
	tester``;
});

test('isThenable', () => {
	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isThenable(value)).toBe(false);
		expect(isNonThenable(value)).toBe(true);
	}

	const thenables = [
		Promise.resolve(123),
		new Promise(() => {}),
		(async () => {})(),
		// Testing thenable behavior
		// oxlint-disable-next-line unicorn/no-thenable
		{then: () => {}},
	];

	for (const thenable of thenables) {
		expect(isThenable(thenable)).toBe(true);
		expect(isNonThenable(thenable)).toBe(false);
	}
});

test('isTypedArray', () => {
	for (let index = 0; index < length; index += 1) {
		const value = values[index];

		expect(isTypedArray(value)).toBe(false);
		expect(isNonTypedArray(value)).toBe(true);
	}

	const arrays = [
		new Uint8Array([1, 2, 3]),
		new Uint8ClampedArray([1, 2, 3]),
		new Uint16Array([1, 2, 3]),
		new Uint32Array([1, 2, 3]),
		new Int8Array([1, 2, 3]),
		new Int16Array([1, 2, 3]),
		new Int32Array([1, 2, 3]),
		new Float32Array([1, 2, 3]),
		new Float64Array([1, 2, 3]),
		new BigUint64Array([1n, 2n, 3n]),
		new BigInt64Array([1n, 2n, 3n]),
	];

	for (let index = 0; index < arrays.length; index += 1) {
		const array = arrays[index];

		expect(isTypedArray(array)).toBe(true);
		expect(isNonTypedArray(array)).toBe(false);
	}
});
