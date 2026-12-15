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
 * first(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value,
 *   10,
 * ); // => {id: 1, value: 10}
 * ```
 */
export function first<Item, Callback extends (item: Item, index: number, array: Item[]) => unknown>(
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
 * first(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   'value',
 *   10,
 * ); // => {id: 1, value: 10}
 * ```
 */
export function first<Item extends PlainObject, ItemKey extends keyof Item>(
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
 * first(
 *   [{id: 1, value: 10}, {id: 2, value: 'a'}, {id: 3, value: 'b'}],
 *   (item): item is {id: number; value: string} => typeof item.value === 'string',
 * ); // => {id: 2, value: 'a'}
 * ```
 */
export function first<Item, Narrowed extends Item>(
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
 * first(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   item => item.value === 10,
 * ); // => {id: 1, value: 10}
 * ```
 */
export function first<Item>(
	array: Item[],
	filter: (item: Item, index: number, array: Item[]) => boolean,
): Item | undefined;

/**
 * Get the first item from an array
 *
 * @param array Array to get from
 * @returns First item, or `undefined` if the array is empty
 *
 * @example
 * ```typescript
 * first(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 * ); // => {id: 1, value: 10}
 * ```
 */
export function first<Item>(array: Item[]): Item | undefined;

export function first(array: unknown[], ...parameters: unknown[]): unknown {
	return findValue(array, {
		bare: true,
		input: parameters,
	})?.values[0];
}

/**
 * Get the first item matching the value, or a default value if none match
 *
 * _Available as `firstOrDefault` and `first.defaulted`_
 *
 * @param array Array to search
 * @param defaultValue Default value
 * @param callback Callback to get an item's value for matching
 * @param value Value to match
 * @returns First matching item, or the default value if none match
 *
 * @example
 * ```typescript
 * firstOrDefault(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   {id: -1, value: 30},
 *   item => item.value,
 *   30,
 * ); // => {id: -1, value: 30}
 * ```
 */
export function firstOrDefault<
	Item,
	Callback extends (item: Item, index: number, array: Item[]) => unknown,
>(array: Item[], defaultValue: Item, callback: Callback, value: ReturnType<Callback>): Item;

/**
 * Get the first item matching the value by key, or a default value if none match
 *
 * _Available as `firstOrDefault` and `first.defaulted`_
 *
 * @param array Array to search
 * @param defaultValue Default value
 * @param key Key to get an item's value for matching
 * @param value Value to match
 * @returns First matching item, or the default value if none match
 *
 * @example
 * ```typescript
 * firstOrDefault(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   {id: -1, value: 30},
 *   'value',
 *   30,
 * ); // => {id: -1, value: 30}
 * ```
 */
export function firstOrDefault<Item extends PlainObject, ItemKey extends keyof Item>(
	array: Item[],
	defaultValue: Item,
	key: ItemKey,
	value: Item[ItemKey],
): Item;

/**
 * Get the first narrowed item matching the filter, or a default value if none match
 *
 * _Available as `firstOrDefault` and `first.defaulted`_
 *
 * @param array Array to search
 * @param defaultValue Default value
 * @param filter Type guard to match and narrow items
 * @returns First narrowed item, or the default value if none match
 *
 * @example
 * ```typescript
 * firstOrDefault(
 *   [{id: 1, value: 10}, {id: 2, value: 'a'}, {id: 3, value: 'b'}],
 *   {id: -1, value: 'c'},
 *   (item): item is {id: number; value: string} => typeof item.value === 'string',
 * ); // => {id: 2, value: 'a'}
 * ```
 */
export function firstOrDefault<Item, Narrowed extends Item, Default>(
	array: Item[],
	defaultValue: Default,
	filter: (item: Item, index: number, array: Item[]) => item is Narrowed,
): Narrowed | Default;

/**
 * Get the first item matching the filter, or a default value if none match
 *
 * _Available as `firstOrDefault` and `first.defaulted`_
 *
 * @param array Array to search
 * @param defaultValue Default value
 * @param filter Filter callback
 * @returns First matching item, or the default value if none match
 *
 * @example
 * ```typescript
 * firstOrDefault(
 *   [{id: 1, value: 10}, {id: 2, value: 20}, {id: 3, value: 10}],
 *   {id: -1, value: 30},
 *   item => item.value === 30,
 * ); // => {id: -1, value: 30}
 * ```
 */
export function firstOrDefault<Item>(
	array: Item[],
	defaultValue: Item,
	filter: (item: Item, index: number, array: Item[]) => boolean,
): Item;

/**
 * Get the first item from an array, or a default value if the array is empty
 *
 * _Available as `firstOrDefault` and `first.defaulted`_
 *
 * @param array Array to get from
 * @param defaultValue Default value
 * @returns First item, or the default value if the array is empty
 *
 * @example
 * ```typescript
 * firstOrDefault([], {id: -1, value: 30}); // => {id: -1, value: 30}
 * ```
 */
export function firstOrDefault<Item>(array: Item[], defaultValue: Item): Item;

export function firstOrDefault(
	array: unknown[],
	defaultValue: unknown,
	...parameters: unknown[]
): unknown {
	return (
		findValue(array, {
			bare: true,
			input: parameters,
		})?.values[0] ?? defaultValue
	);
}

// #endregion

// #region Namespace

export declare namespace first {
	export var defaulted: typeof firstOrDefault;
}

// #endregion

// #region Initialization

first.defaulted = firstOrDefault;

// #endregion
