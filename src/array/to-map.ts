import {getArrayCallbacks} from '../internal/array/callbacks';
import type {Key, KeyOrCallback, KeyOrCallbackKey, KeyOrCallbackValue} from '../models/misc.model';

// #region Functions

function getMapValues(
	array: unknown[],
	first: unknown,
	second: unknown,
	arrays: boolean,
): Map<unknown, unknown> {
	if (!Array.isArray(array)) {
		return new Map();
	}

	const callbacks = getArrayCallbacks(undefined, first, second);

	const keyCallback = callbacks?.keyed;
	const valueCallback = callbacks?.value;

	const hasKeyCallback = keyCallback != null;
	const hasValueCallback = valueCallback != null;

	const {length} = array;
	const map = new Map<Key, unknown>();

	for (let index = 0; index < length; index += 1) {
		const item = array[index];

		const keyed = hasKeyCallback ? keyCallback(item, index, array) : index;
		const valued = hasValueCallback ? valueCallback(item, index, array) : item;

		if (arrays) {
			const existing = map.get(keyed);

			if (existing == null) {
				map.set(keyed, [valued]);
			} else {
				(existing as unknown[]).push(valued);
			}
		} else {
			map.set(keyed, valued);
		}
	}

	return map;
}

/**
 * Create a Map from an array of items using a specific key
 *
 * If multiple items have the same key, the latest item's value will be used
 *
 * @param array Array to convert
 * @param key Callback or key to use for grouping
 * @param value Callback or key to use for value, defaulting to the item itself
 * @returns Map of keyed values
 *
 * @example
 * ```typescript
 * toMap(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value,
 *   item => item.id,
 * ); // => Map { 10 => 3, 20 => 2 }
 * ```
 */
export function toMap<
	Item,
	KeyArg extends KeyOrCallback<Item, Key>,
	ValueArg extends KeyOrCallback<Item>,
>(
	array: Item[],
	key: KeyArg,
	value: ValueArg,
): Map<KeyOrCallbackKey<Item, KeyArg>, KeyOrCallbackValue<Item, ValueArg>>;

/**
 * Create a Map from an array of items using a specific key
 *
 * If multiple items have the same key, the latest item will be used
 *
 * @param array Array to convert
 * @param key Callback or key to use for grouping
 * @returns Map of keyed items
 *
 * @example
 * ```typescript
 * toMap(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value,
 * ); // => Map { 10 => {id: 3, value: 10}, 20 => {id: 2, value: 20} }
 * ```
 */
export function toMap<Item, KeyArg extends KeyOrCallback<Item, Key>>(
	array: Item[],
	key: KeyArg,
): Map<KeyOrCallbackKey<Item, KeyArg>, Item>;

/**
 * Create a Map from an array of items _(using indices as keys)_
 *
 * @param array Array to convert
 * @returns Map of indiced items
 *
 * @example
 * ```typescript
 * toMap(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 * ); // => Map { 0 => {id: 1, value: 10}, 1 => {id: 2, value: 20}, 2 => {id: 3, value: 10} }
 * ```
 */
export function toMap<Item>(array: Item[]): Map<number, Item>;

export function toMap(array: unknown[], first?: unknown, second?: unknown): unknown {
	return getMapValues(array, first, second, false);
}

/**
 * Create a Map from an array of items using a specific key, grouping values into arrays
 *
 * _Available as `toMapArrays` and `toMap.arrays`_
 *
 * @param array Array to convert
 * @param key Callback or key to use for grouping
 * @param value Callback or key to use for value, defaulting to the item itself
 * @returns Map of keyed arrays of values
 *
 * @example
 * ```typescript
 * toMapArrays(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value,
 *   item => item.id,
 * ); // => Map { 10 => [1, 3], 20 => [2] }
 * ```
 */
export function toMapArrays<
	Item,
	KeyArg extends KeyOrCallback<Item, Key>,
	ValueArg extends KeyOrCallback<Item>,
>(
	array: Item[],
	key: KeyArg,
	value: ValueArg,
): Map<KeyOrCallbackKey<Item, KeyArg>, Array<KeyOrCallbackValue<Item, ValueArg>>>;

/**
 * Create a Map from an array of items using a specific key, grouping items into arrays
 *
 * _Available as `toMapArrays` and `toMap.arrays`_
 *
 * @param array Array to convert
 * @param key Callback or key to use for grouping
 * @returns Map of keyed arrays of items
 *
 * @example
 * ```typescript
 * toMapArrays(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value,
 * ); // => Map { 10 => [{id: 1, value: 10}, {id: 3, value: 10}], 20 => [{id: 2, value: 20}] }
 * ```
 */
export function toMapArrays<Item, KeyArg extends KeyOrCallback<Item, Key>>(
	array: Item[],
	key: KeyArg,
): Map<KeyOrCallbackKey<Item, KeyArg>, Item[]>;

export function toMapArrays(array: unknown[], first?: unknown, second?: unknown): unknown {
	return getMapValues(array, first, second, true);
}

// #endregion

// #region Namespace

export declare namespace toMap {
	export var arrays: typeof toMapArrays;
}

// #endregion

// #region Initialization

toMap.arrays = toMapArrays;

// #endregion
