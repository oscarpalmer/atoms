import {toPojoError} from '../internal/json';
import type {Aborter} from './aborter.model';
import type {ArrayOrPlainObject, ErrorJson, GenericCallback, Key} from './misc.model';
import type {Result} from './result.model';

// #region Types

/**
 * A _Promise_ that can be canceled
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
	 * Cancel the _Promise_, rejecting it with an optional reason
	 *
	 * @param reason Optional reason for canceling the _Promise_
	 */
	cancel(reason?: unknown): void {
		this.#rejector?.(reason);

		this.#rejector = undefined;
	}
}

/**
 * A _Promise_ that was fulfilled
 */
export type FulfilledPromise<Value> = {
	/**
	 * Status of the _Promise_
	 */
	status: typeof PROMISE_TYPE_FULFILLED;
	/**
	 * Value of the _Promise_
	 */
	value: Awaited<Value>;
};

export type PromiseData = {
	result: ArrayOrPlainObject;
	settled: number;
	total: number;
};

export type PromiseHandlers = {
	resolve(value: unknown[]): void;
	reject(reason: unknown): void;
};

/**
 * Options for a _Promise_-handling function
 */
export type PromiseOptions = {
	/**
	 * _AbortSignal_ for aborting the _Promise_; when aborted, the _Promise_ will reject with the reason of the signal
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
	value?: unknown;
};

/**
 * _Promise_ handling strategy
 *
 * - `bail`: reject on the first rejected _Promise_ and abort the signal passed to callbacks; otherwise, return the values
 * - `complete`: wait for all _Promises_ to settle, then return the fulfilled and/or rejected results
 */
export type PromiseStrategy = 'bail' | 'complete';

/**
 * Options for handling multiple _Promises_, rejecting on the first rejected _Promise_
 */
export type PromisesBailOptions = {
	/**
	 * _AbortSignal_ for aborting the _Promises_; when aborted, the _Promises_ will reject with the reason of the signal
	 */
	signal?: AbortSignal;
	/**
	 * Strategy for handling the _Promises_
	 */
	strategy: 'bail';
};

/**
 * Options for handling multiple _Promises_, waiting for all of them to settle
 */
export type PromisesCompleteOptions = {
	/**
	 * _AbortSignal_ for aborting the _Promises_; when aborted, the _Promises_ will reject with the reason of the signal
	 */
	signal?: AbortSignal;
	/**
	 * Strategy for handling the _Promises_; defaults to `complete`
	 */
	strategy?: 'complete';
};

export type PromisesInput = PromisesItem[] | [] | Record<string, PromisesItem>;

export type PromisesItem = ((signal: AbortSignal) => unknown) | {} | null | undefined;

export type PromisesItems<Items extends ArrayOrPlainObject> = {
	[ItemsKey in keyof Items]: Promise<PromisesItemValue<Items[ItemsKey]>>;
};

export type PromisesItemValue<Item> = Item extends GenericCallback
	? Awaited<ReturnType<Item>>
	: Awaited<Item>;

/**
 * Options for handling multiple _Promises_
 */
export type PromisesOptions = PromisesBailOptions | PromisesCompleteOptions;

export type PromisesResult<Items extends ArrayOrPlainObject> = {
	[ItemsKey in keyof Items]: Items[ItemsKey] extends Promise<infer Value>
		? Result<Awaited<Value>>
		: never;
};

export type PromisesUnwrapped<Items extends ArrayOrPlainObject> = {
	[ItemsKey in keyof Items]: PromisesItemValue<Items[ItemsKey]>;
} extends infer Result
	? Result
	: never;

export type PromisesValue<Value> = FulfilledPromise<Value> | RejectedPromise;

export type PromisesValues<Items extends ArrayOrPlainObject> = {
	[ItemsKey in keyof Items]: Items[ItemsKey] extends Promise<infer Value>
		? PromisesValue<Awaited<Value>>
		: never;
} extends infer Result
	? Result
	: never;

/**
 * A _Promise_ that was rejected
 */
export type RejectedPromise = {
	/**
	 * Status of the _Promise_
	 */
	status: typeof PROMISE_TYPE_REJECTED;
	/**
	 * Reason for the rejection
	 */
	reason: unknown;
};

/**
 * An error thrown when a promise times out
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

export const PROMISE_MESSAGE_ITEMS_TYPE = `'promises' expected an array or object holding promise-functions or promises`;

export const PROMISE_MESSAGE_RESULT = `'toResult' expected a Promise or Promise-like object`;

export const PROMISE_MESSAGE_TIMED = `'timed' expected a Promise`;

export const PROMISE_MESSAGE_TIMEOUT = 'Promise timed out';

export const PROMISE_STRATEGY_ALL: Set<string> = new Set(['bail', 'complete']);

export const PROMISE_STRATEGY_DEFAULT: PromiseStrategy = 'complete';

export const PROMISE_TYPE_FULFILLED = 'fulfilled';

export const PROMISE_TYPE_REJECTED = 'rejected';

// #endregion
