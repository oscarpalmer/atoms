import {
	ARRAY_MATCH_COMPARISON_END,
	ARRAY_MATCH_COMPARISON_INSIDE,
	ARRAY_MATCH_COMPARISON_SAME,
	ARRAY_MATCH_COMPARISON_START,
	arrayMatchInvalid,
	arrayMatchOutside,
	arrayMatchOutsides,
} from '../../models/array/array.match.model';
import type {ArrayComparison} from '../../models/array/array.misc.model';
import type {GenericCallback, PlainObject} from '../../models/misc.model';
import {getArrayCallback} from './callbacks';

// #region Functions

/**
 * Is the needle array at the end of the haystack array?
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param callback Callback to get an item's value for matching
 * @returns `true` if the haystack ends with the needle, otherwise `false`
 *
 * @example
 * ```typescript
 * endsWithArray(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 2}, {id: 3}],
 *   item => item.id,
 * ); // => true
 * ```
 */
export function endsWithArray<Item>(
	haystack: Item[],
	needle: Item[],
	callback: (item: Item, index: number, array: Item[]) => unknown,
): boolean;

/**
 * Is the needle array at the end of the haystack array?
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param key Key to get an item's value for matching
 * @returns `true` if the haystack ends with the needle, otherwise `false`
 *
 * @example
 * ```typescript
 * endsWithArray(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 2}, {id: 3}],
 *   'id',
 * ); // => true
 * ```
 */
export function endsWithArray<Item extends PlainObject>(
	haystack: Item[],
	needle: Item[],
	key: keyof Item,
): boolean;

/**
 * Is the needle array at the end of the haystack array?
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @returns `true` if the haystack ends with the needle, otherwise `false`
 *
 * @example
 * ```typescript
 * endsWithArray([1, 2, 3], [2, 3]); // => true
 * ```
 */
export function endsWithArray<Item>(haystack: Item[], needle: Item[]): boolean;

export function endsWithArray(haystack: unknown[], needle: unknown[], key?: unknown): boolean {
	return matchesAt(haystack, needle, key, true);
}

function evaluatePosition(
	haystack: unknown[],
	haystackLength: number,
	needle: unknown[],
	needleLength: number,
	key?: unknown,
): readonly [number, ArrayComparison] {
	const callback = getArrayCallback(key);

	const limit = haystackLength - needleLength + 1;

	const needles = getNeedles(needle, callback);

	for (let haystackIndex = 0; haystackIndex < limit; haystackIndex += 1) {
		if (!inHaystack(haystack, haystackIndex, needles, 0, callback)) {
			continue;
		}

		if (needleLength === 1) {
			return [haystackIndex, getName(haystackIndex, haystackLength, needleLength)];
		}

		for (let needleIndex = 1; needleIndex < needleLength; needleIndex += 1) {
			if (!inHaystack(haystack, haystackIndex, needles, needleIndex, callback)) {
				break;
			}

			if (needleIndex === needleLength - 1) {
				return [haystackIndex, getName(haystackIndex, haystackLength, needleLength)];
			}
		}
	}

	return arrayMatchOutside;
}

/**
 * Get the position of an array within another array
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param callback Callback to get an item's value for matching
 * @returns Position of the needle within the haystack
 *
 * @example
 * ```typescript
 * getArrayComparison(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 2}, {id: 3}],
 *   item => item.id,
 * ); // => 'end'
 * ```
 */
export function getArrayComparison<Item>(
	haystack: Item[],
	needle: Item[],
	callback: (item: Item, index: number, array: Item[]) => unknown,
): ArrayComparison;

/**
 * Get the position of an array within another array
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param key Key to get an item's value for matching
 * @returns Position of the needle within the haystack
 *
 * @example
 * ```typescript
 * getArrayComparison(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 2}, {id: 3}],
 *   'id',
 * ); // => 'end'
 * ```
 */
export function getArrayComparison<Item extends PlainObject>(
	haystack: Item[],
	needle: Item[],
	key: keyof Item,
): ArrayComparison;

/**
 * Get the position of an array within another array
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @returns Position of the needle within the haystack
 *
 * @example
 * ```typescript
 * getArrayComparison([1, 2, 3], [2, 3]); // => 'end'
 * ```
 */
export function getArrayComparison<Item>(haystack: Item[], needle: Item[]): ArrayComparison;

export function getArrayComparison(
	haystack: unknown[],
	needle: unknown[],
	key?: unknown,
): ArrayComparison {
	return getPosition(haystack, needle, key)[1];
}

function getName(start: number, haystack: number, needle: number): ArrayComparison {
	if (start === 0) {
		return haystack === needle ? ARRAY_MATCH_COMPARISON_SAME : ARRAY_MATCH_COMPARISON_START;
	}

	return start + needle === haystack ? ARRAY_MATCH_COMPARISON_END : ARRAY_MATCH_COMPARISON_INSIDE;
}

function getNeedles(needle: unknown[], callback?: GenericCallback): unknown[] {
	const needles = callback == null ? needle : needle.slice();

	if (callback != null) {
		for (let needleIndex = 0; needleIndex < needles.length; needleIndex += 1) {
			needles[needleIndex] = callback(needle[needleIndex], needleIndex, needle);
		}
	}

	return needles;
}

function getPosition(
	haystack: unknown[],
	needle: unknown[],
	key?: unknown,
): readonly [number, ArrayComparison] {
	if (!Array.isArray(haystack) || !Array.isArray(needle)) {
		return arrayMatchInvalid;
	}

	const haystackLength = haystack.length;
	const needleLength = needle.length;

	if (haystackLength === 0 || needleLength === 0) {
		return arrayMatchOutside;
	}

	if (needleLength > haystackLength) {
		return arrayMatchOutside;
	}

	return evaluatePosition(haystack, haystackLength, needle, needleLength, key);
}

function inHaystack(
	haystack: unknown[],
	haystackIndex: number,
	needleValues: unknown[],
	needleIndex: number,
	callback?: GenericCallback,
): boolean {
	const index = haystackIndex + needleIndex;

	if (callback == null) {
		return Object.is(haystack[index], needleValues[needleIndex]);
	}

	return Object.is(callback(haystack[index], index, haystack), needleValues[needleIndex]);
}

/**
 * Does the needle array exist within the haystack array?
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param callback Callback to get an item's value for matching
 * @returns `true` if the haystack includes the needle, otherwise `false`
 *
 * @example
 * ```typescript
 * includesArray(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 2}, {id: 3}],
 *   item => item.id,
 * ); // => true
 * ```
 */
export function includesArray<Item>(
	haystack: Item[],
	needle: Item[],
	callback: (item: Item, index: number, array: Item[]) => unknown,
): boolean;

/**
 * Does the needle array exist within the haystack array?
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param key Key to get an item's value for matching
 * @returns `true` if the haystack includes the needle, otherwise `false`
 *
 * @example
 * ```typescript
 * includesArray(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 2}, {id: 3}],
 *   'id',
 * ); // => true
 * ```
 */
export function includesArray<Item extends PlainObject>(
	haystack: Item[],
	needle: Item[],
	key: keyof Item,
): boolean;

/**
 * Does the needle array exist within the haystack array?
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @returns `true` if the haystack includes the needle, otherwise `false`
 *
 * @example
 * ```typescript
 * includesArray([1, 2, 3], [2, 3]); // => true
 * ```
 */
export function includesArray<Item>(haystack: Item[], needle: Item[]): boolean;

export function includesArray(haystack: unknown[], needle: unknown[], key?: unknown): boolean {
	return !arrayMatchOutsides.has(getPosition(haystack, needle, key)[1]);
}

/**
 * Get the index of an array within another array
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param callback Callback to get an item's value for matching
 * @returns Index of the needle's start within the haystack, or `-1` if it is not found
 *
 * @example
 * ```typescript
 * indexOfArray(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 2}, {id: 3}],
 *   item => item.id,
 * ); // => 1
 * ```
 */
export function indexOfArray<Item>(
	haystack: Item[],
	needle: Item[],
	callback: (item: Item, index: number, array: Item[]) => unknown,
): number;

/**
 * Get the index of an array within another array
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param key Key to get an item's value for matching
 * @returns Index of the needle's start within the haystack, or `-1` if it is not found
 *
 * @example
 * ```typescript
 * indexOfArray(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 2}, {id: 3}],
 *   'id',
 * ); // => 1
 * ```
 */
export function indexOfArray<Item extends PlainObject>(
	haystack: Item[],
	needle: Item[],
	key: keyof Item,
): number;

/**
 * Get the index of an array within another array
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @returns Index of the needle's start within the haystack, or `-1` if it is not found
 *
 * @example
 * ```typescript
 * indexOfArray([1, 2, 3], [2, 3]); // => 1
 * ```
 */
export function indexOfArray<Item>(haystack: Item[], needle: Item[]): number;

export function indexOfArray(haystack: unknown[], needle: unknown[], key?: unknown): number {
	return getPosition(haystack, needle, key)[0];
}

function matchesAt(
	haystack: unknown[],
	needle: unknown[],
	key: unknown,
	endsWith: boolean,
): boolean {
	if (!Array.isArray(haystack) || !Array.isArray(needle)) {
		return false;
	}

	const haystackLength = haystack.length;
	const needleLength = needle.length;

	if (needleLength === 0 || needleLength > haystackLength) {
		return false;
	}

	const start = endsWith ? haystackLength - needleLength : 0;

	const callback = getArrayCallback(key);

	for (let index = 0; index < needleLength; index += 1) {
		const haystackIndex = start + index;
		const haystackItem = haystack[haystackIndex];
		const needleItem = needle[index];

		const haystackValue =
			callback == null ? haystackItem : callback(haystackItem, haystackIndex, haystack);

		const needleValue = callback == null ? needleItem : callback(needleItem, index, needle);

		if (!Object.is(haystackValue, needleValue)) {
			return false;
		}
	}

	return true;
}

/**
 * Is the needle array at the start of the haystack array?
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param callback Callback to get an item's value for matching
 * @returns `true` if the haystack starts with the needle, otherwise `false`
 *
 * @example
 * ```typescript
 * startsWithArray(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 1}, {id: 2}],
 *   item => item.id,
 * ); // => true
 * ```
 */
export function startsWithArray<Item>(
	haystack: Item[],
	needle: Item[],
	callback: (item: Item, index: number, array: Item[]) => unknown,
): boolean;

/**
 * Is the needle array at the start of the haystack array?
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @param key Key to get an item's value for matching
 * @returns `true` if the haystack starts with the needle, otherwise `false`
 *
 * @example
 * ```typescript
 * startsWithArray(
 *   [{id: 1}, {id: 2}, {id: 3}],
 *   [{id: 1}, {id: 2}],
 *   'id',
 * ); // => true
 * ```
 */
export function startsWithArray<Item extends PlainObject>(
	haystack: Item[],
	needle: Item[],
	key: keyof Item,
): boolean;

/**
 * Is the needle array at the start of the haystack array?
 *
 * @param haystack Haystack array
 * @param needle Needle array
 * @returns `true` if the haystack starts with the needle, otherwise `false`
 *
 * @example
 * ```typescript
 * startsWithArray([1, 2, 3], [1, 2]); // => true
 * ```
 */
export function startsWithArray<Item>(haystack: Item[], needle: Item[]): boolean;

export function startsWithArray(haystack: unknown[], needle: unknown[], key?: unknown): boolean {
	return matchesAt(haystack, needle, key, false);
}

// #endregion
