import {expect, test} from 'vite-plus/test';
import {clone} from '../../src';

test('array', () => {
	const data = [1, 'a', true];
	const cloned = clone(data);

	expect(cloned).not.toBe(data);

	cloned.push('b');

	expect(data[3]).toBe(undefined);

	const sparse: number[] = [];

	sparse[0] = 1;
	sparse[2] = 3;

	const clonedSparse = clone(sparse);

	expect(clonedSparse).not.toBe(sparse);
	expect(clonedSparse).toHaveLength(3);
	expect(clonedSparse[0]).toBe(1);
	expect(clonedSparse[2]).toBe(3);
	expect(1 in clonedSparse).toBe(false);

	const trailing: number[] = [1];

	trailing.length = 3;

	const clonedTrailing = clone(trailing);

	expect(clonedTrailing).toHaveLength(3);
	expect(clonedTrailing[0]).toBe(1);
	expect(1 in clonedTrailing).toBe(false);
	expect(2 in clonedTrailing).toBe(false);
});

test('map', () => {
	const data = new Map([
		['a', 1],
		['b', 2],
	]);
	const cloned = clone(data);

	expect(cloned).not.toBe(data);

	cloned.set('c', 3);

	expect(data.get('c')).toBe(undefined);
});

test('set', () => {
	const data = new Set([1, 2, 3]);
	const cloned = clone(data);

	expect(cloned).not.toBe(data);

	cloned.add(4);

	expect(data.has(4)).toBe(false);
});

test('typed array', () => {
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

	const constructors = [
		Uint8Array,
		Uint8ClampedArray,
		Uint16Array,
		Uint32Array,
		Int8Array,
		Int16Array,
		Int32Array,
		Float32Array,
		Float64Array,
		BigUint64Array,
		BigInt64Array,
	];

	const {length} = arrays;

	for (let index = 0; index < length; index += 1) {
		const array = arrays[index];
		const cloned = clone(array);

		expect(cloned).not.toBe(array);
		expect(cloned).toBeInstanceOf(constructors[index]);
		expect(cloned).toEqual(array);
	}
});
