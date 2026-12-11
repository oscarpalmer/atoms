import type {Key} from '../../models/misc.model';
import {setRecordValue} from '../value/misc';
import {getArrayCallbacks} from './callbacks';

// #region Functions

export function groupValues(
	array: unknown[],
	key: unknown,
	value: unknown,
	arrays: boolean,
): Record<Key, unknown> {
	if (!Array.isArray(array) || array.length === 0) {
		return {};
	}

	const callbacks = getArrayCallbacks(undefined, key, value);

	const keyCallback = callbacks?.keyed;
	const valueCallback = callbacks?.value;

	const hasKeyCallback = keyCallback != null;
	const hasValueCallback = valueCallback != null;

	const {length} = array;
	const record: Record<Key, unknown> = {};

	for (let index = 0; index < length; index += 1) {
		const item = array[index];

		const keyed = hasKeyCallback ? keyCallback(item, index, array) : index;
		const valued = hasValueCallback ? valueCallback(item, index, array) : item;

		if (arrays) {
			const existing = record[keyed];

			if (Array.isArray(existing)) {
				existing.push(valued);
			} else {
				setRecordValue(record, keyed, [valued]);
			}
		} else {
			setRecordValue(record, keyed, valued);
		}
	}

	return record;
}

// #endregion
