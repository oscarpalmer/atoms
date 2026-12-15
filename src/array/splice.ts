import {insertValues} from '../internal/array/insert';
import {ARRAY_INSERT_TYPE_SPLICE} from '../models/array/array.misc.model';

// #region Functions

/**
 * Add items into an array at a specific index, and remove a specific number of items
 *
 * _(Uses chunking to avoid exceeding the call stack)_
 *
 * @param array Original array
 * @param start Index to start from
 * @param amount Number of items to remove
 * @param added Added items
 * @returns Removed items
 *
 * @example
 * ```typescript
 * splice(
 *   [1, 2, 3, 4, 5],
 *   2,
 *   2,
 *   [6, 7]
 * ); // => [3, 4], array becomes [1, 2, 6, 7, 5]
 * ```
 */
export function splice<Item>(array: Item[], start: number, amount: number, added: Item[]): Item[];

/**
 * Add items into an array at a specific index
 *
 * _(Uses chunking to avoid exceeding the call stack)_
 *
 * @param array Original array
 * @param start Index to start from
 * @param added Added items
 * @returns Removed items
 *
 * @example
 * ```typescript
 * splice(
 *   [1, 2, 3, 4, 5],
 *   2,
 *   [6, 7]
 * ); // => [], array becomes [1, 2, 6, 7, 3, 4, 5]
 * ```
 */
export function splice<Item>(array: Item[], start: number, added: Item[]): Item[];

/**
 * Remove _(up to)_ a specific number of items from an array, starting from a specific index
 *
 * _(Uses chunking to avoid exceeding the call stack)_
 *
 * @param array Original array
 * @param start Index to start from
 * @param amount Number of items to remove
 * @returns Removed items
 *
 * @example
 * ```typescript
 * splice(
 *   [1, 2, 3, 4, 5],
 *   2,
 *   2,
 * ); // => [3, 4], array becomes [1, 2, 5]
 * ```
 */
export function splice<Item>(array: Item[], start: number, amount: number): Item[];

/**
 * Remove all items from an array, starting from a specific index
 *
 * _(Uses chunking to avoid exceeding the call stack)_
 *
 * @param array Original array
 * @param start Index to start from
 * @returns Removed items
 *
 * @example
 * ```typescript
 * splice(
 *   [1, 2, 3, 4, 5],
 *   2,
 * ); // => [3, 4, 5], array becomes [1, 2]
 * ```
 */
export function splice<Item>(array: Item[], start: number): Item[];

export function splice(
	array: unknown,
	start: unknown,
	deleteCountOrItems?: unknown,
	items?: unknown,
): unknown[] {
	const deleteCountIsNumber = typeof deleteCountOrItems === 'number';

	return insertValues(
		ARRAY_INSERT_TYPE_SPLICE,
		array,
		deleteCountIsNumber ? items : deleteCountOrItems,
		start,
		deleteCountIsNumber ? deleteCountOrItems : 0,
	) as unknown[];
}

// #endregion
