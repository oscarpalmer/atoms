import type {GenericCallback, PlainObject, Thenable} from '../../models/misc.model';
import {PROMISE_SYMBOL_LAZY} from '../../models/promise.model';
import {
	RESULT_MESSAGE_COLLECT_ITEM,
	RESULT_MESSAGE_COLLECT_ITEMS,
	RESULT_MESSAGE_TAP,
	RESULT_MESSAGE_TAP_ERROR,
	RESULT_NAME_VALUE_ASYNC,
	RESULT_NAME_VALUE_ERR,
	RESULT_NAME_VALUE_OK,
	RESULT_SYMBOL_BASE,
	RESULT_SYMBOL_PROMISE,
	type AsyncErr,
	type AsyncOk,
	type AsyncResult,
	type CollectArray,
	type CollectError,
	type CollectObject,
	type CollectValue,
	type Err,
	type ErrLike,
	type ErrMapped,
	type Ok,
	type OkLike,
	type OkMapped,
	type Result,
	type ResultLike,
	type SplitPromise,
	type Tapped,
} from '../../models/result.model';
import {isArrayOrPlainObject, isAsyncFunction, isPlainObject, isThenable} from '../is';
import {toJsonError} from '../json';
import {handleThenable, isLazy, wrapLazy, type InternalLazy} from '../promise/lazy';
import {discardThenable} from '../promise/misc';
import {
	isError,
	isErrorLike,
	isErrorLikeValue,
	isOk,
	isOkLike,
	isOkLikeValue,
	isResult,
	isResultLike,
} from './is';
import {match} from './match';
import {unwrapValue} from './misc';

// #region Instances

function AsyncResult(this: any, promise: Promise<unknown>): void {
	this[RESULT_SYMBOL_BASE] = RESULT_NAME_VALUE_ASYNC;
	this[RESULT_SYMBOL_PROMISE] = promise;

	// Makes `isLazy` recognize the result, so that it's not started before it's awaited
	if (isLazy(promise)) {
		this[PROMISE_SYMBOL_LAZY] = (promise as unknown as InternalLazy)[PROMISE_SYMBOL_LAZY];
	}
}

AsyncResult.prototype[Symbol.asyncIterator] = iterateAsyncResult;

AsyncResult.prototype.and = andAsyncResult;
AsyncResult.prototype.catch = catchAsyncResult;
AsyncResult.prototype.finally = finallyAsyncResult;
AsyncResult.prototype.map = mapAsyncResult;
AsyncResult.prototype.mapError = mapErrorAsyncResult;
AsyncResult.prototype.match = matchAsyncResult;
AsyncResult.prototype.or = orAsyncResult;
AsyncResult.prototype.tap = tapAsyncResult;
AsyncResult.prototype.tapError = tapErrorAsyncResult;
AsyncResult.prototype.then = thenAsyncResult;
AsyncResult.prototype.unwrap = unwrapAsyncResult;

function Err(this: any, error: unknown): void {
	this[RESULT_SYMBOL_BASE] = RESULT_NAME_VALUE_ERR;

	this.error = error;
	this.ok = false;
}

Err.prototype[Symbol.asyncIterator] = iterateResultAsync;
Err.prototype[Symbol.iterator] = iterateResult;

Err.prototype.and = andResult;
Err.prototype.clone = cloneResult;
Err.prototype.isError = isErrorResult;
Err.prototype.isOk = isOkResult;
Err.prototype.map = mapResult;
Err.prototype.mapError = mapErrorResult;
Err.prototype.match = matchResult;
Err.prototype.or = orResult;
Err.prototype.tap = tapResult;
Err.prototype.tapError = tapErrorResult;
Err.prototype.toJSON = toJsonResult;
Err.prototype.unwrap = unwrapResult;

function Ok(this: any, value: unknown): void {
	this[RESULT_SYMBOL_BASE] = RESULT_NAME_VALUE_OK;

	this.value = value;
	this.ok = true;
}

Ok.prototype[Symbol.asyncIterator] = iterateResultAsync;
Ok.prototype[Symbol.iterator] = iterateResult;

Ok.prototype.and = andResult;
Ok.prototype.clone = cloneResult;
Ok.prototype.isError = isErrorResult;
Ok.prototype.isOk = isOkResult;
Ok.prototype.map = mapResult;
Ok.prototype.mapError = mapErrorResult;
Ok.prototype.match = matchResult;
Ok.prototype.or = orResult;
Ok.prototype.tap = tapResult;
Ok.prototype.tapError = tapErrorResult;
Ok.prototype.toJSON = toJsonResult;
Ok.prototype.unwrap = unwrapResult;

// #endregion

// #region Functions

function andAsyncResult(this: AsyncResult<unknown, unknown>, next: unknown): unknown {
	return handleAsyncResult(this, next, result => result.and(next));
}

function andResult(this: Result<unknown, unknown>, next: unknown): unknown {
	return handleResult(this, next, false, this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_ERR);
}

function catchAsyncResult(
	this: AsyncResult<unknown, unknown>,
	onRejected?: ((reason: unknown) => unknown) | null,
): Promise<unknown> {
	return this[RESULT_SYMBOL_PROMISE].catch(onRejected);
}

function cloneResult(this: Result<unknown, unknown>): Result<unknown, unknown> {
	return this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK ? ok(this.value) : error(this.error);
}

/**
 * Collect keyed results into a single result
 *
 * @param items Keyed results to collect
 * @returns Result with a keyed object of values, or the first error
 */
export function collect<Items extends CollectObject>(
	items: Items,
): Result<CollectValue<Items>, CollectError<Items>>;

/**
 * Collect a list of results into a single result
 *
 * @param items List of results to collect
 * @returns Result with a list of values, or the first error
 */
export function collect<Items extends CollectArray>(
	items: Items,
): Result<CollectValue<Items>, CollectError<Items>>;

export function collect(items: unknown): unknown {
	if (!isArrayOrPlainObject(items)) {
		throw new TypeError(RESULT_MESSAGE_COLLECT_ITEMS);
	}

	if (Array.isArray(items)) {
		return collectFromArray(items);
	}

	return collectFromObject(items as PlainObject);
}

function collectFromArray(items: unknown[]): Result<unknown[], unknown> {
	const {length} = items;

	const result: unknown[] = [];

	for (let index = 0; index < length; index += 1) {
		const item = items[index];

		if (!isResultLike(item)) {
			throw new TypeError(RESULT_MESSAGE_COLLECT_ITEM);
		}

		if (!item.ok) {
			return error(item.error);
		}

		result.push(item.value);
	}

	return ok(result);
}

function collectFromObject(
	items: Record<string, unknown>,
): Result<Record<string, unknown>, unknown> {
	const keys = Object.keys(items);
	const {length} = keys;

	const result: Record<string, unknown> = {};

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];
		const item = items[key];

		if (!isResultLike(item)) {
			throw new TypeError(RESULT_MESSAGE_COLLECT_ITEM);
		}

		if (!item.ok) {
			return error(item.error);
		}

		result[key] = item.value;
	}

	return ok(result);
}

export function createAsyncResult(
	thenable: Thenable,
	onFulfilled: (value: unknown) => unknown,
	onRejected?: (reason: unknown) => unknown,
): AsyncResult<unknown, unknown> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new AsyncResult(handleThenable(thenable, onFulfilled, onRejected));
}

/**
 * Create an error result
 *
 * @param value Error value
 * @returns Error result
 */
export function error<V = never, E = Error>(value: E): ErrMapped<V, SplitPromise<E>> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return isThenable(value) ? createAsyncResult(value, error) : new Err(value);
}

function finallyAsyncResult(
	this: AsyncResult<unknown, unknown>,
	onFinally?: (() => void) | null,
): Promise<unknown> {
	return this[RESULT_SYMBOL_PROMISE].finally(onFinally);
}

function handleAsyncResult(
	result: AsyncResult<unknown, unknown>,
	next: unknown,
	handler: (result: Result<unknown, unknown>) => unknown,
): unknown {
	const promise = result[RESULT_SYMBOL_PROMISE];

	// May end up ignored, and could reject before the result has settled
	if (isThenable(next)) {
		discardThenable(next);
	}

	return createAsyncResult(
		isAsyncFunction(next) || isLazy(next) ? wrapLazy(() => promise) : promise,
		handler as GenericCallback,
	);
}

function handleResult(
	result: Result<unknown, unknown>,
	next: unknown,
	map: boolean,
	ignore: boolean,
): unknown {
	if (ignore) {
		if (isThenable(next)) {
			discardThenable(next);
		}

		return result;
	}

	const current = result[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK ? result.value : result.error;

	let wrapper: (value: unknown) => unknown;

	if (map) {
		wrapper = result[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK ? ok : error;
	} else {
		wrapper = wrapResult;
	}

	if (isAsyncFunction(next)) {
		return createAsyncResult(
			wrapLazy(() => next(current)),
			wrapper,
		);
	}

	const value = typeof next === 'function' ? next(current) : next;

	return isThenable(value) ? createAsyncResult(value, wrapper) : wrapper(value);
}

function handleTap(result: Result<unknown, unknown>, callback: unknown, ignore: boolean): unknown {
	if (ignore || typeof callback !== 'function') {
		return result;
	}

	const value = callback(
		result[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK ? result.value : result.error,
	);

	// Resolved first, as taps also start lazy promises
	return isThenable(value) ? createAsyncResult(Promise.resolve(value), () => result) : result;
}

function isErrorResult(
	this: Err<unknown, unknown>,
	predicate?: (value: unknown) => boolean,
): boolean {
	return isError(this) && (typeof predicate === 'function' ? predicate(this.error) : true);
}

function isOkResult(this: Ok<unknown, unknown>, predicate?: (value: unknown) => boolean): boolean {
	return isOk(this) && (typeof predicate === 'function' ? predicate(this.value) : true);
}

async function* iterateAsyncResult(this: AsyncResult<unknown, unknown>): unknown {
	const result = await this[RESULT_SYMBOL_PROMISE];

	return yield* result[Symbol.asyncIterator]();
}

function* iterateResult(this: Result<unknown, unknown>): unknown {
	if (this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK) {
		return this.value;
	}

	yield this;
}

async function* iterateResultAsync(this: Result<unknown, unknown>): unknown {
	if (this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK) {
		return await this.value;
	}

	yield this;
}

function mapAsyncResult(this: AsyncResult<unknown, unknown>, next: unknown): unknown {
	return handleAsyncResult(this, next, result => result.map(next as GenericCallback));
}

function mapErrorAsyncResult(this: AsyncResult<unknown, unknown>, next: unknown): unknown {
	return handleAsyncResult(this, next, result => result.mapError(next as GenericCallback));
}

function mapErrorResult(this: Result<unknown, unknown>, next: unknown): unknown {
	return handleResult(this, next, true, this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK);
}

function mapResult(this: Result<unknown, unknown>, next: unknown): unknown {
	return handleResult(this, next, true, this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_ERR);
}

function matchAsyncResult(
	this: AsyncResult<unknown, unknown>,
	first: never,
	second: never,
): unknown {
	const promise = this[RESULT_SYMBOL_PROMISE];
	const handlers = isPlainObject(first) ? Object.values(first) : [first, second];

	return match(handlers.some(isAsyncFunction) ? wrapLazy(() => promise) : promise, first, second);
}

function matchResult(this: Result<unknown, unknown>, first: never, second: never): unknown {
	return match(this, first, second);
}

/**
 * Create an ok result
 *
 * @param value Value
 * @returns Ok result
 */
export function ok<V, E = never>(value: V): OkMapped<SplitPromise<V>, E> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return isThenable(value) ? createAsyncResult(value, ok) : new Ok(value);
}

function orAsyncResult(this: AsyncResult<unknown, unknown>, next: unknown): unknown {
	return handleAsyncResult(this, next, result => result.or(next));
}

function orResult(this: Result<unknown, unknown>, next: unknown): unknown {
	return handleResult(this, next, false, this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK);
}

/**
 * Parse a value as an error result
 *
 * @param value Value to parse
 * @returns Error result, or `undefined` if unable to parse
 */
export function parseError<E = unknown>(value: unknown): Err<never, E> | undefined {
	return parseResultValue(value, true, false) as Err<never, E> | undefined;
}

/**
 * Parse a value as an ok result
 *
 * @param value Value to parse
 * @returns Ok result, or `undefined` if unable to parse
 */
export function parseOk<V>(value: unknown): Ok<V, never> | undefined {
	return parseResultValue(value, false, true) as Ok<V, never> | undefined;
}

/**
 * Parse a value as a result
 *
 * @param value Value to parse
 * @returns Result, or `undefined` if unable to parse
 */
export function parseResult<V = unknown, E = unknown>(value: unknown): Result<V, E> | undefined {
	return parseResultValue(value, true, true) as Result<V, E> | undefined;
}

function parseResultValue(
	value: unknown,
	allowError: boolean,
	allowOk: boolean,
): Result<unknown, unknown> | undefined {
	if (typeof value !== 'object' || value === null) {
		return undefined;
	}

	if (RESULT_SYMBOL_BASE in value) {
		const valueAsResult = value as Result<unknown, unknown>;

		if (
			(allowError && valueAsResult[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_ERR) ||
			(allowOk && valueAsResult[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK)
		) {
			return valueAsResult;
		}

		return undefined;
	}

	if (allowError && isErrorLikeValue(value)) {
		return error(value.error);
	}

	return allowOk && isOkLikeValue(value) ? ok(value.value) : undefined;
}

/**
 * Run a callback for a result, without changing it
 *
 * - _Callbacks run immediately, even if `async`-prefixed_
 * - _Result-like objects are turned into results_
 *
 * @param result Result to tap
 * @param ok Callback for the ok result
 * @param error Callback for the error result
 * @returns Same result
 */
export function tap<V, Next, Nope, E = Error>(
	result: ResultLike<V, E>,
	ok: (value: V) => Next,
	error?: (error: E) => Nope,
): Tapped<Next, Ok<V, E>, AsyncOk<V, E>> | Tapped<Nope, Err<V, E>, AsyncErr<V, E>>;

export function tap(result: unknown, ok: unknown, error?: unknown): unknown {
	const parsed = parseResult(result);

	// Result-like objects with promised values are parsed as asynchronous results, which can't be tapped here
	if (!isResult(parsed)) {
		throw new TypeError(RESULT_MESSAGE_TAP);
	}

	return tapResult.call(parsed, ok, error);
}

/**
 * Run a callback for the error of a result, without changing the result
 *
 * - _The callback runs immediately, even if `async`-prefixed_
 * - _Result-like objects are turned into results_
 *
 * @param result Result to tap
 * @param callback Callback for the error
 * @returns Same result
 */
export function tapError<V, Nope, E = Error>(
	result: ResultLike<V, E>,
	callback: (error: E) => Nope,
): Ok<V, E> | Tapped<Nope, Err<V, E>, AsyncErr<V, E>>;

export function tapError(result: unknown, callback: unknown): unknown {
	const parsed = parseResult(result);

	if (!isResult(parsed)) {
		throw new TypeError(RESULT_MESSAGE_TAP_ERROR);
	}

	return tapErrorResult.call(parsed, callback);
}

function tapAsyncResult(
	this: AsyncResult<unknown, unknown>,
	ok: GenericCallback,
	error?: GenericCallback,
): unknown {
	return handleAsyncResult(this, undefined, result => result.tap(ok, error));
}

function tapErrorAsyncResult(
	this: AsyncResult<unknown, unknown>,
	callback: GenericCallback,
): unknown {
	return handleAsyncResult(this, undefined, result => result.tapError(callback));
}

function tapErrorResult(this: Result<unknown, unknown>, callback: unknown): unknown {
	return handleTap(this, callback, this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK);
}

function tapResult(this: Result<unknown, unknown>, ok: unknown, error?: unknown): unknown {
	return handleTap(this, this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK ? ok : error, false);
}

function thenAsyncResult(
	this: AsyncResult<unknown, unknown>,
	onFulfilled?: ((value: Result<unknown, unknown>) => unknown) | null,
	onRejected?: ((reason: unknown) => unknown) | null,
): Promise<unknown> {
	return this[RESULT_SYMBOL_PROMISE].then(onFulfilled, onRejected);
}

function toJsonResult(this: Result<unknown, unknown>): ErrLike<unknown> | OkLike<unknown> {
	if (this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK) {
		const value = (this as Ok<unknown, unknown>).value;

		return {
			ok: true,
			value: value ?? null,
		};
	}

	return {
		ok: false,
		error: toJsonError((this as Err<unknown, unknown>).error) ?? null,
	};
}

function unwrapAsyncResult(
	this: AsyncResult<unknown, unknown>,
	...args: [next?: unknown]
): Promise<unknown> {
	return handleThenable(this[RESULT_SYMBOL_PROMISE], result =>
		(result as Result<unknown, unknown>).unwrap(...args),
	);
}

function unwrapResult(this: Result<unknown, unknown>, ...args: unknown[]): unknown {
	return unwrapValue(
		this,
		args,
		this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_OK,
		this[RESULT_SYMBOL_BASE] === RESULT_NAME_VALUE_ERR,
	);
}

function wrapResult(value: unknown): Result<unknown, unknown> {
	return isResult(value) ? value : ok(value);
}

// #region Namespace

export declare namespace error {
	export var is: typeof isError;
	export var like: typeof isErrorLike;
	export var parse: typeof parseError;
}

export declare namespace ok {
	export var is: typeof isOk;
	export var like: typeof isOkLike;
	export var parse: typeof parseOk;
}

// #endregion

// #region Initialization

error.is = isError;
error.like = isErrorLike;
error.parse = parseError;

ok.is = isOk;
ok.like = isOkLike;
ok.parse = parseOk;

// #endregion
