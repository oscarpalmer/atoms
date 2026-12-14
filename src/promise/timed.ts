import {createAborter} from '../internal/aborter';
import {isPromise} from '../internal/is';
import {swallowThenable} from '../internal/promise';
import type {Aborter} from '../models/aborter.model';
import type {RequiredKeys} from '../models/misc.model';
import {PROMISE_MESSAGE_TIMED, TimedError, type PromiseOptions} from '../models/promise.model';
import {createPromiseOptions} from './helpers';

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
 * _The Promise is already running, so the time limit starts when calling this function, and its work will continue if it times out; use `attemptPromise` with a callback to be able to cancel the work_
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
 * _The Promise is already running, so the time limit starts when calling this function, and its work will continue if it times out; use `attemptPromise` with a callback to be able to cancel the work_
 *
 * @param promise Promise to settle
 * @param time How long to wait for _(in milliseconds; defaults to `0`)_
 * @returns Timed Promise
 */
export async function timed<Value>(promise: Promise<Value>, time: number): Promise<Value>;

export async function timed<Value>(promise: Promise<Value>, options: unknown): Promise<Value> {
	if (!isPromise(promise)) {
		throw new TypeError(PROMISE_MESSAGE_TIMED);
	}

	const {signal, time} = createPromiseOptions(options);

	if (signal?.aborted ?? false) {
		swallowThenable(promise);

		throw signal?.reason;
	}

	return time > 0 ? getTimedPromise(promise, time, signal) : promise;
}

// #endregion
