import {createAborter} from '../internal/aborter';
import {isArrayOrPlainObject, isThenable} from '../internal/is';
import {swallowThenable} from '../internal/promise';
import {attempt} from '../internal/result/attempt';
import type {ArrayOrPlainObject, GenericCallback, Key} from '../models/misc.model';
import {
	PROMISE_MESSAGE_ATTEMPT,
	PROMISE_MESSAGE_ITEMS_TYPE,
	PROMISE_STRATEGY_DEFAULT,
	PROMISE_TYPE_FULFILLED,
	PROMISE_TYPE_REJECTED,
	type PromiseData,
	type PromiseHandlers,
	type PromiseOptions,
	type PromiseParameters,
	type PromisesBailOptions,
	type PromisesCompleteOptions,
	type PromisesInput,
	type PromisesItems,
	type PromisesResult,
	type PromisesUnwrapped,
	type PromisesValues,
} from '../models/promise.model';
import {createPromiseOptions, createPromisesOptions, getResultsFromPromises} from './helpers';
import {handleResult, settlePromise} from './misc';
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
	const {concurrency, signal, strategy} = createPromisesOptions(options);

	if (signal?.aborted ?? false) {
		throw signal?.reason;
	}

	if (!isArrayOrPlainObject(items)) {
		throw new TypeError(PROMISE_MESSAGE_ITEMS_TYPE);
	}

	const isArray = Array.isArray(items);

	const entries: Array<[Key, unknown]> = isArray
		? items.map((item, index) => [index, item])
		: Object.entries(items);

	const {length} = entries;

	if (length === 0) {
		return isArray ? [] : {};
	}

	const abortController = new AbortController();

	const callbacks: Array<[Key, GenericCallback]> = [];

	const aborter = createAborter(signal, () => {
		abortController.abort(signal?.reason);

		handlers.reject(signal?.reason);
	});

	const complete = strategy === PROMISE_STRATEGY_DEFAULT;

	const data: PromiseData = {
		next: 0,
		result: isArray ? new Array(length) : {},
		running: 0,
		settled: 0,
		total: length,
	};

	let handlers: PromiseHandlers;

	function handle(key: Key, item: unknown): void {
		const isCallback = typeof item === 'function';

		const parameters: PromiseParameters = {
			abortController,
			aborter,
			complete,
			data,
			handlers,
			key,
		};

		function settle(status: string, value: unknown): void {
			parameters.value = value;

			handleResult(status, parameters);

			if (isCallback) {
				data.running -= 1;

				start();
			}
		}

		void new Promise(resolve => resolve(isCallback ? item(abortController.signal) : item)).then(
			value => settle(PROMISE_TYPE_FULFILLED, value),
			reason => settle(PROMISE_TYPE_REJECTED, reason),
		);
	}

	function start(): void {
		while (
			!abortController.signal.aborted &&
			data.running < concurrency &&
			data.next < callbacks.length
		) {
			const [key, callback] = callbacks[data.next];

			data.next += 1;
			data.running += 1;

			handle(key, callback);
		}
	}

	return new Promise((resolve, reject) => {
		handlers = {reject, resolve};

		for (let index = 0; index < length; index += 1) {
			const [key, item] = entries[index];

			if (typeof item === 'function') {
				callbacks.push([key, item as GenericCallback]);

				start();
			} else {
				// Already started, so it can't be limited, and may reject at any time
				handle(key, item);
			}
		}
	});
}

/**
 * Handle a list of Promises or keyed Promises, returning their results in an ordered array or a similarly keyed object of results _({@link Result})_
 *
 * - _Promises are already running when passed in; use callbacks to limit concurrency, or to be able to cancel work using the signal_
 * - _Available as `resultPromises` and `promises.result`_
 *
 * @param items List of Promises or keyed Promises, or callbacks that receive an AbortSignal and return Promises
 * @param options Options or AbortSignal for handling the Promises
 * @returns List or keyed object of results
 */
export async function resultPromises<Items extends PromisesInput>(
	items: Items,
	options?: AbortSignal | PromisesCompleteOptions,
): Promise<PromisesResult<PromisesItems<Items>>>;

export async function resultPromises(
	items: Promise<unknown>[],
	options?: AbortSignal | PromisesCompleteOptions,
): Promise<unknown> {
	return promises(items, options).then(getResultsFromPromises);
}

// #endregion

// #region Namespace

export declare namespace promises {
	export var result: typeof resultPromises;
}

// #endregion

// #region Initialization

promises.result = resultPromises;

// #endregion
