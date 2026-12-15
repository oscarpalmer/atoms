import {findValue} from '../internal/array/find';
import type {PlainObject} from '../models/misc.model';

// #region Functions

/**
 * Get the last item matching the value
 *
 * @param array Array to search
 * @param callback Callback to get an item's value for matching
 * @param value Value to match
 * @returns Last matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * last(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value,
 *   10,
 * ); // => {id: 3, value: 10}
 * ```
 */
export function last<Item, Callback extends (item: Item, index: number, array: Item[]) => unknown>(
	array: Item[],
	callback: Callback,
	value: ReturnType<Callback>,
): Item | undefined;

/**
 * Get the last item matching the value by key
 *
 * @param array Array to search
 * @param key Key to get an item's value for matching
 * @param value Value to match
 * @returns Last matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * last(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   'value',
 *   10,
 * ); // => {id: 3, value: 10}
 * ```
 */
export function last<Item extends PlainObject, ItemKey extends keyof Item>(
	array: Item[],
	key: ItemKey,
	value: Item[ItemKey],
): Item | undefined;

/**
 * Get the last narrowed item matching the filter
 *
 * @param array Array to search
 * @param filter Type guard to match and narrow items
 * @returns Last narrowed item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * last(
 *   [{id: 1, value: 10}, {id: 2, value: 'a'}, {id: 3, value: 'b'}],
 *   (item): item is {id: number; value: string} => typeof item.value === 'string',
 * ); // => {id: 3, value: 'b'}
 * ```
 */
export function last<Item, Narrowed extends Item>(
	array: Item[],
	filter: (item: Item, index: number, array: Item[]) => item is Narrowed,
): Narrowed | undefined;

/**
 * Get the last item matching the filter
 *
 * @param array Array to search
 * @param filter Filter callback
 * @returns Last matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * last(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value === 10,
 * ); // => {id: 3, value: 10}
 * ```
 */
export function last<Item>(
	array: Item[],
	filter: (item: Item, index: number, array: Item[]) => boolean,
): Item | undefined;

/**
 * Get the last item from an array
 *
 * @param array Array to get from
 * @returns Last item, or `undefined` if the array is empty
 *
 * @example
 * ```typescript
 * last([1, 2, 3]); // => 3
 * ```
 */
export function last<Item>(array: Item[]): Item | undefined;

export function last(array: unknown[], ...parameters: unknown[]): unknown {
	return findValue(array, {
		bare: true,
		input: parameters,
		reverse: true,
	})?.values[0];
}

/**
 * Get the last item matching the value, or a default value if none match
 *
 * _Available as `lastOrDefault` and `last.defaulted`_
 *
 * @param array Array to search
 * @param defaultValue Default value
 * @param callback Callback to get an item's value for matching
 * @param value Value to match
 * @returns Last matching item, or the default value if none match
 *
 * @example
 * ```typescript
 * lastOrDefault(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   {id: -1, value: 30},
 *   item => item.value,
 *   30,
 * ); // => {id: -1, value: 30}
 * ```
 */
export function lastOrDefault<
	Item,
	Callback extends (item: Item, index: number, array: Item[]) => unknown,
>(array: Item[], defaultValue: Item, callback: Callback, value: ReturnType<Callback>): Item;

/**
 * Get the last item matching the value by key, or a default value if none match
 *
 * _Available as `lastOrDefault` and `last.defaulted`_
 *
 * @param array Array to search
 * @param defaultValue Default value
 * @param key Key to get an item's value for matching
 * @param value Value to match
 * @returns Last matching item, or the default value if none match
 *
 * @example
 * ```typescript
 * lastOrDefault(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   {id: -1, value: 30},
 *   'value',
 *   30,
 * ); // => {id: -1, value: 30}
 * ```
 */
export function lastOrDefault<Item extends PlainObject, ItemKey extends keyof Item>(
	array: Item[],
	defaultValue: Item,
	key: ItemKey,
	value: Item[ItemKey],
): Item;

/**
 * Get the last narrowed item matching the filter, or a default value if none match
 *
 * _Available as `lastOrDefault` and `last.defaulted`_
 *
 * @param array Array to search
 * @param defaultValue Default value
 * @param filter Type guard to match and narrow items
 * @returns Last narrowed item, or the default value if none match
 *
 * @example
 * ```typescript
 * lastOrDefault(
 *   [{id: 1, value: 10}, {id: 2, value: 'a'}, {id: 3, value: 'b'}],
 *   {id: -1, value: 'c'},
 *   (item): item is {id: number; value: string} => typeof item.value === 'string',
 * ); // => {id: 3, value: 'b'}
 * ```
 */
export function lastOrDefault<Item, Narrowed extends Item, Default>(
	array: Item[],
	defaultValue: Default,
	filter: (item: Item, index: number, array: Item[]) => item is Narrowed,
): Narrowed | Default;

/**
 * Get the last item matching the filter, or a default value if none match
 *
 * _Available as `lastOrDefault` and `last.defaulted`_
 *
 * @param array Array to search
 * @param defaultValue Default value
 * @param filter Filter callback
 * @returns Last matching item, or the default value if none match
 *
 * @example
 * ```typescript
 * lastOrDefault(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   {id: -1, value: 30},
 *   item => item.value === 30,
 * ); // => {id: -1, value: 30}
 * ```
 */
export function lastOrDefault<Item>(
	array: Item[],
	defaultValue: Item,
	filter: (item: Item, index: number, array: Item[]) => boolean,
): Item;

/**
 * Get the last item from an array, or a default value if the array is empty
 *
 * _Available as `lastOrDefault` and `last.defaulted`_
 *
 * @param array Array to get from
 * @param defaultValue Default value
 * @returns Last item, or the default value if the array is empty
 *
 * @example
 * ```typescript
 * lastOrDefault([], {id: -1, value: 30}); // => {id: -1, value: 30}
 * ```
 */
export function lastOrDefault<Item>(array: Item[], defaultValue: Item): Item;

export function lastOrDefault(
	array: unknown[],
	defaultValue: unknown,
	...parameters: unknown[]
): unknown {
	return (
		findValue(array, {
			bare: true,
			input: parameters,
			reverse: true,
		})?.values[0] ?? defaultValue
	);
}

// #endregion

// #region Namespace

export declare namespace last {
	export var defaulted: typeof lastOrDefault;
}

// #endregion

// #region Initialization

last.defaulted = lastOrDefault;

// #endregion
