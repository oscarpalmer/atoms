import {isNumber} from '../internal/is';
import type {NestedArray} from '../models/misc.model';

// #region Functions

/**
 * Flatten an array _(using native `flat` and maximum depth)_
 *
 * @param array Array to flatten
 * @returns Flattened array
 *
 * @example
 * ```typescript
 * flatten([1, [2, [3, 4], 5], 6]); // => [1, 2, 3, 4, 5, 6]
 * ```
 */
export function flatten<Item>(array: Item[]): Array<NestedArray<Item>>;

/**
 * Flatten an array to a specific depth _(using native `flat`)_
 *
 * @param array Array to flatten
 * @param depth Maximum depth to flatten
 * @returns Flattened array
 *
 * @example
 * ```typescript
 * flatten([1, [2, [3, 4], 5], 6], 1); // => [1, 2, [3, 4], 5, 6]
 * ```
 */
export function flatten<Item, Depth extends number>(
	array: Item[],
	depth: Depth,
): Array<FlatArray<Item[], Depth>>;

export function flatten(array: unknown[], depth?: number): unknown[] {
	return Array.isArray(array) ? array.flat(isNumber(depth) ? depth : Number.POSITIVE_INFINITY) : [];
}

// #endregion
