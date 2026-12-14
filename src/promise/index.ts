import {createAborter} from '../internal/aborter';
import {isArrayOrPlainObject, isThenable} from '../internal/is';
import {swallowThenable} from '../internal/promise';
import {attempt} from '../internal/result/attempt';
import type {ArrayOrPlainObject, Key} from '../models/misc.model';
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
 * Wrap a _Promise_ with safety handlers
 *
 * @param promise _Promise_ to wrap
 * @param options Options for the _Promise_
 * @returns Wrapped _Promise_
 */
export async function attemptPromise<Value>(
	promise: Promise<Value>,
	options?: AttemptPromiseOptions,
): Promise<Value>;

/**
 * Wrap a _Promise_-returning callback with safety handlers
 *
 * @param callback Callback to wrap
 * @param options Options for the _Promise_
 * @returns _Promise_-wrapped callback
 */
export async function attemptPromise<Value>(
	callback: () => Promise<Value>,
	options?: AttemptPromiseOptions,
): Promise<Value>;

/**
 * Wrap a callback with a _Promise_ and safety handlers
 *
 * @param callback Callback to wrap
 * @param options Options for the _Promise_
 * @returns _Promise_-wrapped callback
 */
export async function attemptPromise<Value>(
	callback: () => Value,
	options?: AttemptPromiseOptions,
): Promise<Value>;

export async function attemptPromise<Value>(
	value: (() => Value) | Promise<Value>,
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

	const aborter = createAborter(signal, () => {
		rejector(signal?.reason);
	});

	let rejector: (reason: unknown) => void;

	const promise = new Promise<Value>((resolve, reject) => {
		rejector = reject;

		void attempt(async () => (isFunction ? value() : value)).then(attempted =>
			attempted.match({
				error: error => settlePromise(reject, error, aborter),
				ok: value => settlePromise(resolve, value, aborter),
			}),
		);
	});

	return time > 0 ? getTimedPromise(promise, time, signal) : promise;
}

/**
 * Handle a list of _Promises_ or keyed _Promises_, returning their values in an ordered array or a similarly keyed object
 *
 * _Rejects on the first error encountered, and aborts the signal passed to callbacks_
 *
 * @param items List of _Promises_ or keyed _Promises_, or callbacks that receive an _AbortSignal_ and return _Promises_
 * @param options Strategy or options for handling the _Promises_
 * @returns List or keyed object of values
 */
export async function promises<Items extends PromisesInput>(
	items: Items,
	options: 'bail' | PromisesBailOptions,
): Promise<PromisesUnwrapped<Items>>;

/**
 * Handle a list of _Promises_ or keyed _Promises_, returning their results in an ordered array or a similarly keyed object
 *
 * _Waits for everything to settle, and returns both fulfilled and rejected results_
 *
 * @param items List of _Promises_ or keyed _Promises_, or callbacks that receive an _AbortSignal_ and return _Promises_
 * @param options Strategy, options, or _AbortSignal_ for handling the _Promises_
 * @returns List or keyed object of results
 */
export async function promises<Items extends PromisesInput>(
	items: Items,
	options?: 'complete' | AbortSignal | PromisesCompleteOptions,
): Promise<PromisesValues<PromisesItems<Items>>>;

export async function promises(items: ArrayOrPlainObject, options?: unknown): Promise<unknown> {
	const {signal, strategy} = createPromisesOptions(options);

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

	let {length} = entries;

	if (length === 0) {
		return isArray ? [] : {};
	}

	const abortController = new AbortController();

	const actual: Array<[Key, Promise<unknown>]> = entries.map(([key, value]) => [
		key,
		new Promise(resolve =>
			resolve(typeof value === 'function' ? value(abortController.signal) : value),
		),
	]);

	const aborter = createAborter(signal, () => {
		abortController.abort(signal?.reason);

		handlers.reject(signal?.reason);
	});

	const complete = strategy === PROMISE_STRATEGY_DEFAULT;

	length = actual.length;

	const data: PromiseData = {
		result: isArray ? [] : {},
		settled: 0,
		total: length,
	};

	let handlers: PromiseHandlers;

	return new Promise((resolve, reject) => {
		handlers = {reject, resolve};

		for (let index = 0; index < length; index += 1) {
			const [key, promise] = actual[index];

			const parameters: PromiseParameters = {
				abortController,
				aborter,
				complete,
				data,
				handlers,
				key,
			};

			void promise.then(
				value => {
					parameters.value = value;

					handleResult(PROMISE_TYPE_FULFILLED, parameters);
				},
				reason => {
					parameters.value = reason;

					handleResult(PROMISE_TYPE_REJECTED, parameters);
				},
			);
		}

		// A callback may have aborted the signal before the aborter started listening
		if (signal?.aborted ?? false) {
			aborter?.callback();
		}
	});
}

/**
 * Handle a list of _Promises_ or keyed _Promises_, returning their results in an ordered array or a similarly keyed object of results _({@link Result})_
 *
 * _Available as `resultPromises` and `promises.result`_
 *
 * @param items List of _Promises_ or keyed _Promises_, or callbacks that receive an _AbortSignal_ and return _Promises_
 * @param signal _AbortSignal_ for aborting all _Promises_
 * @returns List or keyed object of results
 */
export async function resultPromises<Items extends PromisesInput>(
	items: Items,
	signal?: AbortSignal,
): Promise<PromisesResult<PromisesItems<Items>>>;

export async function resultPromises(
	items: Promise<unknown>[],
	signal?: AbortSignal,
): Promise<unknown> {
	return promises(items, signal).then(getResultsFromPromises);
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
