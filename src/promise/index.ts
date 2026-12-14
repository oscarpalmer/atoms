import {createAborter} from '../internal/aborter';
import {isThenable} from '../internal/is';
import {swallowThenable} from '../internal/promise';
import {handlePromises} from '../internal/promise/handle';
import {createPromiseOptions, settlePromise} from '../internal/promise/misc';
import type {ArrayOrPlainObject} from '../models/misc.model';
import {
	PROMISE_MESSAGE_ATTEMPT,
	type PromiseOptions,
	type PromisesBailOptions,
	type PromisesCompleteOptions,
	type PromisesInput,
	type PromisesItems,
	type PromisesUnwrapped,
	type PromisesValues,
} from '../models/promise.model';
import {getTimedPromise} from './timed';

// #region Types

type AttemptPromiseOptions = PromiseOptions | AbortSignal | number;

// #endregion

// #region Functions

/**
 * Wrap a Promise with safety handlers
 *
 * _The Promise is already running, so any time limit starts immediately, and its work continues even if it times out or is aborted; use a callback to be able to cancel it_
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
 * _The callback receives an AbortSignal that is aborted on timeout, or by the provided signal_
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

export async function attemptPromise<Value>(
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
			swallowThenable(value);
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
 * - _Promises are already running; use callbacks to limit concurrency or cancel work_
 *
 * @param items Promises, or callbacks that receive an AbortSignal and return Promises
 * @param options Strategy or options
 * @returns List or keyed object of values
 */
export async function promises<Items extends PromisesInput>(
	items: Items,
	options: 'bail' | PromisesBailOptions,
): Promise<PromisesUnwrapped<Items>>;

/**
 * Handle a list or keyed object of Promises, returning their results in the same shape
 *
 * - _Waits for everything to settle, and returns both fulfilled and rejected results_
 * - _Promises are already running; use callbacks to limit concurrency or cancel work_
 *
 * @param items Promises, or callbacks that receive an AbortSignal and return Promises
 * @param options Strategy, options, or AbortSignal
 * @returns List or keyed object of results
 */
export async function promises<Items extends PromisesInput>(
	items: Items,
	options?: 'complete' | AbortSignal | PromisesCompleteOptions,
): Promise<PromisesValues<PromisesItems<Items>>>;

export async function promises(items: ArrayOrPlainObject, options?: unknown): Promise<unknown> {
	return handlePromises(items, options);
}

// #endregion
