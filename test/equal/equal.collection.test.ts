import {expect, test} from 'vite-plus/test';
import {equal} from '../../src';
import {equalFixture} from '../.fixtures/equal.fixture';

const {maps, sets, typedArrays} = equalFixture;

test('array', () => {
	expect(equal([1, 2, 3], [1, 2, 3])).toBe(true);
	expect(equal([1, 2, 3], [3, 2, 1])).toBe(false);
	expect(equal([1, 2, 3], [1, 2])).toBe(false);

	const first_1 = Array.from({length: 100}, (_, index) => index);
	const second_1 = Array.from({length: 100}, (_, index) => index);

	second_1[2] = second_1[2] + 1;

	expect(equal(first_1, second_1)).toBe(false);

	const first_2 = Array.from({length: 100}, (_, index) => index);
	const second_2 = Array.from({length: 100}, (_, index) => index);

	second_2[98] = second_2[98] + 1;

	expect(equal(first_2, second_2)).toBe(false);

	const first_3 = Array.from({length: 100}, (_, index) => index);
	const second_3 = Array.from({length: 100}, (_, index) => index);

	second_3[50] = 9999;

	expect(equal(first_3, second_3)).toBe(false);

	const first_4 = Array.from({length: 10_000}, (_, index) => index);
	const second_4 = Array.from({length: 10_000}, (_, index) => index);

	second_4[9999] = second_4[9999] + 1;

	expect(equal(first_4, second_4)).toBe(false);
});

test('map', () => {
	const [first, second] = maps;

	expect(equal(first, second)).toBe(true);

	second.set('d', 4);

	expect(equal(first, second)).toBe(false);

	first.set('e', 5);

	expect(equal(first, second)).toBe(false);

	first.delete('e');
	second.delete('d');

	first.set('a', 99);

	expect(equal(first, second)).toBe(false);
});

test('set', () => {
	let [first, second] = sets[0];

	expect(equal(first, second)).toBe(true);

	second.add(4);

	expect(equal(first, second)).toBe(false);

	[first, second] = sets[1];

	expect(equal(first, second)).toBe(false);

	const firstNested = new Set([{id: 1}, {id: 2}]);
	const secondNested = new Set([{id: 2}, {id: 1}]);

	expect(equal(firstNested, secondNested)).toBe(true);
	expect(equal(new Set([{id: 1}]), new Set([{id: 2}]))).toBe(false);

	// A failed candidate comparison inside a set must not count as a match later on
	const one = {value: 1};
	const two = {value: 2};

	const otherOne = {value: 1};
	const otherTwo = {value: 2};

	expect(
		equal(
			{set: new Set([one, two]), item: one},
			{set: new Set([otherTwo, otherOne]), item: otherTwo},
		),
	).toBe(false);

	expect(
		equal(
			{set: new Set([one, two]), item: one},
			{set: new Set([otherTwo, otherOne]), item: otherOne},
		),
	).toBe(true);
});

test('set: options', () => {
	// Without options, primitives are matched by identity
	expect(equal(new Set(['A']), new Set(['a']))).toBe(false);
	expect(equal(new Set([null]), new Set([undefined]))).toBe(false);

	// Strings are matched case-insensitively when ignoring case
	// @ts-expect-error Testing boolean option, which is only typed for strings
	expect(equal(new Set(['A', 'b']), new Set(['B', 'a']), true)).toBe(true);
	expect(equal(new Set(['A', 'b']), new Set(['B', 'a']), {ignoreCase: true})).toBe(true);
	expect(equal(new Set(['A', 'b']), new Set(['B', 'c']), {ignoreCase: true})).toBe(false);

	// Nullish values are matched to each other when relaxed
	expect(equal(new Set([null, 1]), new Set([1, undefined]), {relaxedNullish: true})).toBe(true);
	expect(equal(new Set([null, 1]), new Set([1, 2]), {relaxedNullish: true})).toBe(false);

	// Each value can only be matched once, even if it is equal to more than one value
	expect(equal(new Set(['A', 'a']), new Set(['a', 'b']), {ignoreCase: true})).toBe(false);
	expect(equal(new Set(['A', 'a']), new Set(['a', 'A']), {ignoreCase: true})).toBe(true);
	expect(equal(new Set([null, undefined]), new Set([null, 1]), {relaxedNullish: true})).toBe(false);

	// Other primitives and objects are unaffected by the options
	expect(equal(new Set(['A', 1, {id: 1}]), new Set([{id: 1}, 1, 'a']), {ignoreCase: true})).toBe(
		true,
	);

	expect(equal(new Set(['A', 1]), new Set(['a', 2]), {ignoreCase: true})).toBe(false);

	const equalizer = equal.initialize({ignoreCase: true, relaxedNullish: true});

	expect(equalizer.compare(new Set(['A', null]), new Set([undefined, 'a']))).toBe(true);
});

test('typed array', () => {
	const [base, first, second, third] = typedArrays;
	const {length} = base;

	for (let baseIndex = 0; baseIndex < length; baseIndex += 1) {
		const baseItem = base[baseIndex];

		for (let sameIndex = 0; sameIndex < length; sameIndex += 1) {
			const sameItem = base[sameIndex];

			expect(equal(baseItem, sameItem)).toBe(baseIndex === sameIndex);
		}

		for (let firstIndex = 0; firstIndex < length; firstIndex += 1) {
			const firstItem = first[firstIndex];

			expect(equal(baseItem, firstItem)).toBe(baseIndex === firstIndex);
		}

		for (let secondIndex = 0; secondIndex < length; secondIndex += 1) {
			const secondItem = second[secondIndex];

			expect(equal(baseItem, secondItem)).toBe(false);
		}

		for (let thirdIndex = 0; thirdIndex < length; thirdIndex += 1) {
			const thirdItem = third[thirdIndex];

			expect(equal(baseItem, thirdItem)).toBe(false);
		}
	}
});
