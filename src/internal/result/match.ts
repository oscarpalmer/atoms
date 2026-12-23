import type {GenericCallback} from '../../models/misc.model';
import {
	RESULT_MESSAGE_MATCH_ERROR,
	RESULT_MESSAGE_MATCH_OK,
	RESULT_MESSAGE_MATCH_RESULT,
	type ResultLike,
	type ResultMatch,
	type ResultMatched,
	type ResultMatchStrict,
} from '../../models/result.model';
import {isAsyncFunction, isPlainObject, isThenable} from '../is';
import {isLazy, wrapLazy} from '../promise/lazy';
import {isOkLike, isResultLike} from '../result/is';
import {getTaggedHandler} from './tagged';

// #region Functions

function handleMatched(callback: GenericCallback, value: unknown): unknown {
	return isAsyncFunction(callback) ? wrapLazy(() => callback(value)) : callback(value);
}

function handleResult(
	result: ResultLike<unknown, unknown>,
	first: unknown,
	second?: unknown,
): unknown {
	let error: GenericCallback;
	let ok: GenericCallback;

	const firstIsObject = isPlainObject(first);

	if (firstIsObject) {
		ok = first.ok as GenericCallback;
		error = first.error as GenericCallback;
	} else {
		ok = first as GenericCallback;
		error = second as GenericCallback;
	}

	if (isOkLike(result)) {
		if (typeof ok !== 'function') {
			throw new TypeError(RESULT_MESSAGE_MATCH_OK);
		}

		return handleMatched(ok, result.value);
	}

	if (firstIsObject) {
		error = getTaggedHandler(result.error, first) ?? error;
	}

	if (typeof error !== 'function') {
		throw new TypeError(RESULT_MESSAGE_MATCH_ERROR);
	}

	return handleMatched(error, result.error);
}

function handleValue(value: unknown, first: unknown, second?: unknown): unknown {
	if (!isResultLike(value)) {
		throw new Error(RESULT_MESSAGE_MATCH_RESULT);
	}

	return handleResult(value, first, second);
}

/**
 * Match the result with handlers for ok and error
 *
 * - _Lazy Promises and `async`-prefixed callbacks run when awaited_
 * - _Match callbacks run once the result has settled, even if `async`-prefixed_
 *
 * @param matchers Match callbacks
 * @returns Matched result
 */
export async function match<V, E = Error, Matcher extends ResultMatch<V, E> = ResultMatch<V, E>>(
	result: Promise<ResultLike<V, E>> | (() => Promise<ResultLike<V, E>>),
	matchers: Matcher & ResultMatchStrict<Matcher, E>,
): Promise<Awaited<ResultMatched<Matcher>>>;

/**
 * Match the result with handlers for ok and error
 *
 * - _Lazy Promises and `async`-prefixed callbacks run when awaited_
 * - _Match callbacks run once the result has settled, even if `async`-prefixed_
 *
 * @param ok Callback for the ok result
 * @param error Callback for the error result
 * @returns Matched result value
 */
export async function match<V, Next, Nope, E = Error>(
	result: Promise<ResultLike<V, E>> | (() => Promise<ResultLike<V, E>>),
	ok: (value: V) => Next,
	error: (error: E) => Nope,
): Promise<Awaited<Next> | Awaited<Nope>>;

/**
 * Match the result with handlers for ok and error
 *
 * _`async`-prefixed callbacks run when awaited, others immediately_
 *
 * @param matchers Match callbacks
 * @returns Matched result
 */
export function match<V, E = Error, Matcher extends ResultMatch<V, E> = ResultMatch<V, E>>(
	result: ResultLike<V, E> | (() => ResultLike<V, E>),
	matchers: Matcher & ResultMatchStrict<Matcher, E>,
): ResultMatched<Matcher>;

/**
 * Match the result with handlers for ok and error
 *
 * _`async`-prefixed callbacks run when awaited, others immediately_
 *
 * @param ok Callback for the ok result
 * @param error Callback for the error result
 * @returns Matched result
 */
export function match<V, Next, Nope, E = Error>(
	result: ResultLike<V, E> | (() => ResultLike<V, E>),
	ok: (value: V) => Next,
	error: (error: E) => Nope,
): Next | Nope;

export function match(result: unknown, first: unknown, second?: unknown): unknown {
	if (isAsyncFunction(result)) {
		return wrapLazy(result, resolved => handleValue(resolved, first, second));
	}

	const value = typeof result === 'function' ? result() : result;

	if (isLazy(value)) {
		return wrapLazy(
			() => value,
			resolved => handleValue(resolved, first, second),
		);
	}

	if (isThenable(value)) {
		return Promise.resolve(value).then(resolved => handleValue(resolved, first, second));
	}

	return handleValue(value, first, second);
}

// #endregion
