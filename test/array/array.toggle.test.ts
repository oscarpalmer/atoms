import {expect, test} from 'vite-plus/test';
import {times, toggle} from '../../src';
import {arrayFixture, type TestArrayItem} from '../.fixtures/array.fixture';

test('toggle', () => {
	expect(toggle([], [1])).toEqual([1]);
	expect(toggle([1], [1])).toEqual([]);
	expect(toggle([1], [2])).toEqual([1, 2]);
	expect(toggle([1, 2], [])).toEqual([1, 2]);

	const complex: TestArrayItem[] = arrayFixture.complex.map(item => ({...item}));

	const eve: TestArrayItem = {id: 6, age: 40, name: 'Eve'};

	expect(toggle(complex, [arrayFixture.complex[2]], item => item.id)).toEqual([
		arrayFixture.complex[0],
		arrayFixture.complex[1],
		arrayFixture.complex[3],
		arrayFixture.complex[4],
	]);

	expect(toggle(complex, [eve], item => item.id)).toEqual([
		arrayFixture.complex[0],
		arrayFixture.complex[1],
		arrayFixture.complex[3],
		arrayFixture.complex[4],
		eve,
	]);

	expect(toggle(complex, [arrayFixture.complex[3]], 'id')).toEqual([
		arrayFixture.complex[0],
		arrayFixture.complex[1],
		arrayFixture.complex[4],
		eve,
	]);

	expect(toggle(complex, [arrayFixture.complex[3]], 'id')).toEqual([
		arrayFixture.complex[0],
		arrayFixture.complex[1],
		arrayFixture.complex[4],
		eve,
		arrayFixture.complex[3],
	]);

	expect(toggle('blah' as never, [1, 2, 3])).toEqual([]);
	expect(toggle([1, 2, 3], 'blah' as never)).toEqual([1, 2, 3]);
});

test('toggle: duplicates & special values', () => {
	// Toggling the same value again removes the next duplicate, and then adds it back
	const items = [
		{id: 1, name: 'a'},
		{id: 1, name: 'b'},
	];

	expect(toggle(items.slice(), [{id: 1, name: 'x'}], 'id')).toEqual([{id: 1, name: 'b'}]);

	expect(
		toggle(
			items.slice(),
			[
				{id: 1, name: 'x'},
				{id: 1, name: 'y'},
				{id: 1, name: 'z'},
			],
			'id',
		),
	).toEqual([{id: 1, name: 'z'}]);

	expect(toggle([1, 2, 1, 3], [1, 1, 1])).toEqual([2, 3, 1]);

	expect(toggle([Number.NaN, 1], [Number.NaN])).toEqual([1]);
	expect(toggle([{id: 1}, {id: Number.NaN}], [{id: Number.NaN}], 'id')).toEqual([{id: 1}]);
	expect(toggle([1], [Number.NaN])).toEqual([1, Number.NaN]);
});

test('toggle: many items', () => {
	// Enough items to index the array instead of searching it for each item
	const values = times(200, index => index);
	const toggled = times(200, index => index * 2);

	expect(toggle(values.slice(), toggled)).toEqual([
		...times(100, index => index * 2 + 1),
		...times(100, index => (index + 100) * 2),
	]);

	const items = times(50, index => ({id: index % 25, index}));
	const toggledItems = [...times(25, id => ({id})), ...times(25, id => ({id})), {id: 0, index: -1}];

	expect(toggle(items.slice(), toggledItems, 'id')).toEqual([{id: 0, index: -1}]);

	// oxlint-disable-next-line no-sparse-arrays
	const sparse = [1, , 2, ...times(200, index => index + 3)];

	toggle(
		sparse,
		times(200, index => index + 3),
	);

	expect(sparse.length).toBe(3);
	expect(1 in sparse).toBe(false);

	expect(
		toggle([Number.NaN, ...values], [Number.NaN, ...times(200, index => index + 1000)]),
	).toEqual([...values, ...times(200, index => index + 1000)]);
});
