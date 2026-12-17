import {expect, test} from 'vite-plus/test';
import {
	type ArraySorters,
	diff,
	getRandomInteger,
	getSortedIndex,
	initializeSorter,
	isSorted,
	shuffle,
	sort,
	sortCopy,
	times,
} from '../../src';
import {arrayFixture, type TestArrayItem} from '../.fixtures/array.fixture';

test('aliases', () => {
	expect(sort.copy).toBe(sortCopy);
	expect(sort.getIndex).toBe(getSortedIndex);
	expect(sort.initialize).toBe(initializeSorter);
	expect(sort.is).toBe(isSorted);
});

test('basic', () => {
	expect(sort([1])).toEqual([1]);

	expect(sort([2, 1, 3])).toEqual([1, 2, 3]);
	expect(sort([2, 1, 3], true)).toEqual([3, 2, 1]);

	expect(sort([2, 1, 3], [])).toEqual([1, 2, 3]);
	expect(sort([2, 1, 3], [], true)).toEqual([3, 2, 1]);

	expect(sort([2, 1, 3], [{} as never])).toEqual([1, 2, 3]);

	expect(sort([{id: 2}, {id: 1}, {id: 3}], (first, second) => first.id - second.id, true)).toEqual([
		{id: 3},
		{id: 2},
		{id: 1},
	]);

	expect(sort([{id: 2}, {id: 1}, {id: 3}], 'id')).toEqual([{id: 1}, {id: 2}, {id: 3}]);

	expect(sort([{id: 2}, {id: 1}, {id: 3}], 'id', true)).toEqual([{id: 3}, {id: 2}, {id: 1}]);

	expect(
		sort(
			[{id: 2}, {id: 1}, {id: 3}],
			[
				{
					key: 'id',
				},
			],
			true,
		),
	).toEqual([{id: 3}, {id: 2}, {id: 1}]);

	expect(
		sort(
			[{id: 2}, {id: 1}, {id: 3}],
			[
				{
					comparison: (first, second) => first.id - second.id,
				},
			],
			true,
		),
	).toEqual([{id: 3}, {id: 2}, {id: 1}]);

	expect(
		sort(
			[{id: 2}, {id: 1}, {id: 3}],
			[
				{
					value: item => item.id,
				},
			],
			true,
		),
	).toEqual([{id: 3}, {id: 2}, {id: 1}]);

	expect(
		sort(
			[
				{age: 24, firstName: 'B', lastName: 'B'},
				{age: 48, firstName: 'C', lastName: 'C'},
				{age: 24, firstName: 'A', lastName: 'B'},
				{age: 24, firstName: 'A', lastName: 'A'},
				{age: 48, firstName: 'C', lastName: 'C'},
			],
			[
				(first, second) => first.age - second.age,
				'firstName',
				{direction: 'blah' as never, key: 'lastName'},
				{direction: 'ascending', key: 'lastName'},
				{} as never,
			],
			true,
		),
	).toEqual([
		{age: 48, firstName: 'C', lastName: 'C'},
		{age: 48, firstName: 'C', lastName: 'C'},
		{age: 24, firstName: 'B', lastName: 'B'},
		{age: 24, firstName: 'A', lastName: 'B'},
		{age: 24, firstName: 'A', lastName: 'A'},
	]);

	expect(sort('blah' as never)).toEqual([]);
});

test('compare', () => {
	const greek = [
		'Alpha',
		'Beta',
		'Gamma',
		'Delta',
		'Epsilon',
		'Zeta',
		'Eta',
		'Theta',
		'Iota',
		'Kappa',
		'Lambda',
		'Mu',
		'Nu',
		'Xi',
		'Omicron',
		'Pi',
		'Rho',
		'Sigma',
		'Tau',
		'Upsilon',
		'Phi',
		'Chi',
		'Psi',
		'Omega',
	];

	const values = shuffle(greek).map((value, index) => ({
		value,
		id: index + 1,
	}));

	expect(sort([...values]).map(item => item.value)).not.toEqual(greek);

	expect(
		sort(
			[...values],
			[
				{
					compare: (_, first, __, second) => greek.indexOf(first) - greek.indexOf(second),
					key: 'value',
				},
			],
		).map(item => item.value),
	).toEqual(greek);

	expect(
		sort(
			[...values],
			[
				{
					comparison: (first, second) => greek.indexOf(first.value) - greek.indexOf(second.value),
					direction: 'descending',
				},
			],
		).map(item => item.value),
	).toEqual([...greek].reverse());
});

test('compare: descending', () => {
	type Item = {id: string; value: number};

	const items: Item[] = [
		{id: 'a', value: 1},
		{id: 'b', value: 2},
		{id: 'c', value: 1},
		{id: 'd', value: 2},
	];

	const comparison = (first: Item, second: Item) => first.value - second.value;
	const expected = ['b', 'd', 'a', 'c'];

	// Equal items keep their original order, even when descending
	expect(sort([...items], comparison, true).map(item => item.id)).toEqual(expected);
	expect(sortCopy(items, comparison, true).map(item => item.id)).toEqual(expected);

	// Same order as when using multiple sorters
	expect(sortCopy(items, [comparison, {value: () => 0}], true).map(item => item.id)).toEqual(
		expected,
	);

	// `undefined` is always sorted last, and never passed to the callback
	expect(sortCopy([2, undefined, 1, 3], (first, second) => first! - second!, true)).toEqual([
		3,
		2,
		1,
		undefined,
	]);
});

test('getIndex', () => {
	const numbers = [
		[1, 2, 3, 4, 5],
		[5, 4, 3, 2, 1],
		[3, 1, 4, 5, 2],
	];

	let result = [
		[3, 0],
		[0, 3],
		[5, 4],
	];

	let {length} = numbers;

	for (let index = 0; index < length; index += 1) {
		const value = numbers[index];

		expect(getSortedIndex(value, 3)).toBe(result[index][0]);
		expect(getSortedIndex(value, 3, true)).toBe(result[index][1]);
	}

	const {alice, aliceAgain, bob, charlie, david} = arrayFixture.people;

	const people = [
		[alice, bob, charlie, david],
		[david, charlie, bob, alice],
		[charlie, alice, david, bob],
	];

	result = [
		[1, 0],
		[0, 3],
		[0, 4],
	];

	let sorters: ArraySorters<TestArrayItem> = [{key: 'age'}, {key: 'name'}];

	let sorter = initializeSorter(sorters);

	for (let index = 0; index < length; index += 1) {
		const person = people[index];

		expect(sorter.index(person, aliceAgain)).toBe(result[index][0]);
		expect(getSortedIndex(person, aliceAgain, sorters as never, true)).toBe(result[index][1]);
	}

	result = [
		[2, 0],
		[0, 3],
		[0, 4],
	];

	sorters = [{key: 'age'}, {direction: 'descending', key: 'name'}];
	sorter = initializeSorter(sorters);

	for (let index = 0; index < length; index += 1) {
		const person = people[index];

		expect(sorter.index(person, aliceAgain)).toBe(result[index][0]);
		expect(getSortedIndex(person, aliceAgain, sorters as never, true)).toBe(result[index][1]);
	}

	expect(getSortedIndex('blah' as never, 3)).toBe(-1);
	expect(getSortedIndex([], 3)).toBe(0);
});

test('is', () => {
	const numbers = [
		[1, 2, 3, 3, 4, 5],
		[1, 2, 3, 3, 5, 4],
		[5, 4, 3, 3, 2, 1],
	];

	let {length} = numbers;

	for (let index = 0; index < length; index += 1) {
		const value = numbers[index];

		expect(isSorted(value)).toBe(index === 0);
		expect(isSorted(value, true)).toBe(index === length - 1);
	}

	const {alice, aliceAgain, bob, charlie, david} = arrayFixture.people;

	const people = [
		[alice, aliceAgain, bob, charlie, david],
		[alice, bob, aliceAgain, david, charlie],
		[david, charlie, bob, aliceAgain, alice],
	];

	let result = [true, false, false];
	let sorters: unknown[] = [{key: 'age'}, {key: 'name'}];

	let sorter = initializeSorter(sorters as never);

	length = people.length;

	for (let index = 0; index < length; index += 1) {
		const person = people[index];

		expect(isSorted(person, sorters as never)).toBe(result[index]);
		expect(sorter.is(person)).toBe(result[index]);
	}

	result = [false, false, true];

	sorter = initializeSorter(sorters as never, true);

	for (let index = 0; index < length; index += 1) {
		const person = people[index];

		expect(isSorted(person, sorters as never, true)).toBe(result[index]);
		expect(sorter.is(person)).toBe(result[index]);
	}

	result = [false, true, false];
	sorters = [{key: 'age'}, {direction: 'descending', key: 'name'}];

	sorter = initializeSorter(sorters as never);

	for (let index = 0; index < length; index += 1) {
		const person = people[index];

		expect(isSorted(person, sorters as never)).toBe(result[index]);
		expect(sorter.is(person)).toBe(result[index]);
	}

	const large = [times(200, index => index), times(200, index => 200 - index)];

	length = large.length;

	for (let index = 0; index < length; index += 1) {
		const value = large[index];

		expect(isSorted(value)).toBe(index === 0);
		expect(isSorted(value, true)).toBe(index === length - 1);
	}

	const larger = [times(10_000, index => index), times(10_000, index => 10_000 - index)];

	length = larger.length;

	for (let index = 0; index < length; index += 1) {
		const value = larger[index];

		expect(isSorted(value)).toBe(index === 0);
		expect(isSorted(value, true)).toBe(index === length - 1);
	}

	expect(isSorted([])).toBe(true);
	expect(isSorted([], true)).toBe(true);
	expect(isSorted('blah' as never)).toBe(false);
	expect(isSorted('blah' as never, true)).toBe(false);
});

test('large (with intializer)', () =>
	new Promise<void>(done => {
		const firstNames = ['Alice', 'Bob', 'Charlie', 'David'];
		const lastNames = ['Avery', 'Baker', 'Charlie', 'Davidson'];

		const large = times(100_000, index => ({
			id: index + 1,
			age: getRandomInteger(24, 48),
			name: {
				first: firstNames[index % 4],
				last: lastNames[index % 4],
			},
		}));

		const native = large.slice().sort((first, second) => {
			const age = first.age - second.age;

			if (age !== 0) {
				return age;
			}

			const lastName = second.name.last.localeCompare(first.name.last);

			if (lastName !== 0) {
				return lastName;
			}

			return first.name.first.localeCompare(second.name.first);
		});

		const sorter = initializeSorter<(typeof large)[0]>([
			'age',
			{
				comparison: (first, second) => first.name.last.localeCompare(second.name.last),
				direction: 'descending',
			},
			(first, second) => first.name.first.localeCompare(second.name.first),
		]);

		const atomic = sorter.sort(large);

		setTimeout(() => {
			const diffed = diff(native, atomic);

			setTimeout(() => {
				expect(diffed.type).toBe('none');

				done();
			}, 250);
		}, 250);
	}));

test('sortCopy', () => {
	const array = [
		{letter: 'A', value: 100},
		{letter: 'B', value: 50},
		{letter: 'C', value: 100},
	];

	const sorted = sortCopy(array, (first, second) => first.value - second.value);

	expect(sorted).toEqual([
		{letter: 'B', value: 50},
		{letter: 'A', value: 100},
		{letter: 'C', value: 100},
	]);

	expect(array).toEqual([
		{letter: 'A', value: 100},
		{letter: 'B', value: 50},
		{letter: 'C', value: 100},
	]);

	expect(sorted).not.toBe(array);

	const sorter = initializeSorter<{letter: string; value: number}>([
		(first, second) => first.value - second.value,
		(first, second) => first.letter.localeCompare(second.letter),
	]);

	const sortedWithSorter = sorter.sort(array, true);

	expect(sortedWithSorter).toEqual([
		{letter: 'B', value: 50},
		{letter: 'A', value: 100},
		{letter: 'C', value: 100},
	]);

	expect(array).toEqual([
		{letter: 'A', value: 100},
		{letter: 'B', value: 50},
		{letter: 'C', value: 100},
	]);

	expect(sortedWithSorter).not.toBe(array);

	const single = [1];

	const sortedSingle = sortCopy(single, (first, second) => first - second);

	expect(sortedSingle).toEqual([1]);
	expect(single).toEqual([1]);
	expect(sortedSingle).not.toBe(single);
});

test('undefined & holes', () => {
	// Same as `Array.prototype.sort`: never compared, but moved to the end _(holes last)_
	// oxlint-disable-next-line no-sparse-arrays
	const sparse = [3, undefined, , 1, undefined, 2];

	const sorted = sort(sparse);

	expect(sorted).toBe(sparse);
	expect(sorted.length).toBe(6);
	expect(sorted.slice(0, 5)).toEqual([1, 2, 3, undefined, undefined]);
	expect(4 in sorted).toBe(true);
	expect(5 in sorted).toBe(false);

	// oxlint-disable-next-line no-sparse-arrays
	expect(sort.copy([3, , 1], true).length).toBe(3);

	// Strings are sorted with cached values, which must behave the same
	// oxlint-disable-next-line no-sparse-arrays
	const strings = ['c', undefined, , 'a', undefined, 'b'];

	sort(strings);

	expect(strings.slice(0, 5)).toEqual(['a', 'b', 'c', undefined, undefined]);

	expect(sort([undefined, 'b', 'a'])).toEqual(['a', 'b', undefined]);
	expect(sort([undefined, undefined])).toEqual([undefined, undefined]);
	expect(4 in strings).toBe(true);
	expect(5 in strings).toBe(false);
});

test('value: computed once per item', () => {
	let calls = 0;

	const items = shuffle(times(100, index => ({name: `item ${String(index).padStart(3, '0')}`})));

	const sorted = sort(items, {
		value: item => {
			calls += 1;

			return item.name;
		},
	});

	expect(sorted.map(item => item.name)).toEqual(
		times(100, index => `item ${String(index).padStart(3, '0')}`),
	);

	expect(calls).toBe(100);
});
