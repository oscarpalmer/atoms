import {createAborter} from '../internal/aborter';
import {isThenable} from '../internal/is';
import {handlePromises} from '../internal/promise/handle';
import {createPromiseOptions, settlePromise, swallowThenable} from '../internal/promise/misc';
import {attempt} from '../internal/result/attempt';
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
 * _The Promise is already running, so any time limit starts when calling this function, and its work will continue if it times out or is aborted; use a callback to be able to cancel the work_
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
 * _The callback receives an AbortSignal that is aborted when the Promise times out, or when the provided signal is aborted_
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
 * _The callback receives an AbortSignal that is aborted when the Promise times out, or when the provided signal is aborted_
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

		void attempt(async () => (isFunction ? value(abortController.signal) : value)).then(attempted =>
			attempted.match({
				error: error => settlePromise(reject, error, aborter),
				ok: value => settlePromise(resolve, value, aborter),
			}),
		);
	});

	return time > 0 ? getTimedPromise(promise, time, signal, abortController) : promise;
}

/**
 * Handle a list of Promises or keyed Promises, returning their values in an ordered array or a similarly keyed object
 *
 * - _Rejects on the first error encountered, and aborts the signal passed to callbacks_
 * - _Promises are already running when passed in; use callbacks to limit concurrency, or to be able to cancel work using the signal_
 *
 * @param items List of Promises or keyed Promises, or callbacks that receive an AbortSignal and return Promises
 * @param options Strategy or options for handling the Promises
 * @returns List or keyed object of values
 */
export async function promises<Items extends PromisesInput>(
	items: Items,
	options: 'bail' | PromisesBailOptions,
): Promise<PromisesUnwrapped<Items>>;

/**
 * Handle a list of Promises or keyed Promises, returning their results in an ordered array or a similarly keyed object
 *
 * - _Waits for everything to settle, and returns both fulfilled and rejected results_
 * - _Promises are already running when passed in; use callbacks to limit concurrency, or to be able to cancel work using the signal_
 *
 * @param items List of Promises or keyed Promises, or callbacks that receive an AbortSignal and return Promises
 * @param options Strategy, options, or AbortSignal for handling the Promises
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
