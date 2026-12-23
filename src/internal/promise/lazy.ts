import type {Thenable} from '../../models/misc.model';
import {PROMISE_MESSAGE_LAZY, PROMISE_SYMBOL_LAZY} from '../../models/promise.model';
import {isAsyncFunction} from '../is';

// #region Instances

function Lazy(this: InternalLazy, callback: () => Promise<unknown>): void {
	this[PROMISE_SYMBOL_LAZY] = {
		callback,
	};
}

Lazy.prototype.catch = catchLazy;
Lazy.prototype.finally = finallyLazy;
Lazy.prototype.then = thenLazy;

// #endregion

// #region Types

export type InternalLazy = {
	[PROMISE_SYMBOL_LAZY]: LazyState;
};

export type LazyState = {
	callback: () => Promise<unknown>;
	promise?: Promise<unknown>;
};

// #endregion

// #region Functions

function catchLazy(
	this: InternalLazy,
	onRejected?: ((reason: unknown) => unknown) | null,
): Promise<unknown> {
	return runLazy(this).catch(onRejected);
}

function finallyLazy(this: InternalLazy, onFinally?: (() => void) | null): Promise<unknown> {
	return runLazy(this).finally(onFinally);
}

/**
 * Handle a thenable, without starting it if it's lazy
 */
export function handleThenable(
	thenable: Thenable,
	onFulfilled: (value: unknown) => unknown,
	onRejected?: (reason: unknown) => unknown,
): Promise<unknown> {
	return isLazy(thenable)
		? wrapLazy(() => thenable, onFulfilled, onRejected)
		: Promise.resolve(thenable).then(onFulfilled, onRejected);
}

/**
 * Is the value a lazy promise?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isLazy<T = unknown>(value: unknown): value is Promise<T> {
	return typeof value === 'object' && value !== null && PROMISE_SYMBOL_LAZY in value;
}

/**
 * Create a lazy-evaluated promise
 *
 * @param callback Asynchronous function that returns a value or a promise
 * @returns Lazy promise
 */
export function lazy<Value>(callback: () => Promise<Value>): Promise<Value> {
	if (!isAsyncFunction(callback)) {
		throw new TypeError(PROMISE_MESSAGE_LAZY);
	}

	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Lazy(callback);
}

function thenLazy(
	this: InternalLazy,
	onFulfilled?: ((value: unknown) => unknown) | null,
	onRejected?: ((reason: unknown) => unknown) | null,
): Promise<unknown> {
	return runLazy(this).then(onFulfilled, onRejected);
}

function runLazy(lazy: InternalLazy): Promise<unknown> {
	const state = lazy[PROMISE_SYMBOL_LAZY];

	state.promise ??= Promise.resolve(state.callback());

	return state.promise;
}

export function wrapLazy<Value, Fulfilled = Value, Rejected = never>(
	callback: () => Promise<Value>,
	onFulfilled?: ((value: Value) => Fulfilled | PromiseLike<Fulfilled>) | null,
	onRejected?: ((reason: unknown) => Rejected | PromiseLike<Rejected>) | null,
	onFinally?: (() => void) | null,
): Promise<Fulfilled | Rejected> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Lazy(() =>
		Promise.resolve(callback()).then(onFulfilled, onRejected).finally(onFinally),
	);
}

// #endregion
