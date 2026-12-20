import {toPojoError} from '../internal/json';
import type {Aborter} from './aborter.model';
import type {ArrayOrPlainObject, ErrorJson, GenericCallback, Key} from './misc.model';

// #region Types

/**
 * A Promise that can be canceled
 */
export class CancelablePromise<Value = void> extends Promise<Value> {
	#rejector: ((reason: unknown) => void) | undefined;

	constructor(
		executor: (resolve: (value: Value) => void, reject: (reason: unknown) => void) => void,
	) {
		let rejector: (reason: unknown) => void;

		super((resolve, reject) => {
			rejector = reject;

			executor(resolve, reject);
		});

		this.#rejector = rejector!;
	}

	/**
	 * Cancel the Promise, rejecting it with an optional reason
	 *
	 * @param reason Optional reason
	 */
	cancel(reason?: unknown): void {
		this.#rejector?.(reason);

		this.#rejector = undefined;
	}
}

/**
 * A Promise that was fulfilled
 */
export type FulfilledPromise<Value> = {
	/**
	 * Status of the Promise
	 */
	status: typeof PROMISE_TYPE_FULFILLED;
	/**
	 * Value of the Promise
	 */
	value: Awaited<Value>;
};

export type PromiseData = {
	next: number;
	result: ArrayOrPlainObject;
	running: number;
	settled: number;
	total: number;
};

export type PromiseHandlers = {
	resolve(value: unknown[]): void;
	reject(reason: unknown): void;
};

/**
 * Options for a Promise-handling function
 */
export type PromiseOptions = {
	/**
	 * AbortSignal for aborting the Promise, rejecting it with the signal's reason
	 */
	signal?: AbortSignal;
	/**
	 * How long to wait for _(in milliseconds; defaults to `0`)_
	 */
	time?: number;
};

export type PromiseParameters = {
	abortController: AbortController;
	aborter?: Aborter;
	complete: boolean;
	data: PromiseData;
	handlers: PromiseHandlers;
	key: Key;
	onFulfilled?: (value: unknown) => unknown;
	onRejected?: (reason: unknown) => unknown;
	value?: unknown;
};

/**
 * A Promise that was rejected
 */
export type RejectedPromise = {
	/**
	 * Status of the Promise
	 */
	status: typeof PROMISE_TYPE_REJECTED;
	/**
	 * Reason for the rejection
	 */
	reason: unknown;
};

/**
 * Options for handling multiple Promises, rejecting on the first rejected Promise
 */
export type SettleBailOptions = {
	/**
	 * Strategy for handling the Promises
	 */
	strategy: 'bail';
} & SettleBaseOptions;

type SettleBaseOptions = {
	/**
	 * How many callbacks to run concurrently _(defaults to no limit; already started Promises are not limited)_
	 */
	concurrency?: number;
	/**
	 * AbortSignal for aborting the Promises, rejecting with the signal's reason
	 */
	signal?: AbortSignal;
};

/**
 * Options for handling multiple Promises, waiting for all of them to settle
 */
export type SettleCompleteOptions = {
	/**
	 * Strategy for handling the Promises; defaults to `complete`
	 */
	strategy?: 'complete';
} & SettleBaseOptions;

export type SettleInput = SettleItem[] | [] | Record<string, SettleItem>;

export type SettleItem = ((signal: AbortSignal) => unknown) | {} | null | undefined;

export type SettleItems<Items extends ArrayOrPlainObject> = {
	[ItemsKey in keyof Items]: Promise<SettleItemValue<Items[ItemsKey]>>;
};

export type SettleItemValue<Item> = Item extends GenericCallback
	? Awaited<ReturnType<Item>>
	: Awaited<Item>;

/**
 * Options for handling multiple Promises
 */
export type SettleOptions = SettleBailOptions | SettleCompleteOptions;

/**
 * Promise handling strategy
 *
 * - `bail`: reject on the first rejected Promise and abort the signal passed to callbacks; otherwise, return the values
 * - `complete`: wait for all Promises to settle, then return the fulfilled and/or rejected results
 */
export type SettleStrategy = 'bail' | 'complete';

export type SettleUnwrapped<Items extends ArrayOrPlainObject> = {
	[ItemsKey in keyof Items]: SettleItemValue<Items[ItemsKey]>;
} extends infer Result
	? Result
	: never;

export type SettleValue<Value> = FulfilledPromise<Value> | RejectedPromise;

export type SettleValues<Items extends ArrayOrPlainObject> = {
	[ItemsKey in keyof Items]: Items[ItemsKey] extends Promise<infer Value>
		? SettleValue<Awaited<Value>>
		: never;
} extends infer Result
	? Result
	: never;

/**
 * An error thrown when a Promise times out
 */
export class TimedError extends Error {
	constructor() {
		super(PROMISE_MESSAGE_TIMEOUT);

		this.name = PROMISE_ERROR_NAME;
	}

	/**
	 * Get the _JSON_ representation of the error
	 *
	 * @returns _JSON_ representation
	 */
	toJSON(): ErrorJson {
		return toPojoError(this);
	}
}

// #endregion

// #region Variables

export const PROMISE_ERROR_NAME = 'TimedError';

export const PROMISE_MESSAGE_ATTEMPT = 'Attempt expected a function or a promise';

export const PROMISE_MESSAGE_ITEMS_TYPE = `'settle' expected an array or object holding promise-functions or promises`;

export const PROMISE_MESSAGE_LAZY = `'lazy' expected an async-prefixed function`;

export const PROMISE_MESSAGE_RESULT = `'toResult' expected a Promise or Promise-like object`;

export const PROMISE_MESSAGE_TIMED = `'timed' expected a Promise`;

export const PROMISE_MESSAGE_TIMEOUT = 'Promise timed out';

export const PROMISE_STRATEGY_ALL: Set<string> = new Set(['bail', 'complete']);

export const PROMISE_STRATEGY_DEFAULT: SettleStrategy = 'complete';

export const PROMISE_SYMBOL_LAZY: unique symbol = Symbol('lazy');

export const PROMISE_TYPE_FULFILLED = 'fulfilled';

export const PROMISE_TYPE_REJECTED = 'rejected';

// #endregion
