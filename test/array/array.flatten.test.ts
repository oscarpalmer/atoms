import {expect, test} from 'vite-plus/test';
import {flatten} from '../../src';

test('flatten', () => {
	expect(flatten([1, [2, [3, [4, [5, [6, [7, [8, [9, [10]]]]]]]]]])).toEqual([
		1, 2, 3, 4, 5, 6, 7, 8, 9, 10,
	]);

	expect(flatten([1, [2, [3, [4]]]], 0)).toEqual([1, [2, [3, [4]]]]);
	expect(flatten([1, [2, [3, [4]]]], 1)).toEqual([1, 2, [3, [4]]]);
	expect(flatten([1, [2, [3, [4]]]], 2)).toEqual([1, 2, 3, [4]]);
	expect(flatten([1, [2, [3, [4]]]], 'blah' as never)).toEqual([1, 2, 3, 4]);

	expect(flatten('blah' as never)).toEqual([]);
	expect(flatten([])).toEqual([]);
});
