import {findValue} from '../internal/array/find';
import type {PlainObject} from '../models/misc.model';

// #region Functions

/**
 * Get the _only_ item matching the value
 *
 * _Throws if multiple items match_
 *
 * @param array Array to search
 * @param callback Callback to get an item's value for matching
 * @param value Value to match
 * @returns Only matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * single(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   item => item.id,
 *   2
 * ); // => {id: 2}
 * ```
 */
export function single<
	Item,
	Callback extends (item: Item, index: number, array: Item[]) => unknown,
>(array: Item[], callback: Callback, value: ReturnType<Callback>): Item | undefined;

/**
 * Get the _only_ item matching the value by key
 *
 * _Throws if multiple items match_
 *
 * @param array Array to search
 * @param key Key to get an item's value for matching
 * @param value Value to match
 * @returns Only matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * single(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   'id',
 *   2
 * ); // => {id: 2}
 * ```
 */
export function single<Item extends PlainObject, ItemKey extends keyof Item>(
	array: Item[],
	key: ItemKey,
	value: Item[ItemKey],
): Item | undefined;

/**
 * Get the _only_ narrowed item matching the filter
 *
 * _Throws if multiple items match_
 *
 * @param array Array to search
 * @param filter Type guard to match and narrow items
 * @returns Only narrowed item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * single(
 *   [{id: 1, value: 10}, {id: 2, value: 'a'}, {id: 3, value: 'b'}],
 *   (item): item is {id: number; value: number} => typeof item.value === 'number',
 * ); // => {id: 1, value: 10}
 * single(
 *   [{id: 1, value: 10}, {id: 2, value: 'a'}, {id: 3, value: 'b'}],
 *   (item): item is {id: number; value: string} => typeof item.value === 'string',
 * ); // => throws an error as there are two matches
 * ```
 */
export function single<Item, Narrowed extends Item>(
	array: Item[],
	filter: (item: Item, index: number, array: Item[]) => item is Narrowed,
): Narrowed | undefined;

/**
 * Get the _only_ item matching the filter
 *
 * _Throws if multiple items match_
 *
 * @param array Array to search
 * @param filter Filter callback
 * @returns Only matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * single(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   item => item.id === 2
 * ); // => {id: 2}
 * ```
 */
export function single<Item>(
	array: Item[],
	filter: (item: Item, index: number, array: Item[]) => boolean,
): Item | undefined;

export function single(array: unknown[], ...parameters: unknown[]): unknown {
	const result = findValue(array, {
		input: parameters,
		limit: 2,
	});

	if (result == null) {
		return undefined;
	}

	if (result.values.length > 1) {
		throw new Error(SINGLE_MESSAGE);
	}

	return result.values[0];
}

// #endregion

// #region Variables

const SINGLE_MESSAGE = 'Multiple items were found';

// #endregion
