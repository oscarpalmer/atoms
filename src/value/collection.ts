import {isInstanceOfConstructor, isPrimitive} from '../internal/is';
import {initializeEqualizer} from '../internal/value/equal';
import type {Equalizer} from '../models/value/value.equal.model';

// #region Functions

function getEqualizer(): Equalizer {
	equalizer ??= initializeEqualizer();

	return equalizer;
}

/**
 * Does the value exist for a key in a Map?
 *
 * @param map Map to check in
 * @param value Value to check for
 * @returns `true` if the value exists, otherwise `false`
 *
 * @example
 * ```typescript
 * const map = new Map([['a', 1], ['b', 2]]);
 * inMap(map, 1); // true
 * inMap(map, 3); // false
 * ```
 */
export function inMap<Value>(map: Map<unknown, Value>, value: Value): boolean;

/**
 * Does the value exist for a key in a Map?
 *
 * @param map Map to check in
 * @param value Value to check for
 * @param key Return the key instead of the value
 * @returns Key for the value if it exists, otherwise `undefined`
 *
 * @example
 * ```typescript
 * const map = new Map([['a', 1], ['b', 2]]);
 * inMap(map, 1, true); // 'a'
 * inMap(map, 3, true); // undefined
 * ```
 */
export function inMap<Key, Value>(map: Map<Key, Value>, value: Value, key: true): Key;

export function inMap<Key, Value>(map: Map<Key, Value>, value: Value, key?: unknown): unknown {
	const getKey = key === true;

	if (!isInstanceOfConstructor(Map, map)) {
		return getKey ? undefined : false;
	}

	const equalizer = getEqualizer();
	const primitive = isPrimitive(value);

	for (const [itemKey, item] of map) {
		if (Object.is(item, value) || (!primitive && equalizer.compare(item, value))) {
			return getKey ? itemKey : true;
		}
	}

	return getKey ? undefined : false;
}

/**
 * Does the value exist in a Set?
 *
 * @param set Set to check in
 * @param value Value to check for
 * @returns `true` if the value exists, otherwise `false`
 */
export function inSet<Value>(set: Set<Value>, value: Value): boolean {
	if (!isInstanceOfConstructor(Set, set)) {
		return false;
	}

	if (set.has(value)) {
		return true;
	}

	if (isPrimitive(value)) {
		return false;
	}

	const equalizer = getEqualizer();

	for (const item of set) {
		if (equalizer.compare(item, value)) {
			return true;
		}
	}

	return false;
}

// #endregion

// #region Variables

let equalizer: Equalizer;

// #endregion
