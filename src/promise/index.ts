import {createAborter} from '../internal/aborter';
import {isAsyncFunction, isThenable} from '../internal/is';
import {isLazy, wrapLazy} from '../internal/promise/lazy';
import {settlePromise, settlePromises} from '../internal/promise/settle';
import {createPromiseOptions, discardThenable} from '../internal/promise/misc';
import type {ArrayOrPlainObject} from '../models/misc.model';
import {
	PROMISE_MESSAGE_ATTEMPT,
	type PromiseOptions,
	type SettleBailOptions,
	type SettleCompleteOptions,
	type SettleInput,
	type SettleItems,
	type SettleUnwrapped,
	type SettleValues,
} from '../models/promise.model';
import {getTimedPromise} from './timed';

// #region Types

type AttemptPromiseOptions = PromiseOptions | AbortSignal | number;

// #endregion

// #region Functions

/**
 * Wrap a Promise with safety handlers
 *
 * - _Any time limit starts immediately, or when awaited if the Promise is lazy_
 * - _Work continues after a timeout or abort; use a callback to cancel it_
 *
 * @param promise Promise to wrap
 * @param options Options for the Promise
 * @returns Wrapped Promise
 */
export async function attemptPromise<Value>(
	promise: Promise<Value>,
	options?: AttemptPromiseOptions,
): Promise<Value>;

/**
 * Wrap a Promise-returning callback with safety handlers
 *
 * - _The callback receives an AbortSignal that is aborted on timeout, or by the provided signal_
 * - _`async`-prefixed callbacks run when awaited, others immediately_
 *
 * @param callback Callback to wrap
 * @param options Options for the Promise
 * @returns Promise-wrapped callback
 */
export async function attemptPromise<Value>(
	callback: (signal: AbortSignal) => Promise<Value>,
	options?: AttemptPromiseOptions,
): Promise<Value>;

/**
 * Wrap a callback with a Promise and safety handlers
 *
 * _The callback receives an AbortSignal that is aborted on timeout, or by the provided signal_
 *
 * @param callback Callback to wrap
 * @param options Options for the Promise
 * @returns Promise-wrapped callback
 */
export async function attemptPromise<Value>(
	callback: (signal: AbortSignal) => Value,
	options?: AttemptPromiseOptions,
): Promise<Value>;

export function attemptPromise<Value>(
	value: ((signal: AbortSignal) => Value) | Promise<Value>,
	options?: AttemptPromiseOptions,
): Promise<Value> {
	return isAsyncFunction(value) || isLazy(value)
		? wrapLazy(() => runAttemptPromise(value, options))
		: runAttemptPromise(value, options);
}

async function runAttemptPromise<Value>(
	value: ((signal: AbortSignal) => Value) | Promise<Value>,
	options?: AttemptPromiseOptions,
): Promise<Value> {
	const isFunction = typeof value === 'function';

	if (!isFunction && !isThenable(value)) {
		throw new TypeError(PROMISE_MESSAGE_ATTEMPT);
	}

	const {signal, time} = createPromiseOptions(options);

	if (signal?.aborted ?? false) {
		if (!isFunction) {
			discardThenable(value);
		}

		throw signal?.reason;
	}

	const abortController = new AbortController();

	const aborter = createAborter(signal, () => {
		abortController.abort(signal?.reason);

		rejector(signal?.reason);
	});

	let rejector: (reason: unknown) => void;

	const promise = new Promise<Value>((resolve, reject) => {
		rejector = reject;

		async function handle(): Promise<void> {
			try {
				const result = await (isFunction ? value(abortController.signal) : value);

				settlePromise(resolve, result, aborter);
			} catch (error: unknown) {
				settlePromise(reject, error, aborter);
			}
		}

		void handle();
	});

	return time > 0 ? getTimedPromise(promise, time, signal, abortController) : promise;
}

/**
 * Handle a list or keyed object of Promises, returning their values in the same shape
 *
 * - _Rejects on the first error encountered, and aborts the signal passed to callbacks_
 * - _Lazy Promises and callbacks respect the concurrency limit; only callbacks can be cancelled_
 *
 * @param items Promises, or callbacks that receive an AbortSignal and return Promises
 * @param options Strategy or options
 * @returns List or keyed object of values
 */
export async function settle<Items extends SettleInput>(
	items: Items,
	options: 'bail' | SettleBailOptions,
): Promise<SettleUnwrapped<Items>>;

/**
 * Handle a list or keyed object of Promises, returning their results in the same shape
 *
 * - _Waits for everything to settle, and returns both fulfilled and rejected results_
 * - _Lazy Promises and callbacks respect the concurrency limit; only callbacks can be cancelled_
 *
 * @param items Promises, or callbacks that receive an AbortSignal and return Promises
 * @param options Strategy, options, or AbortSignal
 * @returns List or keyed object of results
 */
export async function settle<Items extends SettleInput>(
	items: Items,
	options?: 'complete' | AbortSignal | SettleCompleteOptions,
): Promise<SettleValues<SettleItems<Items>>>;

export async function settle(items: ArrayOrPlainObject, options?: unknown): Promise<unknown> {
	return settlePromises(items, options);
}

// #endregion
