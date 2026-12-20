import type {Aborter} from '../../models/aborter.model';
import type {ArrayOrPlainObject, GenericCallback, Key} from '../../models/misc.model';
import {
	PROMISE_MESSAGE_ITEMS_TYPE,
	PROMISE_STRATEGY_DEFAULT,
	PROMISE_TYPE_FULFILLED,
	PROMISE_TYPE_REJECTED,
	type PromiseData,
	type PromiseHandlers,
	type PromiseParameters,
} from '../../models/promise.model';
import {createAborter} from '../aborter';
import {isArrayOrPlainObject} from '../is';
import {isLazy} from './lazy';
import {createPromisesOptions, handleResult} from './misc';

// #region Functions

export function settlePromise(
	settler: (value: any) => void,
	value: unknown,
	aborter?: Aborter,
): void {
	aborter?.cancel();

	settler(value);
}

export async function settlePromises(
	items: ArrayOrPlainObject,
	options: unknown,
	onFulfilled?: (value: unknown) => unknown,
	onRejected?: (reason: unknown) => unknown,
): Promise<unknown> {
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
			onFulfilled,
			onRejected,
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
			} else if (isLazy(item)) {
				// Not started yet, so it can be limited like a callback
				callbacks.push([key, () => item]);

				start();
			} else {
				// Already started, so it can't be limited, and may reject at any time
				handle(key, item);
			}
		}
	});
}

// #endregion
