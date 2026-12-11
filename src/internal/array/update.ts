import {
	ARRAY_UPDATE_KEYED_THRESHOLD,
	ARRAY_UPDATE_VALUE_THRESHOLD,
} from '../../models/array/array.misc.model';
import type {GenericCallback} from '../../models/misc.model';
import {getArrayCallback} from './callbacks';

// #region Functions

function compactArray(array: unknown[], removed: Set<number>): void {
	const {length} = array;

	let position = 0;

	for (let index = 0; index < length; index += 1) {
		if (!removed.has(index)) {
			if (index in array) {
				array[position] = array[index];
			} else {
				delete array[position];
			}

			position += 1;
		}
	}

	array.length = position;
}

function getIndices(
	array: unknown[],
	callback: GenericCallback | undefined,
	next: number[] | undefined,
): Map<unknown, number> {
	const {length} = array;

	const firstIndices = new Map<unknown, number>();
	const latestIndices = next == null ? undefined : new Map<unknown, number>();

	for (let index = 0; index < length; index += 1) {
		const value = callback == null ? array[index] : callback(array[index], index, array);

		if (!firstIndices.has(value)) {
			firstIndices.set(value, index);
		}

		if (next != null) {
			const previous = latestIndices!.get(value);

			next.push(-1);

			if (previous != null) {
				next[previous] = index;
			}

			latestIndices!.set(value, index);
		}
	}

	return firstIndices;
}

// `indexOf` can't find `NaN`, and skips holes when looking for `undefined`
function getIndex(array: unknown[], value: unknown): number {
	return value === value && value !== undefined
		? array.indexOf(value)
		: array.findIndex(item => item === value || (item !== item && value !== value));
}

function getKeyedIndex(array: unknown[], value: unknown, callback: GenericCallback): number {
	if (value === value) {
		return array.findIndex((item, index) => callback(item, index, array) === value);
	}

	return array.findIndex((item, index) => {
		const keyed = callback(item, index, array);

		return keyed !== keyed;
	});
}

export function updateInArray(
	array: unknown[],
	items: unknown[],
	key: unknown,
	replace: boolean,
): unknown[] {
	if (!Array.isArray(array)) {
		return [];
	}

	const itemsIsArray = Array.isArray(items);

	if (array.length === 0 || !itemsIsArray) {
		if (itemsIsArray) {
			array.push(...items);
		}

		return array;
	}

	const {length} = items;

	if (length === 0) {
		return array;
	}

	const callback = getArrayCallback(key);

	// Searching for each item is faster than indexing the whole array, until there are enough items
	if (length < (callback == null ? ARRAY_UPDATE_VALUE_THRESHOLD : ARRAY_UPDATE_KEYED_THRESHOLD)) {
		return updateSearched(array, items, callback, replace);
	}

	// Index of the next item with the same value _(or `-1`)_, so toggling a value again finds its next duplicate _(only needed when toggling)_
	const next = replace ? undefined : ([] as number[]);

	const indices = getIndices(array, callback, next);

	// Removing items while looping would shift the indices, so they are removed all at once at the end
	let removed: Set<number> | undefined;

	for (let index = 0; index < length; index += 1) {
		const item = items[index];
		const value = callback == null ? item : callback(item);
		const existing = indices.get(value);

		if (existing == null) {
			indices.set(value, array.push(item) - 1);

			next?.push(-1);
		} else if (replace) {
			array[existing] = item;
		} else {
			const following = next![existing];

			if (following === -1) {
				indices.delete(value);
			} else {
				indices.set(value, following);
			}

			removed ??= new Set();

			removed.add(existing);
		}
	}

	if (removed != null) {
		compactArray(array, removed);
	}

	return array;
}

function updateSearched(
	array: unknown[],
	items: unknown[],
	callback: GenericCallback | undefined,
	replace: boolean,
): unknown[] {
	const {length} = items;

	for (let index = 0; index < length; index += 1) {
		const item = items[index];
		const value = callback == null ? item : callback(item);

		const existing =
			callback == null ? getIndex(array, value) : getKeyedIndex(array, value, callback);

		if (existing === -1) {
			array.push(item);
		} else if (replace) {
			array[existing] = item;
		} else {
			array.splice(existing, 1);
		}
	}

	return array;
}

// #endregion
