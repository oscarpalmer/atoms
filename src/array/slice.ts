import {getArrayCallbacks} from '../internal/array/callbacks';
import {
	ARRAY_SLICE_DROP,
	ARRAY_SLICE_TAKE,
	type ArrayExtractType,
	type ArrayGetCallbacks,
} from '../models/array/array.misc.model';
import type {PlainObject} from '../models/misc.model';

// #region Functions

/**
 * Drop items from the start of an array until they match a value
 *
 * @param array Original array
 * @param callback Callback to get an item's value for matching
 * @param value Value to match
 * @returns New array with items dropped
 *
 * @example
 * ```typescript
 * drop(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   item => item.id,
 *   2,
 * ); // => [{id: 2}, {id: 3}]
 * ```
 */
export function drop<Item, Callback extends (item: Item, index: number, array: Item[]) => unknown>(
	array: Item[],
	callback: Callback,
	value: ReturnType<Callback>,
): Item[];

/**
 * Drop items from the start of an array until they match a value
 *
 * @param array Original array
 * @param key Key to get an item's value for matching
 * @param value Value to match
 * @returns New array with items dropped
 *
 * @example
 * ```typescript
 * drop(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   'id',
 *   2,
 * ); // => [{id: 2}, {id: 3}]
 * ```
 */
export function drop<Item extends PlainObject, ItemKey extends keyof Item>(
	array: Item[],
	key: ItemKey,
	value: Item[ItemKey],
): Item[];

/**
 * Drop items from the start of an array while they match a filter
 *
 * @param array Original array
 * @param callback Filter callback
 * @returns New array with items dropped
 *
 * @example
 * ```typescript
 * drop(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   item => item.id === 2,
 * ); // => [{id: 2}, {id: 3}]
 * ```
 */
export function drop<Item extends PlainObject>(
	array: Item[],
	callback: (item: Item, index: number, array: Item[]) => boolean,
): Item[];

/**
 * Drop a number of items, from the start if `>= 0`, or from the end if `< 0`
 *
 * @param array Original array
 * @param count Number of items to drop
 * @returns New array with items dropped
 *
 * @example
 * ```typescript
 * drop([1, 2, 3, 4, 5], 2);  // => [3, 4, 5]
 * drop([1, 2, 3, 4, 5], -2); // => [1, 2, 3]
 * ```
 */
export function drop(array: unknown[], count: number): unknown[];

export function drop(array: unknown[], first?: unknown, second?: unknown): unknown[] {
	return extract(ARRAY_SLICE_DROP, array, first, second);
}

function extract(
	type: ArrayExtractType,
	array: unknown[],
	first?: unknown,
	second?: unknown,
): unknown[] {
	if (!Array.isArray(array)) {
		return [];
	}

	const {length} = array;

	if (length === 0) {
		return [];
	}

	const take = type === ARRAY_SLICE_TAKE;

	return typeof first === 'number'
		? getSlice(array, length, first, take)
		: extractSlice(array, length, first, second, take);
}

function extractSlice(
	array: unknown[],
	length: number,
	first: unknown,
	second: unknown,
	take: boolean,
) {
	const callbacks = getCallbacks(first, second);

	if (callbacks?.bool == null && callbacks?.value == null) {
		return take ? array.slice() : [];
	}

	return extractValues(array, length, callbacks!, second, take, callbacks?.bool != null);
}

function extractValues(
	array: unknown[],
	length: number,
	callbacks: ArrayGetCallbacks,
	second: unknown,
	take: boolean,
	isBoolean: boolean,
): unknown[] {
	const extracted: unknown[] = [];

	let push = false;

	for (let index = 0; index < length; index += 1) {
		const item = array[index];

		const matches = isMatch(item, index, array, callbacks!, second, isBoolean);
		const reached = isBoolean ? !matches : matches;

		if (take && reached) {
			break;
		}

		if (push || take) {
			extracted.push(item);

			continue;
		}

		if (reached) {
			push = true;

			if (isBoolean) {
				extracted.push(item);
			}
		}
	}

	return extracted;
}

function getCallbacks(first: unknown, second: unknown): ArrayGetCallbacks | undefined {
	let callbacks: ArrayGetCallbacks | undefined;

	if (second == null) {
		callbacks = getArrayCallbacks(first);
	} else {
		callbacks = getArrayCallbacks(undefined, undefined, first);
	}

	return callbacks;
}

function getSlice(array: unknown[], length: number, amount: number, take: boolean): unknown[] {
	if (Math.abs(amount) >= length) {
		return take ? array.slice() : [];
	}

	const size = Math.trunc(amount);

	if (size === 0) {
		return take ? [] : array.slice();
	}

	if (take) {
		return size >= 0 ? array.slice(0, size) : array.slice(length + size);
	}

	return size >= 0 ? array.slice(size) : array.slice(0, length + size);
}

function isMatch(
	item: unknown,
	index: number,
	array: unknown[],
	callbacks: ArrayGetCallbacks,
	second: unknown,
	isBoolean: boolean,
): boolean {
	if (isBoolean) {
		return callbacks.bool!(item, index, array);
	}

	return Object.is(callbacks!.value!(item, index, array), second);
}

/**
 * Slice an array to a range of items
 *
 * @param array Original array
 * @param start Start index _(inclusive)_
 * @param end End index _(exclusive)_
 * @returns New array with sliced items
 *
 * @example
 * ```typescript
 * slice([1, 2, 3, 4, 5], 1, 4); // => [2, 3, 4]
 * ```
 */
export function slice<Item>(array: Item[], start: number, end: number): Item[];

/**
 * Slice an array from a start index to its end
 *
 * _(Use `take` to get a number of items from the start)_
 *
 * @param array Original array
 * @param start Start index _(inclusive)_
 * @returns New array with sliced items
 *
 * @example
 * ```typescript
 * slice([1, 2, 3, 4, 5], 3);  // => [4, 5]
 * slice([1, 2, 3, 4, 5], -2); // => [4, 5]
 * ```
 */
export function slice<Item>(array: Item[], start: number): Item[];

/**
 * Slice an array, including all items
 *
 * @param array Array to slice
 * @returns Sliced array
 *
 * @example
 * ```typescript
 * slice([1, 2, 3]); // => [1, 2, 3]
 * ```
 */
export function slice<Item>(array: Item[]): Item[];

export function slice(array: unknown[], first?: number, second?: number): unknown[] {
	if (!Array.isArray(array) || array.length === 0) {
		return [];
	}

	if (typeof first !== 'number') {
		return array.slice();
	}

	return typeof second === 'number' ? array.slice(first, second) : array.slice(first);
}

/**
 * Take items from the start of an array until they match a value
 *
 * @param array Original array
 * @param callback Callback to get an item's value for matching
 * @param value Value to match
 * @returns New array with taken items
 *
 * @example
 * ```typescript
 * take(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   item => item.id,
 *   2,
 * ); // => [{id: 1}]
 * ```
 */
export function take<Item, Callback extends (item: Item, index: number, array: Item[]) => unknown>(
	array: Item[],
	callback: Callback,
	value: ReturnType<Callback>,
): Item[];

/**
 * Take items from the start of an array until they match a value
 *
 * @param array Original array
 * @param key Key to get an item's value for matching
 * @param value Value to match
 * @returns New array with taken items
 *
 * @example
 * ```typescript
 * take(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   'id',
 *   2,
 * ); // => [{id: 1}]
 * ```
 */
export function take<Item extends PlainObject, ItemKey extends keyof Item>(
	array: Item[],
	key: ItemKey,
	value: Item[ItemKey],
): Item[];

/**
 * Take items from the start of an array while they match a filter
 *
 * @param array Original array
 * @param callback Filter callback
 * @returns New array with taken items
 *
 * @example
 * ```typescript
 * take(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   item => item.id === 2,
 * ); // => [{id: 1}]
 * ```
 */
export function take<Item extends PlainObject>(
	array: Item[],
	callback: (item: Item, index: number, array: Item[]) => boolean,
): Item[];

/**
 * Take a number of items, from the start if `>= 0`, or from the end if `< 0`
 *
 * @param array Original array
 * @param count Number of items to take
 * @returns New array with taken items
 *
 * @example
 * ```typescript
 * take([1, 2, 3, 4, 5], 2);  // => [1, 2]
 * take([1, 2, 3, 4, 5], -2); // => [4, 5]
 * ```
 */
export function take(array: unknown[], count: number): unknown[];

export function take(array: unknown[], first?: unknown, second?: unknown): unknown[] {
	return extract(ARRAY_SLICE_TAKE, array, first, second);
}

// #endregion
