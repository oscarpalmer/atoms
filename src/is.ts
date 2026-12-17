import {isNumber, isPlainObject} from './internal/is';

// #region Functions

/**
 * Is the value empty, or only containing `null` or `undefined` values?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isEmpty(value: unknown): boolean {
	if (value == null) {
		return true;
	}

	if (typeof value === 'string') {
		return value.length === 0;
	}

	if (Array.isArray(value)) {
		return value.every(item => item == null);
	}

	if (value instanceof Map || value instanceof Set) {
		const values = value.values();

		for (const item of values) {
			if (item != null) {
				return false;
			}
		}

		return true;
	}

	if (isPlainObject(value)) {
		return Object.values(value).every(item => item == null);
	}

	return false;
}

/**
 * Is the value not empty, or holding non-empty values?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNonEmpty(value: unknown): boolean {
	return !isEmpty(value);
}

/**
 * Is the value not `undefined` or `null`?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNonNullable<Value>(value: Value): value is Exclude<Value, undefined | null> {
	return value != null;
}

/**
 * Is the value not `undefined`, `null`, empty _(not counting whitespace-only strings)_, or only containing `null` or `undefined` values?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNonNullableOrEmpty(value: unknown): boolean {
	return !isEmpty(value);
}

/**
 * Is the value not `undefined`, `null`, empty _(counting whitespace-only strings)_, or only containing `null` or `undefined` values?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNonNullableOrWhitespace(value: unknown): boolean {
	return typeof value === 'string' ? value.trim().length > 0 : !isEmpty(value);
}

/**
 * Is the value not a number or a number-like string?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNonNumerical(value: unknown): boolean {
	return !isNumerical(value);
}

/**
 * Is the value not an object _(or function)_?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNonObject<Value>(value: Value): value is Exclude<Value, object> {
	return !isObject(value);
}

/**
 * Is the value `undefined` or `null`?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNullable(value: unknown): value is undefined | null {
	return value == null;
}

/**
 * Is the value `undefined`, `null`, empty _(not counting whitespace-only strings)_, or only containing `null` or `undefined` values?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNullableOrEmpty(value: unknown): boolean {
	return isEmpty(value);
}

/**
 * Is the value `undefined`, `null`, empty _(counting whitespace-only strings)_, or only containing `null` or `undefined` values?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNullableOrWhitespace(value: unknown): boolean {
	return typeof value === 'string' ? value.trim().length === 0 : isEmpty(value);
}

/**
 * Is the value a number or a number-like string?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isNumerical(value: unknown): value is number | `${number}` {
	return (
		isNumber(value) ||
		(typeof value === 'string' && value.trim().length > 0 && !Number.isNaN(+value))
	);
}

/**
 * Is the value an object _(or function)_?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isObject(value: unknown): value is object {
	return (typeof value === 'object' && value !== null) || typeof value === 'function';
}

// #endregion

// #region Exports

export {
	isArrayOrPlainObject,
	isAsyncFunction,
	isAsyncGenerator,
	isAsyncGeneratorFunction,
	isConstructor,
	isGenerator,
	isGeneratorFunction,
	isInstanceOf,
	isKey,
	isNonArrayOrPlainObject,
	isNonAsyncFunction,
	isNonConstructor,
	isNonInstanceOf,
	isNonKey,
	isNonNumber,
	isNonPlainObject,
	isNonPrimitive,
	isNonPromise,
	isNonPropertyKey,
	isNonSafeNumber,
	isNonTemplateStringsArray,
	isNonThenable,
	isNonTypedArray,
	isNumber,
	isPlainObject,
	isPrimitive,
	isPromise,
	isPropertyKey,
	isSafeNumber,
	isTemplateStringsArray,
	isThenable,
	isTypedArray,
} from './internal/is';

// #endregion
