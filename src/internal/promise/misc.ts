import type {GenericCallback, RequiredKeys, Thenable} from '../../models/misc.model';
import {
	CancelablePromise,
	PROMISE_MESSAGE_RESULT,
	PROMISE_STRATEGY_ALL,
	PROMISE_STRATEGY_DEFAULT,
	PROMISE_TYPE_FULFILLED,
	PROMISE_TYPE_REJECTED,
	type FulfilledPromise,
	type PromiseOptions,
	type PromiseParameters,
	type RejectedPromise,
	type SettleOptions,
	type SettleStrategy,
} from '../../models/promise.model';
import type {Result} from '../../models/result.model';
import {getIntegerOrDefault, getNumberOrDefault} from '../defaults';
import {noop} from '../function/misc';
import {isAsyncFunction, isPlainObject, isThenable} from '../is';
import {error, ok} from '../result/value';
import {isLazy, wrapLazy} from './lazy';

// #region Functions

export function callAndSwallowThenable(callback: GenericCallback): void {
	try {
		const value = callback();

		if (isThenable(value)) {
			swallowThenable(value);
		}
	} catch {
		// Swallow the error silently
	}
}

/**
 * Create a cancelable Promise
 *
 * @param executor Executor function for the Promise
 * @returns Cancelable Promise
 */
export function cancelable<Value>(
	executor: (resolve: (value: Value) => void, reject: (reason: unknown) => void) => void,
): CancelablePromise<Value> {
	return new CancelablePromise(executor);
}

export function createPromiseOptions(input: unknown): RequiredKeys<PromiseOptions, 'time'> {
	if (typeof input === 'number') {
		return {
			time: getNumberOrDefault(input, 0),
		};
	}

	if (input instanceof AbortSignal) {
		return {signal: input, time: 0};
	}

	const options = isPlainObject(input) ? input : {};

	return {
		signal: options.signal instanceof AbortSignal ? options.signal : undefined,
		time: getNumberOrDefault(options.time, 0),
	};
}

export function createPromisesOptions(
	input: unknown,
): RequiredKeys<SettleOptions, 'concurrency' | 'strategy'> {
	if (typeof input === 'string') {
		return {
			concurrency: Number.POSITIVE_INFINITY,
			strategy: getStrategyOrDefault(input),
		};
	}

	if (input instanceof AbortSignal) {
		return {
			concurrency: Number.POSITIVE_INFINITY,
			signal: input,
			strategy: PROMISE_STRATEGY_DEFAULT,
		};
	}

	const options = isPlainObject(input) ? input : {};

	return {
		concurrency: getIntegerOrDefault(options.concurrency, Number.POSITIVE_INFINITY, 1),
		signal: options.signal instanceof AbortSignal ? options.signal : undefined,
		strategy: getStrategyOrDefault(options.strategy),
	};
}

export function discardThenable(thenable: Thenable<unknown>): void {
	// Lazy promises have not started, so there is nothing to discard
	if (!isLazy(thenable)) {
		swallowThenable(thenable);
	}
}

export function getStrategyOrDefault(value: unknown): SettleStrategy {
	return typeof value === 'string' && PROMISE_STRATEGY_ALL.has(value)
		? (value as SettleStrategy)
		: PROMISE_STRATEGY_DEFAULT;
}

/**
 * @internal
 */
export function handleResult(status: string, parameters: PromiseParameters): void {
	const {aborter, complete, data, handlers, value} = parameters;

	if (aborter?.signal.aborted ?? false) {
		return;
	}

	if (!complete && status === PROMISE_TYPE_REJECTED) {
		aborter?.cancel();

		handlers.reject(value);

		parameters.abortController.abort(value);

		return;
	}

	let resultValue: unknown;

	if (complete) {
		resultValue =
			status === PROMISE_TYPE_FULFILLED
				? (parameters.onFulfilled?.(value) ?? {status, value})
				: (parameters.onRejected?.(value) ?? {status, reason: value});
	} else {
		resultValue = value;
	}

	data.result[parameters.key as never] = resultValue;

	data.settled += 1;

	if (data.settled === data.total) {
		aborter?.cancel();

		handlers.resolve(data.result as unknown[]);
	}
}

/**
 * Is the value a fulfilled Promise result?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isFulfilled<Value>(value: unknown): value is FulfilledPromise<Value> {
	return isPromiseResult(value, PROMISE_TYPE_FULFILLED);
}

function isPromiseResult(value: unknown, type: string): boolean {
	return isPlainObject(value) && 'status' in value && value.status === type;
}

/**
 * Is the value a rejected Promise result?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isRejected(value: unknown): value is RejectedPromise {
	return isPromiseResult(value, PROMISE_TYPE_REJECTED);
}

export function swallowThenable(thenable: Thenable<unknown>): void {
	// Lazy promises are started as well, as the work is wanted, just not its outcome
	void Promise.resolve(thenable).then(noop, noop);
}

/**
 * Convert a Promise to a promised result
 *
 * _`async`-prefixed callbacks run when awaited, others immediately_
 *
 * @param callback Promise callback
 * @returns Promised result
 */
export async function toResult<Value>(callback: () => Promise<Value>): Promise<Result<Value>>;

/**
 * Convert a Promise to a promised result
 *
 * _Lazy Promises run when awaited_
 *
 * @param promise Promise to convert
 * @returns Promised result
 */
export async function toResult<Value>(promise: Promise<Value>): Promise<Result<Value>>;

export function toResult(value: unknown): Promise<unknown> {
	if (isAsyncFunction(value)) {
		return wrapLazy(value, ok, error);
	}

	let actual: unknown;

	try {
		actual = typeof value === 'function' ? value() : value;
	} catch (reason) {
		return Promise.resolve(error(reason));
	}

	if (!isThenable(actual)) {
		return Promise.reject(new TypeError(PROMISE_MESSAGE_RESULT));
	}

	if (isLazy(actual)) {
		return wrapLazy(() => actual, ok, error);
	}

	return Promise.resolve(actual).then(ok, error);
}

// #endregion
