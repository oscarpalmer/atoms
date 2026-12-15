import {partial} from '../internal/value/partial';
import type {PlainObject} from '../models/misc.model';

// #region Functions

/**
 * Create a new object with only specific keys
 *
 * @param value Original object
 * @param keys Keys to use
 * @returns Partial object
 */
export function pick<Value extends PlainObject, ValueKey extends keyof Value>(
	value: Value,
	keys: ValueKey[],
): Pick<Value, ValueKey> {
	return partial(value, keys, false);
}

// #endregion
