import type {Result} from '../../models/result.model';
import {RESULT_MESSAGE_ATTEMPT} from '../../models/result.model';
import {isThenable} from '../is';
import {error, ok} from './value';

// #region Functions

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

export function attempt(input: unknown): unknown {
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
