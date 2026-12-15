import type {AttemptInput, AttemptOptions, AttemptResults, Result} from '../../models/result.model';
import {RESULT_MESSAGE_ATTEMPT} from '../../models/result.model';
import {isArrayOrPlainObject, isThenable} from '../is';
import {handlePromises} from '../promise/handle';
import {error, ok} from './value';

// #region Functions

/**
 * Wait for a list or keyed object of Promises and callbacks, catching any errors, and return their results
 *
 * - _Always returns a Promise, even if all callbacks are synchronous_
 * - _Only rejects if the signal is aborted_
 * - _Promises are already running; use callbacks to limit concurrency or cancel work_
 *
 * @param items Promises, or callbacks that receive an AbortSignal
 * @param options Options or AbortSignal
 * @returns Promised results, in the same shape as the items
 */
export async function attempt<Items extends AttemptInput>(
	items: Items,
	options?: AbortSignal | AttemptOptions,
): Promise<AttemptResults<Items>>;

/**
 * Wait for a Promise, catching any errors, and return a result
 *
 * @param promise Promise to wait for
 * @returns Promised result
 */
export async function attempt<V, E = Error>(promise: Promise<V>): Promise<Result<V, E>>;

/**
 * Execute a callback, catching any errors, and return a result
 *
 * @param callback Callback to execute
 * @returns Callback result
 */
export function attempt<V, E = Error>(
	callback: () => V,
): V extends Promise<infer U> ? Promise<Result<U, E>> : Result<V, E>;

export function attempt(input: unknown, options?: unknown): unknown {
	if (isArrayOrPlainObject(input)) {
		return handlePromises(input, options, ok, error);
	}

	const thenable = isThenable(input);

	if (!thenable && typeof input !== 'function') {
		throw new TypeError(RESULT_MESSAGE_ATTEMPT);
	}

	try {
		const value = thenable ? input : input();

		if (isThenable(value)) {
			return new Promise(resolve => {
				void value.then(
					v => resolve(ok(v)),
					e => resolve(error(e)),
				);
			});
		}

		return ok(value);
	} catch (error_: unknown) {
		return error(error_);
	}
}

// #endregion
