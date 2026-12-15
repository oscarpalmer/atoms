import {partial} from '../internal/value/partial';
import type {PlainObject} from '../models/misc.model';

// #region Functions

/**
 * Create a new object without specific keys
 *
 * @param value Original object
 * @param keys Keys to omit
 * @returns Partial object
 */
export function omit<Value extends PlainObject, ValueKey extends keyof Value>(
	value: Value,
	keys: ValueKey[],
): Omit<Value, ValueKey> {
	return partial(value, keys, true);
}

// #endregion
