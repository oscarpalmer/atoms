import {isPlainObject} from '../internal/is';
import {round} from '../internal/math/misc';
import {compare, compareCached} from '../internal/value/compare';
import {
	arrayModifiers,
	SORT_DIRECTION_ASCENDING,
	SORT_DIRECTION_DESCENDING,
	SORT_PEEK_PERCENTAGE,
	SORT_THRESHOLD,
	SORTER_SYMBOL,
	type ArrayComparisonSorter,
	type ArrayKeySorter,
	type ArrayKeySorters,
	type ArraySorter,
	type ArraySorters,
	type ArrayValueSorter,
	type CompareCallback,
	type ComparisonSorter,
	type InternalSorter,
	type SortDecorated,
	type SortDirection,
	type Sorter,
	type SortHandler,
} from '../models/array/array.sort.model';
import type {ComparisonCached} from '../models/value/value.misc.model';
import type {GenericCallback, PlainObject} from '../models/misc.model';

// #region Instances

function Sorter(this: InternalSorter, sorters: SortHandler[]): void {
	this[SORTER_SYMBOL] = sorters;
}

Sorter.prototype.index = getSortedArrayIndex;
Sorter.prototype.is = isSortedArray;
Sorter.prototype.sort = sortArray;

// #endregion

// #region Functions

function getComparisonSorter(callback: Function, modifier: number): SortHandler {
	return {
		modifier,
		comparison: {
			simple: callback as GenericCallback,
		},
		get: false,
		instance: callback,
	};
}

function getComparisonValue(
	first: unknown,
	second: unknown,
	sorters: SortHandler[],
	length: number,
): number {
	for (let index = 0; index < length; index += 1) {
		const sorter = sorters[index];

		const firstValue = sorter.get ? sorter.value?.(first) : first;
		const secondValue = sorter.get ? sorter.value?.(second) : second;

		const comparison =
			(sorter.comparison?.complex?.(first, firstValue, second, secondValue) ??
				sorter.comparison?.simple?.(firstValue, secondValue) ??
				compare(firstValue, secondValue)) * sorter.modifier;

		if (comparison !== 0) {
			return comparison;
		}
	}

	return 0;
}

function getDecoratedComparison(
	first: SortDecorated,
	second: SortDecorated,
	sorters: SortHandler[],
	length: number,
): number {
	for (let index = 0; index < length; index += 1) {
		const sorter = sorters[index];

		const firstCached = first.values[index];
		const secondCached = second.values[index];

		const comparison =
			(sorter.comparison?.complex?.(
				first.item,
				firstCached.value,
				second.item,
				secondCached.value,
			) ??
				sorter.comparison?.simple?.(firstCached.value, secondCached.value) ??
				compareCached(firstCached, secondCached)) * sorter.modifier;

		if (comparison !== 0) {
			return comparison;
		}
	}

	return 0;
}

function getModifier(first: unknown, second: unknown): number {
	const direction =
		first === true || second === true ? SORT_DIRECTION_DESCENDING : SORT_DIRECTION_ASCENDING;

	return arrayModifiers[direction];
}

function getObjectSorter(obj: PlainObject, modifier: number): SortHandler | undefined {
	let sorter: SortHandler | undefined;

	if (typeof obj.comparison === 'function') {
		sorter = getComparisonSorter(obj.comparison, modifier);
	} else if (typeof obj.key === 'string') {
		sorter = getValueSortHandlers(obj.key, modifier);

		if (typeof obj.compare === 'function') {
			sorter.comparison = {
				complex: obj.compare as GenericCallback,
			};
		}
	} else if (typeof obj.value === 'function') {
		sorter = getValueSortHandlers(obj.value, modifier);
	}

	if (sorter != null && typeof obj.direction === 'string') {
		sorter.modifier = arrayModifiers[obj.direction] ?? modifier;
	}

	return sorter;
}

function getSortedArrayIndex(
	this: InternalSorter | SortHandler[],
	array: unknown[],
	item: unknown,
): number {
	if (!Array.isArray(array)) {
		return -1;
	}

	const {length} = array;

	if (length === 0) {
		return 0;
	}

	const sorters = Array.isArray(this) ? this : this[SORTER_SYMBOL];

	const sortersLength = sorters.length;

	if (getComparisonValue(item, array[0], sorters, sortersLength) < 0) {
		return 0;
	}

	if (getComparisonValue(item, array[length - 1], sorters, sortersLength) >= 0) {
		return length;
	}

	let low = 0;
	let high = length - 1;

	while (low <= high) {
		const mid = (low + high) >>> 1;

		if (getComparisonValue(item, array[mid], sorters, sortersLength) < 0) {
			high = mid - 1;
		} else {
			low = mid + 1;
		}
	}

	return low;
}

/**
 * Get the index for an item _(to be inserted into an array of items)_ based on sorters _(and an optional default direction)_
 *
 * _(If the array is not sorted, it will be treated as sorted, and the result may be inaccurate)_
 *
 * _Available as `getSortedIndex` and `sort.getIndex`_
 *
 * @param array Array to get the index from
 * @param item Item to get the index for
 * @param sorters Sorters to use to determine sorting
 * @param descending Sorted in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Index for item
 *
 * @example
 * ```typescript
 * getSortedIndex([1, 3, 2], 2, [{key: 'value', direction: 'asc'}]); // => 1
 * ```
 */
export function getSortedIndex<Item>(
	array: Item[],
	item: Item,
	sorters: Array<ArraySorter<Item>>,
	descending?: boolean,
): number;

/**
 * Get the index for an item _(to be inserted into an array of items)_ based on a sorter _(and an optional default direction)_
 *
 * _(If the array is not sorted, it will be treated as sorted, and the result may be inaccurate)_
 *
 * _Available as `getSortedIndex` and `sort.getIndex`_
 *
 * @param array Array to get the index from
 * @param item Item to get the index for
 * @param sorter Sorter to use to determine sorting
 * @param descending Sorted in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Index for item
 *
 * @example
 * ```typescript
 * getSortedIndex([1, 3, 2], 2, {key: 'value', direction: 'asc'}); // => 1
 * ```
 */
export function getSortedIndex<Item>(
	array: Item[],
	item: Item,
	sorter: ArraySorter<Item>,
	descending?: boolean,
): number;

/**
 * Get the index for an item _(to be inserted into an array of items)_ based on an optional default direction_
 *
 * _(If the array is not sorted, it will be treated as sorted, and the result may be inaccurate)_
 *
 * _Available as `getSortedIndex` and `sort.getIndex`_
 *
 * @param array Array to get the index from
 * @param item Item to get the index for
 * @param descending Sorted in descending order? _(defaults to `false`)_
 * @returns Index for item
 *
 * @example
 * ```typescript
 * getSortedIndex([1, 3, 2], 2); // => 1
 * ```
 */
export function getSortedIndex<Item>(array: Item[], item: Item, descending?: boolean): number;

export function getSortedIndex(
	array: unknown[],
	item: unknown,
	first?: unknown,
	second?: unknown,
): number {
	return getSortedArrayIndex.call(getSortHandlers(first, getModifier(first, second)), array, item);
}

function getSortHandler(value: unknown, modifier: number): SortHandler | undefined {
	switch (true) {
		case typeof value === 'function':
			return getComparisonSorter(value, modifier);

		case typeof value === 'string':
			return getValueSortHandlers(value, modifier);

		case isPlainObject(value):
			return getObjectSorter(value, modifier);

		case true:
			break;
	}

	return undefined;
}

function getSortHandlers(value: unknown, modifier: number): SortHandler[] {
	const array = Array.isArray(value) ? value : [value];
	const {length} = array;

	const sorters: SortHandler[] = [];

	for (let index = 0; index < length; index += 1) {
		const item = array[index];

		const sorter = getSortHandler(item, modifier);

		if (sorter != null) {
			sorters.push(sorter);
		}
	}

	if (sorters.length === 0) {
		return [
			{
				modifier,
				get: false,
				instance: 'default',
			},
		];
	}

	return sorters.filter(
		(value, index, array) => array.findIndex(next => next.instance === value.instance) === index,
	);
}

function getSortValues(
	item: unknown,
	sorters: SortHandler[],
	sortersLength: number,
): ComparisonCached[] {
	const values: ComparisonCached[] = [];

	for (let index = 0; index < sortersLength; index += 1) {
		const sorter = sorters[index];

		values.push({
			parts: undefined,
			value: sorter.get ? sorter.value?.(item) : item,
		});
	}

	return values;
}

function getValueSortHandlers(value: string | Function, modifier: number): SortHandler {
	const isFunction = typeof value === 'function';

	return {
		modifier,
		get: true,
		instance: value,
		value: isFunction ? value : (item: unknown) => (item as PlainObject)[value],
	};
}

/**
 * Initialize a sort handler with sorters _(and an optional default direction)_
 *
 * _Available as `initializeSorter` and `sort.initialize`_
 *
 * @param sorters Sorters to use for sorting
 * @param descending Sort in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Sort handler
 */
export function initializeSorter<Item>(
	sorters: Array<ArraySorter<Item>>,
	descending?: boolean,
): Sorter<Item>;

/**
 * Initialize a sort handler with a sorter _(and an optional default direction)_
 *
 * _Available as `initializeSorter` and `sort.initialize`_
 *
 * @param sorter Sorter to use for sorting
 * @param descending Sort in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Sort handler
 */
export function initializeSorter<Item>(
	sorter: ArraySorter<Item>,
	descending?: boolean,
): Sorter<Item>;

/**
 * Initialize a sort handler _(with an optional default direction)_
 *
 * _Available as `initializeSorter` and `sort.initialize`_
 *
 * @param descending Sort in descending order? _(defaults to `false`)_
 * @returns Sort handler
 */
export function initializeSorter<Item>(descending?: boolean): Sorter<Item>;

export function initializeSorter(first?: unknown, second?: unknown): Sorter<unknown> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Sorter(getSortHandlers(first, getModifier(first, second)));
}

/**
 * Is the array sorted according to the sorters _(and the optional default direction)_?
 *
 * _Available as `isSorted` and `sort.is`_
 *
 * @param array Array to check
 * @param sorters Sorters to determine sorting
 * @param descending Sorted in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns `true` if sorted, otherwise `false`
 *
 * @example
 * ```typescript
 * isSorted([1, 2, 3], [{key: 'value', direction: 'asc'}]); // => true
 * isSorted([3, 2, 1], [{key: 'value', direction: 'asc'}]); // => false
 * ```
 */
export function isSorted<Item>(
	array: Item[],
	sorters: Array<ArraySorter<Item>>,
	descending?: boolean,
): boolean;

/**
 * Is the array sorted according to the sorter _(and the optional default direction)_?
 *
 * _Available as `isSorted` and `sort.is`_
 *
 * @param array Array to check
 * @param sorter Sorter to determine sorting
 * @param descending Sorted in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns `true` if sorted, otherwise `false`
 *
 * @example
 * ```typescript
 * isSorted([1, 2, 3], {key: 'value', direction: 'asc'}); // => true
 * isSorted([3, 2, 1], {key: 'value', direction: 'asc'}); // => false
 * ```
 */
export function isSorted<Item>(
	array: Item[],
	sorter: ArraySorter<Item>,
	descending?: boolean,
): boolean;

/**
 * Is the array sorted?
 *
 * _Available as `isSorted` and `sort.is`_
 *
 * @param array Array to check
 * @param descending Sorted in descending order? _(defaults to `false`)_
 * @returns `true` if sorted, otherwise `false`
 *
 * @example
 * ```typescript
 * isSorted([1, 2, 3]); // => true
 * isSorted([3, 2, 1]); // => false
 * ```
 */
export function isSorted<Item>(array: Item[], descending?: boolean): boolean;

export function isSorted(array: unknown[], first?: unknown, second?: unknown): boolean {
	return isSortedArray.call(getSortHandlers(first, getModifier(first, second)), array);
}

function isSortedArray(this: InternalSorter | SortHandler[], array: unknown[]): boolean {
	if (!Array.isArray(array)) {
		return false;
	}

	const {length} = array;

	if (length < 2) {
		return true;
	}

	const sorters = Array.isArray(this) ? this : this[SORTER_SYMBOL];

	const sortersLength = sorters.length;

	let offset = 0;

	if (length >= SORT_THRESHOLD) {
		offset = round(length / SORT_PEEK_PERCENTAGE);
		offset = Math.min(offset, SORT_THRESHOLD);

		for (let index = 0; index < offset; index += 1) {
			if (
				getComparisonValue(array[index], array[index + 1], sorters, sortersLength) > 0 ||
				getComparisonValue(
					array[length - index - 2],
					array[length - index - 1],
					sorters,
					sortersLength,
				) > 0
			) {
				return false;
			}
		}
	}

	const end = length - offset - 1;

	for (let index = offset; index < end; index += 1) {
		const first = array[index];
		const second = array[index + 1];

		const comparison = getComparisonValue(first, second, sorters, sortersLength);

		if (comparison > 0) {
			return false;
		}
	}

	return true;
}

// Caching values only pays off when comparing them is expensive, i.e., strings that `compare` splits into words
function shouldDecorate(
	sample: ComparisonCached[],
	sorters: SortHandler[],
	sortersLength: number,
): boolean {
	for (let index = 0; index < sortersLength; index += 1) {
		if (sorters[index].comparison == null && typeof sample[index].value === 'string') {
			return true;
		}
	}

	return false;
}

/**
 * Sort an array of items using a comparison callback
 *
 * @param array Array to sort
 * @param comparator Comparator to use for sorting
 * @param descending Sort in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Sorted array
 *
 * @example
 * ```typescript
 * sort(
 *   [{id: 3}, {id: 1}, {id: 2}],
 *   (first, second) => first.id - second.id,
 * ); // => [{id: 1}, {id: 2}, {id: 3}]
 * ```
 */
export function sort<Item>(
	array: Item[],
	comparator: (first: Item, second: Item) => number,
	descending?: boolean,
): Item[];

/**
 * Sort an array of items, using multiple sorters to sort by specific values
 *
 * @param array Array to sort
 * @param sorters Sorters to use for sorting
 * @param descending Sort in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Sorted array
 *
 * @example
 * ```typescript
 * sort(
 *   [{id: 3}, {id: 1}, {id: 2}],
 *   [{key: 'id', direction: 'asc'}],
 * ); // => [{id: 1}, {id: 2}, {id: 3}]
 * ```
 */
export function sort<Item>(
	array: Item[],
	sorters: Array<ArraySorter<Item>>,
	descending?: boolean,
): Item[];

/**
 * Sort an array of items, using a single sorter to sort by a specific value
 *
 * @param array Array to sort
 * @param sorter Sorter to use for sorting
 * @param descending Sort in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Sorted array
 *
 * @example
 * ```typescript
 * sort(
 *   [{id: 3}, {id: 1}, {id: 2}],
 *   {key: 'id', direction: 'asc'},
 * ); // => [{id: 1}, {id: 2}, {id: 3}]
 * ```
 */
export function sort<Item>(array: Item[], sorter: ArraySorter<Item>, descending?: boolean): Item[];

/**
 * Sort an array of items
 *
 * @param array Array to sort
 * @param descending Sort in descending order? _(defaults to `false`)_
 * @returns Sorted array
 *
 * @example
 * ```typescript
 * sort([3, 1, 2]); // => [1, 2, 3]
 * ```
 */
export function sort<Item>(array: Item[], descending?: boolean): Item[];

export function sort(array: unknown[], first?: unknown, second?: unknown): unknown[] {
	return sortArray.call(getSortHandlers(first, getModifier(first, second)), array);
}

/**
 * Sort a copied array of items using a comparison callback
 *
 * @param array Array to copy and sort
 * @param comparator Comparator to use for sorting
 * @param descending Sort in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Sorted array
 *
 * @example
 * ```typescript
 * sortCopy(
 *   [{id: 3}, {id: 1}, {id: 2}],
 *   (first, second) => first.id - second.id,
 * ); // => [{id: 1}, {id: 2}, {id: 3}]
 * ```
 */
export function sortCopy<Item>(
	array: Item[],
	comparator: (first: Item, second: Item) => number,
	descending?: boolean,
): Item[];

/**
 * Sort a copied array of items, using multiple sorters to sort by specific values
 *
 * @param array Array to copy and sort
 * @param sorters Sorters to use for sorting
 * @param descending Sort in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Sorted array
 *
 * @example
 * ```typescript
 * sortCopy(
 *   [{id: 3}, {id: 1}, {id: 2}],
 *   [{key: 'id', direction: 'asc'}],
 * ); // => [{id: 1}, {id: 2}, {id: 3}]
 * ```
 */
export function sortCopy<Item>(
	array: Item[],
	sorters: Array<ArraySorter<Item>>,
	descending?: boolean,
): Item[];

/**
 * Sort a copied array of items, using a single sorter to sort by a specific value
 *
 * @param array Array to copy and sort
 * @param sorter Sorter to use for sorting
 * @param descending Sort in descending order? _(defaults to `false`; overridden by individual sorters)_
 * @returns Sorted array
 *
 * @example
 * ```typescript
 * sortCopy(
 *   [{id: 3}, {id: 1}, {id: 2}],
 *   {key: 'id', direction: 'asc'},
 * ); // => [{id: 1}, {id: 2}, {id: 3}]
 * ```
 */
export function sortCopy<Item>(
	array: Item[],
	sorter: ArraySorter<Item>,
	descending?: boolean,
): Item[];

/**
 * Sort a copied array of items
 *
 * @param array Array to copy and sort
 * @param descending Sort in descending order? _(defaults to `false`)_
 * @returns Sorted array
 *
 * @example
 * ```typescript
 * sortCopy([3, 1, 2]); // => [1, 2, 3]
 * ```
 */
export function sortCopy<Item>(array: Item[], descending?: boolean): Item[];

export function sortCopy(array: unknown[], first?: unknown, second?: unknown): unknown[] {
	return sortArray.call(getSortHandlers(first, getModifier(first, second)), array, true);
}

function sortArray(
	this: InternalSorter | SortHandler[],
	array: unknown[],
	copy?: unknown,
): unknown[] {
	if (!Array.isArray(array)) {
		return [];
	}

	const sorters = Array.isArray(this) ? this : this[SORTER_SYMBOL];
	const {length} = sorters;

	if (array.length < 2) {
		return copy === true ? array.slice() : array;
	}

	if (sorters.length === 1) {
		const sorter = sorters[0];

		if (sorter.comparison?.simple != null && !sorter.get) {
			return sortSimpleArray(
				array,
				sorter.comparison.simple,
				sorter.modifier === -1,
				copy === true,
			);
		}
	}

	const target = copy === true ? array.slice() : array;

	let sampleIndex = 0;

	while (sampleIndex < target.length && target[sampleIndex] === undefined) {
		sampleIndex += 1;
	}

	const sample =
		sampleIndex < target.length ? getSortValues(target[sampleIndex], sorters, length) : undefined;

	if (sample == null || !shouldDecorate(sample, sorters, length)) {
		return target.sort((first, second) => getComparisonValue(first, second, sorters, length));
	}

	return sortDecoratedArray(target, sorters, length, sampleIndex, sample);
}

/**
 * Sort an array by first computing each item's sort values _(and, lazily, their comparison parts)_
 * only once, instead of once per comparison
 *
 * Mirrors `Array.prototype.sort`: `undefined` values and holes are never compared, but moved to the end
 */
function sortDecoratedArray(
	array: unknown[],
	sorters: SortHandler[],
	sortersLength: number,
	sampleIndex: number,
	sample: ComparisonCached[],
): unknown[] {
	const {length} = array;
	const decorated: SortDecorated[] = [];

	let undefineds = 0;

	for (let index = 0; index < length; index += 1) {
		const item = array[index];

		if (item === undefined) {
			if (index in array) {
				undefineds += 1;
			}

			continue;
		}

		decorated.push({
			item,
			values: index === sampleIndex ? sample : getSortValues(item, sorters, sortersLength),
		});
	}

	decorated.sort((first, second) => getDecoratedComparison(first, second, sorters, sortersLength));

	const sorted = decorated.length;
	const filled = sorted + undefineds;

	for (let index = 0; index < sorted; index += 1) {
		array[index] = decorated[index].item;
	}

	for (let index = sorted; index < filled; index += 1) {
		array[index] = undefined;
	}

	for (let index = filled; index < length; index += 1) {
		delete array[index];
	}

	return array;
}

function sortSimpleArray(
	array: unknown[],
	comparison: (first: unknown, second: unknown) => number,
	descending: boolean,
	copy: boolean,
): unknown[] {
	const handler = (first: unknown, second: unknown) =>
		comparison(descending ? second : first, descending ? first : second);

	return copy === true ? array.slice().sort(handler) : array.sort(handler);
}

// #endregion

// #region Namespace

export declare namespace sort {
	export var copy: typeof sortCopy;
	export var getIndex: typeof getSortedIndex;
	export var initialize: typeof initializeSorter;
	export var is: typeof isSorted;
}

// #endregion

// #region Initialization

sort.copy = sortCopy;
sort.getIndex = getSortedIndex;
sort.initialize = initializeSorter;
sort.is = isSorted;

// #endregion

// #region Exports

export {
	SORT_DIRECTION_ASCENDING,
	SORT_DIRECTION_DESCENDING,
	type ArrayComparisonSorter,
	type ArrayKeySorter,
	type ArrayKeySorters,
	type ArraySorter,
	type ArraySorters,
	type ArrayValueSorter,
	type CompareCallback,
	type ComparisonSorter,
	type SortDirection,
	type Sorter,
};

// #endregion
