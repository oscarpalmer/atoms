import {getIntegerOrDefault, getNumberOrDefault} from '../internal/defaults';
import {isAsyncFunction, isPlainObject, isThenable} from '../internal/is';
import {wrapLazy} from '../internal/promise/lazy';
import {discardThenable} from '../internal/promise/misc';
import {
	RETRY_MESSAGE_CALLBACK,
	RETRY_MESSAGE_FAILED,
	RETRY_MESSAGE_PROMISE,
	RetryError,
	type RetryOptions,
} from '../models/function/retry.model';
import type {GenericAsyncCallback, GenericSyncCallback} from '../models/misc.model';

// #region Functions

/**
 * Retry a callback a specified number of times, with a delay between attempts
 *
 * @param callback Callback to retry
 * @param options Retry options
 * @returns Callback result
 */
async function asyncRetry<Callback extends GenericAsyncCallback>(
	callback: Callback,
	options?: RetryOptions,
): Promise<Awaited<ReturnType<Callback>>>;

/**
 * Retry a callback a specified number of times, with a delay between attempts
 *
 * @param callback Callback to retry
 * @param options Retry options
 * @returns Callback result
 */
async function asyncRetry<Callback extends GenericAsyncCallback>(
	callback: Callback,
	options?: RetryOptions,
): Promise<ReturnType<Callback>>;

/**
 * Retry a callback a specified number of times, with a delay between attempts
 *
 * @param callback Callback to retry
 * @param options Retry options
 * @returns Callback result
 */
async function asyncRetry<Callback extends GenericAsyncCallback>(
	callback: Callback,
	options?: RetryOptions,
): Promise<ReturnType<Callback>> {
	async function handle(): Promise<void> {
		try {
			resolver(await callback());
		} catch (error: unknown) {
			onError(error);
		}
	}

	function onError(error: unknown): void {
		try {
			if (attempts >= times || !when(error)) {
				rejector(new RetryError(RETRY_MESSAGE_FAILED, error));
			} else {
				attempts += 1;

				setTimeout(() => void handle(), delay);
			}
		} catch (err: unknown) {
			rejector(err);
		}
	}

	const {delay, times, when} = createRetryOptions(options);

	let attempts = 0;

	let rejector: (reason?: unknown) => void;
	let resolver: (value: Awaited<ReturnType<Callback>>) => void;

	return new Promise<Awaited<ReturnType<Callback>>>((resolve, reject) => {
		rejector = reject;
		resolver = resolve;

		void handle();
	});
}

function createRetryOptions(input?: RetryOptions): Required<RetryOptions> {
	const options = isPlainObject(input) ? input : {};

	return {
		delay: getNumberOrDefault(options.delay, 0),
		times: getIntegerOrDefault(options.times, 0),
		when: typeof options.when === 'function' ? options.when : shouldRetry,
	};
}

/**
 * Retry a callback a specified number of times, with a delay between attempts
 *
 * _The callback runs when awaited_
 *
 * @param callback Callback to retry
 * @param options Retry options
 * @returns Callback result
 */
export function retry<Callback extends GenericAsyncCallback>(
	callback: Callback,
	options?: RetryOptions,
): [ReturnType<Callback>] extends [never] ? never : Promise<Awaited<ReturnType<Callback>>>;

/**
 * Retry a callback a specified number of times
 *
 * @param callback Callback to retry
 * @param options Retry options
 * @returns Callback result
 */
export function retry<Callback extends GenericSyncCallback>(
	callback: Callback,
	options?: Omit<RetryOptions, 'delay'>,
): ReturnType<Callback>;

export function retry<Callback extends GenericSyncCallback>(
	callback: Callback,
	options?: RetryOptions,
): unknown {
	if (typeof callback !== 'function') {
		throw new TypeError(RETRY_MESSAGE_CALLBACK);
	}

	return isAsyncFunction(callback)
		? wrapLazy(() => asyncRetry(callback, options))
		: syncRetry(callback, options);
}

function shouldRetry(): boolean {
	return true;
}

function syncRetry<Callback extends GenericSyncCallback>(
	callback: Callback,
	options?: RetryOptions,
): ReturnType<Callback> {
	const {times, when} = createRetryOptions(options);

	let promised = false;
	let last: unknown;

	for (let index = 0; index <= times; index += 1) {
		try {
			const value = callback();

			if (isThenable(value)) {
				discardThenable(value);

				promised = true;

				throw new TypeError(RETRY_MESSAGE_PROMISE);
			}

			return value as ReturnType<Callback>;
		} catch (error) {
			if (promised) {
				throw error;
			}

			if (index >= times || !when(error)) {
				last = error;

				break;
			}
		}
	}

	throw new RetryError(RETRY_MESSAGE_FAILED, last);
}

// #endregion

// #region Exports

export {RetryError};

// #endregion
