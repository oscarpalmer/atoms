import {expect, test} from 'vite-plus/test';
import {
	endsWithArray,
	getArrayComparison,
	includesArray,
	indexOfArray,
	startsWithArray,
} from '../../src';
import {arrayFixture, type TestArrayItem} from '../.fixtures/array.fixture';

const {complex, match} = arrayFixture;

const haystack = complex.map(item => ({...item}));

test('simple', () => {
	const {values} = match.simple;

	for (let index = 0; index < match.simple.cases.length; index += 1) {
		const {items, result} = match.simple.cases[index];

		const endsWith = endsWithArray(values, items);
		const includes = includesArray(values, items);
		const indexOf = indexOfArray(values, items);
		const comparison = getArrayComparison(values, items);
		const startsWith = startsWithArray(values, items);

		expect(endsWith).toBe(result.endsWith);
		expect(includes).toBe(result.includes);
		expect(indexOf).toBe(result.indexOf);
		expect(comparison).toBe(result.comparison);
		expect(startsWith).toBe(result.startsWith);
	}

	expect(getArrayComparison('blah' as never, [])).toBe('invalid');
	expect(getArrayComparison([], 'blah' as never)).toBe('invalid');
	expect(getArrayComparison([], [])).toBe('outside');
	expect(getArrayComparison(values, [])).toBe('outside');
	expect(getArrayComparison(['a'], ['a', 'b'])).toBe('outside');
	expect(getArrayComparison(values, ['a', 'c', 'b'])).toBe('outside');
});

test('complex', () => {
	const {keys} = match;

	for (let index = 0; index < match.complex.cases.length; index += 1) {
		const {items, result} = match.complex.cases[index];

		for (const key of keys) {
			const endsWith = endsWithArray(haystack, items, key as keyof TestArrayItem);
			const includes = includesArray(haystack, items, key as keyof TestArrayItem);
			const indexOf = indexOfArray(haystack, items, key as keyof TestArrayItem);
			const comparison = getArrayComparison(haystack, items, key as keyof TestArrayItem);
			const startsWith = startsWithArray(haystack, items, key as keyof TestArrayItem);

			expect(endsWith).toBe(result.endsWith);
			expect(includes).toBe(result.includes);
			expect(indexOf).toBe(result.indexOf);
			expect(comparison).toBe(result.comparison);
			expect(startsWith).toBe(result.startsWith);
		}
	}
});

test('starts & ends with: repeated needle', () => {
	// The needle also exists earlier _(or later)_ in the haystack, which must not hide a match at the end _(or start)_
	expect(endsWithArray([1, 2, 1, 2], [1, 2])).toBe(true);
	expect(endsWithArray([1, 2, 1, 2, 3], [1, 2])).toBe(false);
	expect(startsWithArray([1, 2, 1, 2], [1, 2])).toBe(true);
	expect(startsWithArray([3, 1, 2, 1, 2], [1, 2])).toBe(false);

	const items = [{id: 1}, {id: 2}, {id: 1}, {id: 2}];

	expect(endsWithArray(items, [{id: 1}, {id: 2}], 'id')).toBe(true);
	expect(endsWithArray(items, [{id: 1}, {id: 2}], item => item.id)).toBe(true);
	expect(startsWithArray(items, [{id: 1}, {id: 2}], 'id')).toBe(true);

	for (const fn of [endsWithArray, startsWithArray]) {
		expect(fn('blah' as never, [1])).toBe(false);
		expect(fn([1], 'blah' as never)).toBe(false);
		expect(fn([1, 2], [])).toBe(false);
		expect(fn([1], [1, 2])).toBe(false);
		expect(fn([1, 2], [1, 2])).toBe(true);
	}
});
