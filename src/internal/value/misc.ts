import type {PlainObject} from '../../models/misc.model';
import {PROPERTY_PROTO} from '../constants';

// #region Functions

export function setRecordValue(record: PlainObject, key: string, value: unknown): void {
	if (key === PROPERTY_PROTO) {
		// Plain assignment would replace the record's prototype, not set a key
		Object.defineProperty(record, key, {
			configurable: true,
			enumerable: true,
			value,
			writable: true,
		});
	} else {
		record[key] = value;
	}
}

// #endregion
