import {
	MATH_AGGREGATION_MAX,
	MATH_AGGREGATION_MIN,
	MATH_MESSAGE_AGGREGATION_KEY,
	type MathAggregation,
	type MathAggregationCallback,
	type MathAggregationType,
	type MathNonAverageAggregationType,
} from '../../models/math.model';
import type {NumericalValues, PlainObject} from '../../models/misc.model';
import {isNonNumber, isPropertyKey} from '../is';

// #region Functions

export function aggregate(
	type: MathAggregationType,
	input: unknown,
	key: unknown,
	asArray?: unknown,
): MathAggregation {
	const length = Array.isArray(input) ? input.length : 0;

	const aggregation: MathAggregation = {
		array: false,
		asArray: asArray === true,
		count: 0,
		value: Number.NaN,
	};

	if (length === 0) {
		return aggregation;
	}

	const aggregator = aggregators[type];
	const callback = getAggregateCallback(key);

	if (callback == null && requiresKey.has(type)) {
		throw new TypeError(MATH_MESSAGE_AGGREGATION_KEY);
	}

	aggregation.array =
		callback != null && (type === MATH_AGGREGATION_MAX || type === MATH_AGGREGATION_MIN);

	let notNumber = true;

	for (let index = 0; index < length; index += 1) {
		const item = (input as unknown[])[index];

		const value = callback == null ? item : callback(item, index, input);

		if (isNonNumber(value)) {
			continue;
		}

		aggregation.value = aggregator(aggregation, value, notNumber, item);

		aggregation.count += 1;
		notNumber = false;
	}

	return aggregation;
}

function calculateSum(aggregation: MathAggregation, value: number, notNumber: boolean): number {
	return notNumber ? value : aggregation.value + value;
}

function getAbsoluteValue(
	this: (aggregation: MathAggregation, value: number) => boolean,
	aggregation: MathAggregation,
	value: number,
	notNumber: boolean,
	item?: unknown,
): number {
	if (notNumber || this(aggregation, value)) {
		aggregation.items ??= {};
		aggregation.items[value] ??= [];

		aggregation.items[value].push(item);

		return value;
	}

	return aggregation.value;
}

export function getAggregateCallback(key: unknown): Function | undefined {
	if (typeof key === 'function') {
		return key;
	}

	if (isPropertyKey(key)) {
		return (item: PlainObject): unknown => item[key];
	}

	return undefined;
}

export function getAggregated(
	type: MathNonAverageAggregationType,
	array: unknown[],
	key?: unknown,
	asArray?: unknown,
): unknown {
	const aggregation = aggregate(type, array, key, asArray);

	if (aggregation.count === 0) {
		if (aggregation.array) {
			return aggregation.asArray ? [] : undefined;
		}

		return Number.NaN;
	}

	if (aggregation.array) {
		const array = aggregation.items![aggregation.value];

		return aggregation.asArray ? array : array[0];
	}

	return aggregation.value;
}

function isMaxValue(aggregation: MathAggregation, value: number): boolean {
	return value >= aggregation.value;
}

function isMinValue(aggregation: MathAggregation, value: number): boolean {
	return value <= aggregation.value;
}

/**
 * Get the items with the maximum value from a list of items
 *
 * @param items List of items
 * @param callback Callback to get an item's value
 * @param asArray Get all items with the maximum value
 * @returns Items with the maximum value
 *
 * @example
 * ```typescript
 * max(
 *   [{id: 1, value: 10}, {id: 2, value: 20}],
 *   item => item.value,
 *
 * ); // => [{id: 2, value: 20}]
 *
 * max([], item => item.value); // => []
 * ```
 */
export function max<Item>(
	items: Item[],
	callback: (item: Item, index: number, array: Item[]) => number,
	asArray: true,
): Item[];

/**
 * Get the items with the maximum value from a list of items
 *
 * @param items List of items
 * @param key Key to use for value
 * @param asArray Get all items with the maximum value
 * @returns Items with the maximum value
 *
 * @example
 * ```typescript
 * max(
 *   [{id: 1, value: 10}, {id: 2, value: 20}],
 *   'value',
 * ); // => [{id: 2, value: 20}]
 *
 * max([], 'value'); // => []
 * ```
 */
export function max<Item extends PlainObject>(
	items: Item[],
	key: keyof NumericalValues<Item>,
	asArray: true,
): Item[];

/**
 * Get the item with the maximum value from a list of items
 *
 * @param items List of items
 * @param callback Callback to get an item's value
 * @returns Item with the maximum value, or `undefined` if no maximum can be found
 *
 * @example
 * ```typescript
 * max(
 *   [{id: 1, value: 10}, {id: 2, value: 20}],
 *   item => item.value,
 * ); // => {id: 2, value: 20}
 *
 * max([], item => item.value); // => undefined
 * ```
 */
export function max<Item>(
	items: Item[],
	callback: (item: Item, index: number, array: Item[]) => number,
): Item | undefined;

/**
 * Get the item with the maximum value from a list of items
 *
 * @param items List of items
 * @param key Key to use for value
 * @returns Item with the maximum value, or `undefined` if no maximum can be found
 *
 * @example
 * ```typescript
 * max(
 *   [{id: 1, value: 10}, {id: 2, value: 20}],
 *   'value',
 * ); // => {id: 2, value: 20}
 *
 * max([], 'value'); // => undefined
 * ```
 */
export function max<Item extends PlainObject>(
	items: Item[],
	key: keyof NumericalValues<Item>,
): Item | undefined;

export function max(array: unknown[], key: unknown, asArray?: boolean): unknown {
	return getAggregated(MATH_AGGREGATION_MAX, array, key, asArray);
}

/**
 * Get the minimum value from a list of items
 *
 * @param items List of items
 * @param callback Callback to get an item's value
 * @param asArray Get all items with the minimum value
 * @returns Items with the minimum value
 *
 * @example
 * ```typescript
 * min(
 *   [{id: 1, value: 10}, {id: 2, value: 5}],
 *   item => item.value,
 *   true,
 * ); // => [{id: 2, value: 5}]
 *
 * min([], item => item.value, true); // => []
 * ```
 */
export function min<Item>(
	items: Item[],
	callback: (item: Item, index: number, array: Item[]) => number,
	asArray: true,
): Item[];

/**
 * Get the items with the minimum value from a list of items
 *
 * @param items List of items
 * @param key Key to use for value
 * @param asArray Get all items with the minimum value
 * @returns Items with the minimum value
 *
 * @example
 * ```typescript
 * min(
 *   [{id: 1, value: 10}, {id: 2, value: 5}],
 *   'value',
 *   true,
 * ); // => [{id: 2, value: 5}]
 *
 * min([], 'value', true); // => []
 * ```
 */
export function min<Item extends PlainObject>(
	items: Item[],
	key: keyof NumericalValues<Item>,
	asArray: true,
): Item[];

/**
 * Get the minimum value from a list of items
 *
 * @param items List of items
 * @param callback Callback to get an item's value
 * @returns Item with the minimum value, or `undefined` if no minimum can be found
 *
 * @example
 * ```typescript
 * min(
 *   [{id: 1, value: 10}, {id: 2, value: 5}],
 *   item => item.value,
 * ); // => {id: 2, value: 5}
 *
 * min([], item => item.value); // => undefined
 * ```
 */
export function min<Item>(
	items: Item[],
	callback: (item: Item, index: number, array: Item[]) => number,
): Item | undefined;

/**
 * Get the minimum value from a list of items
 *
 * @param items List of items
 * @param key Key to use for value
 * @returns Item with the minimum value, or `undefined` if no minimum can be found
 *
 * @example
 * ```typescript
 * min(
 *   [{id: 1, value: 10}, {id: 2, value: 5}],
 *   'value',
 * ); // => {id: 2, value: 5}
 *
 * min([], 'value'); // => undefined
 * ```
 */
export function min<Item extends PlainObject>(
	items: Item[],
	key: keyof NumericalValues<Item>,
): Item | undefined;

export function min(array: unknown[], key: unknown, asArray?: boolean): unknown {
	return getAggregated(MATH_AGGREGATION_MIN, array, key, asArray);
}

// #endregion

// #region Variables

const aggregators: Record<MathAggregationType, MathAggregationCallback> = {
	average: calculateSum,
	max: getAbsoluteValue.bind(isMaxValue),
	min: getAbsoluteValue.bind(isMinValue),
	sum: calculateSum,
};

const requiresKey: Set<string> = new Set([MATH_AGGREGATION_MAX, MATH_AGGREGATION_MIN]);

// #endregion
