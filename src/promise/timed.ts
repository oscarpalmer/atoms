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
): Promise<Value> {
	let aborter: Aborter | undefined;
	let timer: ReturnType<typeof setTimeout> | undefined;

	return Promise.race<Value>([
		promise,
		new Promise<never>((_, reject) => {
			aborter = createAborter(signal, () => reject(signal?.reason));
			timer = setTimeout(() => reject(new TimedError()), time);
		}),
	]).finally(() => {
		aborter?.cancel();

		clearTimeout(timer);
	});
}

/**
 * Create a _Promise_ that should be settled within a certain amount of time
 *
 * @param promise _Promise_ to settle
 * @param options Timed options
 * @returns Timed _Promise_
 */
export async function timed<Value>(
	promise: Promise<Value>,
	options: RequiredKeys<PromiseOptions, 'time'>,
): Promise<Value>;

/**
 * Create a _Promise_ that should be settled within a certain amount of time
 *
 * @param promise _Promise_ to settle
 * @param time How long to wait for _(in milliseconds; defaults to `0`)_
 * @returns Timed _Promise_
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
