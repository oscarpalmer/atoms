import {
	RESULT_MESSAGE_PROMISE,
	RESULT_MESSAGE_UNWRAP_ERROR,
	RESULT_MESSAGE_UNWRAP_INVALID,
	type Err,
	type Ok,
	type ResultLike,
} from '../../models/result.model';
import {isErrorLike, isOkLike, isResultLike} from './is';

// #region Functions

/**
 * Get the value of an ok result _(or throw with a custom message)_
 *
 * - _Available as `expectUnwrap` and `unwrap.expect`_
 * - _Throws a `TypeError` without the custom message if the value is not a result_
 *
 * @param value Result to unwrap
 * @param message Error message if unwrapping fails
 * @returns Unwrapped value
 */
export function expectUnwrap<V = unknown, E = Error>(value: ResultLike<V, E>, message: string): V {
	return unwrapValue(value, undefined, undefined, undefined, message) as V;
}

/**
 * Convert a result to a Promise
 *
 * Resolves if ok, rejects for error
 *
 * @param callback Callback to get the result
 * @returns Promised result
 */
export async function toPromise<Value, E = Error>(
	callback: () => ResultLike<Value, E>,
): Promise<Value>;

/**
 * Convert a result to a Promise
 *
 * Resolves if ok, rejects for error
 *
 * @param result Result to convert
 * @returns Promised result
 */
export async function toPromise<Value, E = Error>(result: ResultLike<Value, E>): Promise<Value>;

export function toPromise(result: unknown): Promise<unknown> {
	const actual = typeof result === 'function' ? result() : result;

	if (!isResultLike(actual)) {
		return Promise.reject(new TypeError(RESULT_MESSAGE_PROMISE));
	}

	return isOkLike(actual) ? Promise.resolve(actual.value) : Promise.reject(actual.error);
}

/**
 * Get the value of an ok result _(or a fallback value from an error handler)_
 *
 * _Throws if the value is not a result_
 *
 * @param value Result to unwrap
 * @param next Error handler to get the fallback value
 * @returns Ok value _(or fallback value)_
 *
 * @example
 * ```typescript
 * unwrap({ok: true, value: 42}, () => -1);                 // => 42
 * unwrap({ok: false, error: new Error('Oops')}, () => -1); // => -1
 * ```
 */
export function unwrap<V = unknown, E = Error, Next = V>(
	value: ResultLike<V, E>,
	next: (error: E) => Next,
): V | Next;

/**
 * Get the value of an ok result _(or a fallback value)_
 *
 * _Throws if the value is not a result_
 *
 * @param value Result to unwrap
 * @param next Fallback value
 * @returns Ok value _(or fallback value)_
 *
 * @example
 * ```typescript
 * unwrap({ok: true, value: 42}, -1);                 // => 42
 * unwrap({ok: false, error: new Error('Oops')}, -1); // => -1
 * ```
 */
export function unwrap<V = unknown, E = Error, Next = V>(
	value: ResultLike<V, E>,
	next: Next,
): V | Next;

/**
 * Get the value of an ok result
 *
 * _Throws if the result is an error, or if the value is not a result_
 *
 * @param value Result to unwrap
 * @returns Ok value
 *
 * @example
 * ```typescript
 * unwrap({ok: true, value: 42});                 // => 42
 * unwrap({ok: false, error: new Error('Oops')}); // => throws Error('Oops')
 * ```
 */
export function unwrap<V = unknown, E = Error>(value: ResultLike<V, E>): V;

export function unwrap(value: unknown, ...args: unknown[]): unknown {
	return unwrapValue(value, args);
}

export function unwrapValue(
	value: unknown,
	args?: unknown[],
	ok?: boolean,
	error?: boolean,
	message?: string,
): unknown {
	if (ok ?? isOkLike(value)) {
		return (value as Ok<unknown, unknown>).value;
	}

	const valueAsError = value as Err<unknown, unknown>;

	error ??= isErrorLike(value);

	if (!error) {
		throw new TypeError(RESULT_MESSAGE_UNWRAP_INVALID);
	}

	if (args == null || args.length === 0) {
		if (valueAsError.error instanceof Error) {
			throw message == null ? valueAsError.error : new Error(message, {cause: valueAsError.error});
		}

		throw new Error(message ?? RESULT_MESSAGE_UNWRAP_ERROR, {cause: valueAsError.error});
	}

	const [unwrapper] = args;

	return typeof unwrapper === 'function' ? unwrapper(valueAsError.error) : unwrapper;
}

// #endregion

// #region Namespace

export declare namespace unwrap {
	export var expect: typeof expectUnwrap;
}

// #endregion

// #region Initialization

unwrap.expect = expectUnwrap;

// #endregion
