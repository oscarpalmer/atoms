import {createAborter} from '../internal/aborter';
import {isPromise} from '../internal/is';
import {isLazy, wrapLazy} from '../internal/promise/lazy';
import {createPromiseOptions, discardThenable} from '../internal/promise/misc';
import {isAsyncResult} from '../internal/result/is';
import type {Aborter} from '../models/aborter.model';
import type {RequiredKeys} from '../models/misc.model';
import {PROMISE_MESSAGE_TIMED, TimedError, type PromiseOptions} from '../models/promise.model';

// #region Functions

/**
 * @internal
 */
export async function getTimedPromise<Value>(
	promise: Promise<Value>,
	time: number,
	signal?: AbortSignal,
	abortController?: AbortController,
): Promise<Value> {
	let aborter: Aborter | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;

	return Promise.race<Value>([
		promise,
		new Promise<never>((_, reject) => {
			aborter = createAborter(signal, () => reject(signal?.reason));

			timer = setTimeout(() => {
				const error = new TimedError();

				reject(error);

				abortController?.abort(error);
			}, time);
		}),
	]).finally(() => {
		aborter?.cancel();

		clearTimeout(timer);
	});
}

/**
 * Create a Promise that should be settled within a certain amount of time
 *
 * - _The time limit starts immediately, or when awaited if the Promise is lazy_
 * - _Work continues after a timeout; use `attemptPromise` with a callback to cancel it_
 *
 * @param promise Promise to settle
 * @param options Timed options
 * @returns Timed Promise
 */
export async function timed<Value>(
	promise: Promise<Value>,
	options: RequiredKeys<PromiseOptions, 'time'>,
): Promise<Value>;

/**
 * Create a Promise that should be settled within a certain amount of time
 *
 * - _The time limit starts immediately, or when awaited if the Promise is lazy_
 * - _Work continues after a timeout; use `attemptPromise` with a callback to cancel it_
 *
 * @param promise Promise to settle
 * @param time How long to wait for _(in milliseconds; defaults to `0`)_
 * @returns Timed Promise
 */
export async function timed<Value>(promise: Promise<Value>, time: number): Promise<Value>;

export function timed<Value>(promise: Promise<Value>, options: unknown): Promise<Value> {
	return isLazy(promise)
		? wrapLazy(() => timedPromise(promise, options))
		: timedPromise(promise, options);
}

async function timedPromise<Value>(promise: Promise<Value>, options: unknown): Promise<Value> {
	if (!isPromise(promise) && !isLazy(promise) && !isAsyncResult(promise)) {
		throw new TypeError(PROMISE_MESSAGE_TIMED);
	}

	const {signal, time} = createPromiseOptions(options);

	if (signal?.aborted ?? false) {
		discardThenable(promise);

		throw signal?.reason;
	}

	return time > 0 ? getTimedPromise(promise, time, signal) : promise;
}

// #endregion
