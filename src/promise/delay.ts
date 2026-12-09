import {createAborter} from '../internal/aborter';
import {type PromiseOptions} from '../models/promise.model';
import {createPromiseOptions} from './helpers';
import {settlePromise} from './misc';

// #region Functions

/**
 * Create a delayed promise that resolves after a certain amount of time, or rejects if aborted
 *
 * @param options Options for the delay
 * @returns Delayed promise
 */
export async function delay(options?: PromiseOptions): Promise<void>;

/**
 * Create a delayed promise that resolves after a certain amount of time
 *
 * @param time How long to wait for _(in milliseconds; defaults to `0`)_
 * @returns Delayed promise
 */
export async function delay(time?: number): Promise<void>;

export function delay(options?: unknown): Promise<void> {
	const {signal, time} = createPromiseOptions(options);

	if (signal?.aborted ?? false) {
		return Promise.reject(signal?.reason);
	}

	return new Promise((resolve, reject) => {
		let timer: ReturnType<typeof setTimeout> | undefined;

		const aborter = createAborter(signal, () => {
			clearTimeout(timer);

			reject(signal?.reason);
		});

		if (time === 0) {
			settlePromise(resolve, undefined, aborter);
		} else {
			timer = setTimeout(() => settlePromise(resolve, undefined, aborter), time);
		}
	});
}

// #endregion
