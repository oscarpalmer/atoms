import {isArrayOrPlainObject} from '../internal/is';
import {ignoreKey} from '../internal/string/misc';
import type {ArrayOrPlainObject, PlainObject} from '../models/misc.model';
import {SMUSH_MAX_DEPTH, type Smushed} from '../models/value/value.misc.model';

// #region Functions

function flattenObject(
	value: ArrayOrPlainObject,
	depth: number,
	flattened: PlainObject,
	prefix?: string,
): void {
	if (depth >= SMUSH_MAX_DEPTH) {
		return;
	}

	const keys = Object.keys(value);
	const {length} = keys;

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];

		if (ignoreKey(key)) {
			continue;
		}

		const item = (value as PlainObject)[key];
		const prefixedKey = getPrefixedKey(prefix, key);

		if (isArrayOrPlainObject(item)) {
			flattened[prefixedKey] = Array.isArray(item) ? item.slice() : {...item};

			flattenObject(item, depth + 1, flattened, prefixedKey);
		} else {
			flattened[prefixedKey] = item;
		}
	}
}

function getPrefixedKey(prefix: string | undefined, key: string): string {
	if (prefix == null || prefix.length === 0) {
		return key;
	}

	return key.length === 0 ? prefix : `${prefix}.${key}`;
}

/**
 * Smush an object into a flat object that uses dot notation keys
 *
 * @param value Object to smush
 * @returns Smushed object with dot notation keys
 */
export function smush<Value extends PlainObject>(value: Value): Smushed<Value> {
	const smushed: PlainObject = {};

	if (typeof value === 'object' && value !== null) {
		flattenObject(value, 0, smushed);
	}

	return smushed as Smushed<Value>;
}

// #endregion

// #region Exports

export type {Smushed};

// #endregion
