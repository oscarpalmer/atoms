import type {GenericCallback, PlainObject} from '../../models/misc.model';
import {SIZED_MAXIMUM_ABSOLUTE, SIZED_MAXIMUM_DEFAULT} from '../../models/sized.model';
import {clamp} from '../number';

// #region Functions

function getSizedMaximum(first: unknown): number {
	return typeof first === 'number' && !Number.isNaN(first)
		? clamp(Math.floor(first), 1, SIZED_MAXIMUM_ABSOLUTE)
		: SIZED_MAXIMUM_DEFAULT;
}

export function getSizedOptions(
	first: unknown,
	second: unknown,
	allowObject: boolean,
): [number, GenericCallback | undefined] {
	if (typeof first === 'number') {
		return [getSizedMaximum(first), undefined];
	}

	if (Array.isArray(first) || first == null) {
		if (typeof second === 'number') {
			return [getSizedMaximum(second), undefined];
		}

		if (allowObject && typeof second === 'object' && second !== null) {
			return getSizedOptionsFromObject(second as PlainObject);
		}
	}

	if (allowObject && typeof first === 'object' && first !== null) {
		return getSizedOptionsFromObject(first as PlainObject);
	}

	return [SIZED_MAXIMUM_DEFAULT, undefined];
}

function getSizedOptionsFromObject(options: PlainObject): [number, GenericCallback | undefined] {
	return [
		getSizedMaximum(options.maximum),
		typeof options.onEviction === 'function' ? (options.onEviction as GenericCallback) : undefined,
	];
}

// #endregion
