import type {
	Attempted,
	AttemptItems,
	AttemptOptions,
	AttemptResults,
	Result,
} from '../../models/result.model';
import {RESULT_MESSAGE_ATTEMPT} from '../../models/result.model';
import {isArrayOrPlainObject, isAsyncFunction, isThenable} from '../is';
import {isLazy, wrapLazy} from '../promise/lazy';
import {settlePromises} from '../promise/settle';
import {error, ok} from './value';

// #region Functions

/**
 * Wait for a list or keyed object of Promises and callbacks, catching any errors, and return their results
 *
 * - _Always returns a Promise, even if all callbacks are synchronous_
 * - _Only rejects if the signal is aborted_
 * - _Lazy Promises and callbacks respect the concurrency limit; only callbacks can be cancelled_
 *
 * @param items Promises, or callbacks that receive an AbortSignal
 * @param options Options or AbortSignal
 * @returns Promised results, in the same shape as the items
 */
export async function attempt<Items extends AttemptItems>(
	items: Items,
	options?: AbortSignal | AttemptOptions,
): Promise<AttemptResults<Items>>;

/**
 * Wait for a Promise, catching any errors, and return a result
 *
 * _Lazy Promises run when awaited_
 *
 * @param promise Promise to wait for
 * @param error Error handler
 * @returns Promised result
 */
export async function attempt<V, E>(
	promise: Promise<V>,
	error: (error: unknown) => E,
): Promise<Result<V, E>>;

/**
 * Execute a callback, catching any errors, and return a result
 *
 * _`async`-prefixed callbacks run when awaited, others immediately_
 *
 * @param callback Callback to execute
 * @param error Error handler
 * @returns Callback result
 */
export function attempt<V, E>(callback: () => V, error: (error: unknown) => E): Attempted<V, E>;

/**
 * Wait for a Promise, catching any errors, and return a result
 *
 * _Lazy Promises run when awaited_
 *
 * @param promise Promise to wait for
 * @returns Promised result
 */
export async function attempt<V, E = Error>(promise: Promise<V>): Promise<Result<V, E>>;

/**
 * Execute a callback, catching any errors, and return a result
 *
 * _`async`-prefixed callbacks run when awaited, others immediately_
 *
 * @param callback Callback to execute
 * @returns Callback result
 */
export function attempt<V, E = Error>(callback: () => V): Attempted<V, E>;

export function attempt(input: unknown, second?: unknown): unknown {
	const thenable = isThenable(input);

	if (!thenable && isArrayOrPlainObject(input)) {
		return settlePromises(input, second, ok, error);
	}

	if (!thenable && typeof input !== 'function') {
		throw new TypeError(RESULT_MESSAGE_ATTEMPT);
	}

	try {
		if (isAsyncFunction(input)) {
			return wrapLazy(input, ok, e => error(typeof second === 'function' ? second(e) : e));
		}

		const value = thenable ? input : input();

		if (isLazy(value)) {
			return wrapLazy(
				() => value,
				ok,
				e => error(typeof second === 'function' ? second(e) : e),
			);
		}

		if (isThenable(value)) {
			return Promise.resolve(value).then(ok, e =>
				error(typeof second === 'function' ? second(e) : e),
			);
		}

		return ok(value);
	} catch (e: unknown) {
		return error(typeof second === 'function' ? second(e) : e);
	}
}

// #endregion
