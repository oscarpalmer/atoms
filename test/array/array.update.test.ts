import {expect, test} from 'vite-plus/test';
import {times, update} from '../../src';
import {arrayFixture} from '../.fixtures/array.fixture';

test('update', () => {
	expect(update([], [1])).toEqual([1]);
	expect(update([1], [1])).toEqual([1]);
	expect(update([1], [2])).toEqual([1, 2]);
	expect(update([1, 2], [])).toEqual([1, 2]);

	const complex = arrayFixture.complex.map(item => ({...item}));

	expect(update(complex, [{id: 3, age: 25, name: 'Charlie (updated)'}], item => item.id)).toEqual([
		complex[0],
		complex[1],
		{id: 3, age: 25, name: 'Charlie (updated)'},
		complex[3],
		complex[4],
	]);

	expect(update(complex, [{id: 6, age: 40, name: 'Eve'}], item => item.id)).toEqual([
		complex[0],
		complex[1],
		{id: 3, age: 25, name: 'Charlie (updated)'},
		complex[3],
		complex[4],
		{id: 6, age: 40, name: 'Eve'},
	]);

	expect(update(complex, [{id: 4, age: 30, name: 'Alice (updated)'}], 'id')).toEqual([
		complex[0],
		complex[1],
		{id: 3, age: 25, name: 'Charlie (updated)'},
		{id: 4, age: 30, name: 'Alice (updated)'},
		complex[4],
		{id: 6, age: 40, name: 'Eve'},
	]);

	expect(update(complex, [{id: 4, age: 30, name: 'Alice (updated again)'}], 'id')).toEqual([
		complex[0],
		complex[1],
		{id: 3, age: 25, name: 'Charlie (updated)'},
		{id: 4, age: 30, name: 'Alice (updated again)'},
		complex[4],
		{id: 6, age: 40, name: 'Eve'},
	]);

	expect(update('blah' as never, [1, 2, 3])).toEqual([]);
	expect(update([1, 2, 3], 'blah' as never)).toEqual([1, 2, 3]);
});

test('update: duplicates & special values', () => {
	// The first item with the value is replaced
	expect(
		update(
			[
				{id: 1, name: 'a'},
				{id: 1, name: 'b'},
			],
			[{id: 1, name: 'x'}],
			'id',
		),
	).toEqual([
		{id: 1, name: 'x'},
		{id: 1, name: 'b'},
	]);

	// Added items can be replaced by later items
	expect(
		update(
			[{id: 1, name: 'a'}],
			[
				{id: 2, name: 'b'},
				{id: 2, name: 'c'},
			],
			'id',
		),
	).toEqual([
		{id: 1, name: 'a'},
		{id: 2, name: 'c'},
	]);

	expect(update([Number.NaN, 1], [Number.NaN])).toEqual([Number.NaN, 1]);
});

test('update: many items', () => {
	// Enough items to index the array instead of searching it for each item
	const items = times(100, id => ({id, name: 'old'}));
	const updated = times(200, id => ({id, name: 'new'}));

	expect(update(items.slice(), updated, 'id')).toEqual(updated);

	expect(
		update(
			[
				{id: 1, name: 'a'},
				{id: 1, name: 'b'},
			],
			times(50, () => ({id: 1, name: 'x'})),
			'id',
		),
	).toEqual([
		{id: 1, name: 'x'},
		{id: 1, name: 'b'},
	]);

	expect(update([Number.NaN, 1], [Number.NaN, ...times(200, index => index + 2)]).length).toBe(202);
});
