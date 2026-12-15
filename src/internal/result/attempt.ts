import type {AttemptInput, AttemptOptions, AttemptResults, Result} from '../../models/result.model';
import {RESULT_MESSAGE_ATTEMPT} from '../../models/result.model';
import {isArrayOrPlainObject, isThenable} from '../is';
import {handlePromises} from '../promise/handle';
import {error, ok} from './value';

// #region Functions

/**
 * Handles a list of Promises and callbacks, or a keyed object of them, catching any errors, and returns their results in an ordered array or a similarly keyed object
 *
 * - _Waits for everything to settle, and always returns a Promise, even when all callbacks are synchronous_
 * - _Only rejects when the provided signal is aborted; any other errors are returned as error results_
 * - _Promises are already running when passed in; use callbacks to limit concurrency, or to be able to cancel work using the signal_
 *
 * @param items List or keyed object of Promises, or callbacks that receive an AbortSignal
 * @param options Options or AbortSignal for handling the items
 * @returns Promised list or keyed object of results
 */
export async function attempt<Items extends AttemptInput>(
	items: Items,
	options?: AbortSignal | AttemptOptions,
): Promise<AttemptResults<Items>>;

/**
 * Waits for a Promise, catching any errors, and returns a result
 *
 * @param promise Promise to wait for
 * @returns Promised result
 */
export async function attempt<V, E = Error>(promise: Promise<V>): Promise<Result<V, E>>;

/**
 * Executes a callback, catching any errors, and returns a result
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
