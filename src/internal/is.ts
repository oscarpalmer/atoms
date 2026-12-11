import {FUNCTION_NAME_ASYNC} from '../models/function/misc.model';
import type {
	ArrayOrPlainObject,
	Constructor,
	GenericAsyncCallback,
	Key,
	PlainObject,
	Primitive,
	Thenable,
	TypedArray,
} from '../models/misc.model';

// #region Functions

/**
 * Is the value an array or a plain object?
 *
 * @param value Value to check
 * @returns `true` if the value is an array or a plain object, otherwise `false`
 */
export function isArrayOrPlainObject(value: unknown): value is ArrayOrPlainObject {
	return Array.isArray(value) || isPlainObject(value);
}

/**
 * Is the value an asynchronous function?
 *
 * _The function must be declared with the `async` keyword to be considered asynchronous; to more properly detect asynchronicity, use this helper together with `isPromise`/`isThenable`_
 *
 * @param value Value to check
 * @returns `true` if the value is an asynchronous function, otherwise `false`
 */
export function isAsyncFunction(value: unknown): value is GenericAsyncCallback {
	return typeof value === 'function' && value.constructor.name === FUNCTION_NAME_ASYNC;
}

/**
 * Is the value a constructor function?
 *
 * @param value Value to check
 * @returns `true` if the value is a constructor function, otherwise `false`
 */
export function isConstructor(value: unknown): value is Constructor {
	return typeof value === 'function' && value.prototype?.constructor === value;
}

/**
 * Is the value an instance of the constructor?
 *
 * @param constructor Class constructor
 * @param value Value to check
 * @returns `true` if the value is an instance of the constructor, otherwise `false`
 */
export function isInstanceOf<Instance>(
	constructor: Constructor<Instance>,
	value: unknown,
): value is Instance {
	return (
		value != null &&
		(typeof value === 'function' || typeof value === 'object') &&
		isConstructor(constructor) &&
		value instanceof constructor
	);
}

/**
 * @internal
 */
export function isInstanceOfConstructor<Instance>(
	constructor: Constructor<Instance>,
	value: unknown,
): value is Instance {
	return (
		value != null &&
		(typeof value === 'function' || typeof value === 'object') &&
		value instanceof constructor
	);
}

/**
 * Is the value a _Key_?
 *
 * @param value Value to check
 * @returns `true` if the value is a _Key_ _(`number` or `string`)_, otherwise `false`
 */
export function isKey(value: unknown): value is Key {
	return typeof value === 'number' || typeof value === 'string';
}

/**
 * Is the value not an array or a plain object?
 *
 * @param value Value to check
 * @returns `true` if the value is not an array or a plain object, otherwise `false`
 */
export function isNonArrayOrPlainObject<Value>(
	value: Value,
): value is Exclude<Value, ArrayOrPlainObject> {
	return !isArrayOrPlainObject(value);
}

/**
 * Is the value not an asynchronous function?
 *
 * @param value Value to check
 * @returns `true` if the value is not an asynchronous function, otherwise `false`
 */
export function isNonAsyncFunction<Value>(
	value: Value,
): value is Exclude<Value, GenericAsyncCallback> {
	return !isAsyncFunction(value);
}

/**
 * Is the value not a constructor function?
 *
 * @param value Value to check
 * @returns `true` if the value is not a constructor function, otherwise `false`
 */
export function isNonConstructor<Value>(value: Value): value is Exclude<Value, Constructor> {
	return !isConstructor(value);
}

/**
 * Is the value not an instance of the constructor?
 *
 * @param constructor Class constructor
 * @param value Value to check
 * @returns `true` if the value is not an instance of the constructor, otherwise `false`
 */
export function isNonInstanceOf<Instance, Value>(
	constructor: Constructor<Instance>,
	value: Value,
): value is Exclude<Value, Instance> {
	return !isInstanceOf(constructor, value);
}

/**
 * Is the value not a _Key_?
 *
 * @param value Value to check
 * @returns `true` if the value is not a _Key_ _(`number` or `string`)_, otherwise `false`
 */
export function isNonKey<Value>(value: Value): value is Exclude<Value, Key> {
	return !isKey(value);
}

/**
 * Is the value not a number?
 *
 * @param value Value to check
 * @returns `true` if the value is not a `number`, otherwise `false`
 */
export function isNonNumber<Value>(value: Value): value is Exclude<Value, number> {
	return !isNumber(value);
}

/**
 * Is the value not a plain object?
 *
 * @param value Value to check
 * @returns `true` if the value is not a plain object, otherwise `false`
 */
export function isNonPlainObject<Value>(value: Value): value is Exclude<Value, PlainObject> {
	return !isPlainObject(value);
}

/**
 * Is the value not a primitive value?
 *
 * @param value Value to check
 * @returns `true` if the value is not a primitive value, otherwise `false`
 */
export function isNonPrimitive<Value>(value: Value): value is Exclude<Value, Primitive> {
	return !isPrimitive(value);
}

/**
 * Is the value not a promise?
 *
 * @param value Value to check
 * @returns `true` if the value is not a `Promise`, otherwise `false`
 */
export function isNonPromise<Value>(value: Value): value is Exclude<Value, Promise<unknown>> {
	return !isPromise(value);
}

/**
 * Is the value not a property key? _(`number`, `string`, or `symbol`)_
 *
 * @param value Value to check
 * @returns `true` if the value is not a property key, otherwise `false`
 */
export function isNonPropertyKey<Value>(value: Value): value is Exclude<Value, PropertyKey> {
	return !isPropertyKey(value);
}

/**
 * Is the value not a template strings array?
 *
 * @param value Value to check
 * @returns `true` if the value is not a `TemplateStringsArray`, otherwise `false`
 */
export function isNonTemplateStringsArray<Value>(
	value: Value,
): value is Exclude<Value, TemplateStringsArray> {
	return !isTemplateStringsArray(value);
}

/**
 * Is the value not _"thenable"_, i.e., not like a promise?
 *
 * @param value Value to check
 * @returns `true` if the value is not thenable, otherwise `false`
 */
export function isNonThenable<Value>(value: Value): value is Exclude<Value, Thenable> {
	return !isThenable(value);
}

/**
 * Is the value not a typed array?
 *
 * @param value Value to check
 * @returns `true` if the value is not a typed array, otherwise `false`
 */
export function isNonTypedArray<Value>(value: Value): value is Exclude<Value, TypedArray> {
	return !isTypedArray(value);
}

/**
 * Is the value a number?
 *
 * @param value Value to check
 * @returns `true` if the value is a `number`, otherwise `false`
 */
export function isNumber(value: unknown): value is number {
	return typeof value === 'number' && !Number.isNaN(value);
}

/**
 * Is the value a plain object?
 *
 * @param value Value to check
 * @returns `true` if the value is a plain object, otherwise `false`
 */
export function isPlainObject(value: unknown): value is PlainObject {
	if (value === null || typeof value !== 'object' || value === Object.prototype) {
		return false;
	}

	const prototype = Object.getPrototypeOf(value);

	if (
		prototype !== null &&
		prototype !== Object.prototype &&
		Object.getPrototypeOf(prototype) !== null
	) {
		return false;
	}

	return !(Symbol.toStringTag in value || Symbol.iterator in value);
}

/**
 * Is the value a primitive value?
 *
 * @param value Value to check
 * @returns `true` if the value is a primitive value, otherwise `false`
 */
export function isPrimitive(value: unknown): value is Primitive {
	if (value == null) {
		return true;
	}

	const type = typeof value;

	return (
		type === 'bigint' ||
		type === 'boolean' ||
		type === 'number' ||
		type === 'string' ||
		type === 'symbol'
	);
}

/**
 * Is the value a promise?
 *
 * @param value Value to check
 * @returns `true` if the value is a `Promise`, otherwise `false`
 */
export function isPromise(value: unknown): value is Promise<unknown> {
	return isInstanceOfConstructor(Promise, value);
}

/**
 * Is the value a property key? _(`number`, `string`, or `symbol`)_
 *
 * @param value Value to check
 * @returns `true` if the value is a property key, otherwise `false`
 */
export function isPropertyKey(value: unknown): value is PropertyKey {
	return typeof value === 'number' || typeof value === 'string' || typeof value === 'symbol';
}

/**
 * Is the value a template strings array?
 *
 * @param value Value to check
 * @returns `true` if the value is a `TemplateStringsArray`, otherwise `false`
 */
export function isTemplateStringsArray(value: unknown): value is TemplateStringsArray {
	return Array.isArray(value) && Array.isArray((value as unknown as TemplateStringsArray).raw);
}

/**
 * Is the value _"thenable"_, i.e., like a promise?
 *
 * @param value Value to check
 * @returns `true` if the value is thenable, otherwise `false`
 */
export function isThenable(value: unknown): value is Thenable {
	return (
		typeof value === 'object' &&
		value !== null &&
		'then' in value &&
		typeof (value as PlainObject).then === 'function'
	);
}

/**
 * Is the value a typed array?
 *
 * @param value Value to check
 * @returns `true` if the value is a typed array, otherwise `false`
 */
export function isTypedArray(value: unknown): value is TypedArray {
	return ArrayBuffer.isView(value) && !(value instanceof DataView);
}

// #endregion
