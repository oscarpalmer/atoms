import {findValue} from '../internal/array/find';
import type {PlainObject} from '../models/misc.model';

// #region Functions

/**
 * Get the first item matching the value
 *
 * @param array Array to search
 * @param callback Callback to get an item's value for matching
 * @param value Value to match
 * @returns First matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * find(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value,
 *   10,
 * ); // => {id: 1, value: 10}
 * ```
 */
export function find<Item, Callback extends (item: Item, index: number, array: Item[]) => unknown>(
	array: Item[],
	callback: Callback,
	value: ReturnType<Callback>,
): Item | undefined;

/**
 * Get the first item matching the value by key
 *
 * @param array Array to search
 * @param key Key to get an item's value for matching
 * @param value Value to match
 * @returns First matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * find(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   'value',
 *   10,
 * ); // => {id: 1, value: 10}
 * ```
 */
export function find<Item extends PlainObject, ItemKey extends keyof Item>(
	array: Item[],
	key: ItemKey,
	value: Item[ItemKey],
): Item | undefined;

/**
 * Get the first narrowed item matching the filter
 *
 * @param array Array to search
 * @param filter Type guard to match and narrow items
 * @returns First narrowed item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * find(
 *   [{id: 1, value: 10}, {id: 2, value: 'a'}, {id: 3, value: 'b'}],
 *   (item): item is {id: number; value: string} => typeof item.value === 'string',
 * ); // => {id: 2, value: 'a'}
 * ```
 */
export function find<Item, Narrowed extends Item>(
	array: Item[],
	filter: (item: Item, index: number, array: Item[]) => item is Narrowed,
): Narrowed | undefined;

/**
 * Get the first item matching the filter
 *
 * @param array Array to search
 * @param filter Filter callback
 * @returns First matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * find(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value === 10,
 * ); // => {id: 1, value: 10}
 * ```
 */
export function find<Item>(
	array: Item[],
	filter: (item: Item, index: number, array: Item[]) => boolean,
): Item | undefined;

/**
 * Get the first item matching the value
 *
 * @param array Array to search
 * @param value Value to match
 * @returns First matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * find([1, 2, 3, 2, 1], 1); // => 1
 * ```
 */
export function find<Item>(array: Item[], value: Item): Item | undefined;

export function find(array: unknown[], ...parameters: unknown[]): unknown {
	return findValue(array, {
		input: parameters,
		reverse: false,
	})?.values[0];
}

/**
 * Get the last item matching the value
 *
 * _Available as `findLast` and `find.last`_
 *
 * @param array Array to search
 * @param callback Callback to get an item's value for matching
 * @param value Value to match
 * @returns Last matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * findLast(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value,
 *   10,
 * ); // => {id: 3, value: 10}
 * ```
 */
export function findLast<
	Item,
	Callback extends (item: Item, index: number, array: Item[]) => unknown,
>(array: Item[], callback: Callback, value: ReturnType<Callback>): Item | undefined;

/**
 * Get the last item matching the value by key
 *
 * _Available as `findLast` and `find.last`_
 *
 * @param array Array to search
 * @param key Key to get an item's value for matching
 * @param value Value to match
 * @returns Last matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * findLast(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   'value',
 *   10,
 * ); // => {id: 3, value: 10}
 * ```
 */
export function findLast<Item extends PlainObject, ItemKey extends keyof Item>(
	array: Item[],
	key: ItemKey,
	value: Item[ItemKey],
): Item | undefined;

/**
 * Get the last narrowed item matching the filter
 *
 * _Available as `findLast` and `find.last`_
 *
 * @param array Array to search
 * @param filter Type guard to match and narrow items
 * @returns Last narrowed item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * findLast(
 *   [{id: 1, value: 10}, {id: 2, value: 'a'}, {id: 3, value: 'b'}],
 *   (item): item is {id: number; value: string} => typeof item.value === 'string',
 * ); // => {id: 3, value: 'b'}
 * ```
 */
export function findLast<Item, Narrowed extends Item>(
	array: Item[],
	filter: (item: Item, index: number, array: Item[]) => item is Narrowed,
): Narrowed | undefined;

/**
 * Get the last item matching the filter
 *
 * _Available as `findLast` and `find.last`_
 *
 * @param array Array to search
 * @param filter Filter callback
 * @returns Last matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * findLast(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value === 10,
 * ); // => {id: 3, value: 10}
 * ```
 */
export function findLast<Item>(
	array: Item[],
	filter: (item: Item, index: number, array: Item[]) => boolean,
): Item | undefined;

/**
 * Get the last item matching the value
 *
 * _Available as `findLast` and `find.last`_
 *
 * @param array Array to search
 * @param value Value to match
 * @returns Last matching item, or `undefined` if none match
 *
 * @example
 * ```typescript
 * findLast([1, 2, 3, 2, 1], 1); // => 1
 * ```
 */
export function findLast<Item>(array: Item[], value: Item): Item | undefined;

export function findLast(array: unknown[], ...parameters: unknown[]): unknown {
	return findValue(array, {
		input: parameters,
		reverse: true,
	})?.values[0];
}

// #endregion

// #region Namespace

export declare namespace find {
	export var last: typeof findLast;
}

// #endregion

// #region Initialization

find.last = findLast;

// #endregion
