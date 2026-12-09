import {isArrayOrPlainObject} from '../internal/is';
import {ignoreKey, join} from '../internal/string/misc';
import type {ArrayOrPlainObject, PlainObject} from '../models/misc.model';
import {SMUSH_MAX_DEPTH, type Smushed} from '../models/value/value.misc.model';

// #region Functions

function flattenObject(
	value: ArrayOrPlainObject,
	depth: number,
	smushed: WeakMap<WeakKey, PlainObject>,
	prefix?: string,
): PlainObject {
	if (depth >= SMUSH_MAX_DEPTH) {
		return {};
	}

	const handled = smushed.get(value);

	if (handled != null) {
		return handled;
	}

	const valueAsPlainObject = value as PlainObject;
	const keys = Object.keys(valueAsPlainObject);
	const {length} = keys;
	const flattened = {} as Record<string, unknown>;

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];

		if (ignoreKey(key)) {
			continue;
		}

		const val = valueAsPlainObject[key];

		if (isArrayOrPlainObject(val)) {
			const prefixedKey = join([prefix, key], '.');

			flattened[prefixedKey] = Array.isArray(val) ? val.slice() : {...val};

			const nested = flattenObject(val, depth + 1, smushed, prefixedKey);
			const nestedKeys = Object.keys(nested);
			const nestedLength = nestedKeys.length;

			for (let nestedIndex = 0; nestedIndex < nestedLength; nestedIndex += 1) {
				const nestedKey = nestedKeys[nestedIndex];

				flattened[nestedKey] = nested[nestedKey];
			}
		} else {
			flattened[join([prefix, key], '.')] = val;
		}
	}

	smushed.set(value, flattened);

	return flattened as PlainObject;
}

/**
 * Smush an object into a flat object that uses dot notation keys
 *
 * @param value Object to smush
 * @returns Smushed object with dot notation keys
 */
export function smush<Value extends PlainObject>(value: Value): Smushed<Value> {
	return (
		typeof value === 'object' && value !== null ? flattenObject(value, 0, new WeakMap()) : {}
	) as Smushed<Value>;
}

// #endregion

// #region Exports

export type {Smushed};

// #endregion
