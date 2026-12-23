import {
	RESULT_ERROR_PROPERTY,
	RESULT_NAME_VALUE_ASYNC,
	RESULT_NAME_VALUE_ERR,
	RESULT_NAME_VALUE_OK,
	RESULT_NAME_TAGGED,
	RESULT_NAMES_VALUE,
	RESULT_OK_PROPERTY,
	RESULT_SYMBOL_BASE,
	type AsyncResult,
	type Err,
	type ErrLike,
	type Ok,
	type OkLike,
	type Result,
	type ResultLike,
	type TaggedError,
	type TaggedErrorTag,
} from '../../models/result.model';

// #region Functions

/**
 * Is the value an asynchronous result?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isAsyncResult<V = unknown, E = Error>(value: unknown): value is AsyncResult<V, E> {
	return isResultItem(RESULT_NAME_VALUE_ASYNC, value);
}

/**
 * Is the result an error?
 *
 * _Available as `isError` and `error.is`_
 *
 * @param result Result to check
 * @returns `true` if so, otherwise `false`
 */
export function isError<V = unknown, E = Error>(result: Result<V, E>): result is Err<V, E>;

/**
 * Is the value a result error?
 *
 * _Available as `isError` and `error.is`_
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isError<V = unknown, E = Error>(value: unknown): value is Err<V, E>;

export function isError(value: unknown): value is Err<unknown, unknown> {
	return isResultItem(RESULT_NAME_VALUE_ERR, value);
}

/**
 * Is the result similar to an error result?
 *
 * _Available as `isErrorLike` and `error.like`_
 *
 * @param result Result to check
 * @returns `true` if so, otherwise `false`
 */
export function isErrorLike<V = unknown, E = Error>(result: Result<V, E>): result is Err<V, E>;

/**
 * Is the value similar to an error result?
 *
 * _Available as `isErrorLike` and `error.like`_
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isErrorLike<E = Error>(value: unknown): value is ErrLike<E>;

export function isErrorLike(value: unknown): value is ErrLike<unknown> {
	return isResultLikeValue(value, RESULT_NAME_VALUE_ERR);
}

export function isErrorLikeValue(value: object): value is ErrLike<unknown> {
	return (
		(value as ErrLike<unknown>).ok === false &&
		RESULT_ERROR_PROPERTY in value &&
		!(RESULT_OK_PROPERTY in value)
	);
}

/**
 * Is the result ok?
 *
 * _Available as `isOk` and `ok.is`_
 *
 * @param result Result to check
 * @returns `true` if so, otherwise `false`
 */
export function isOk<V = unknown, E = Error>(result: Result<V, E>): result is Ok<V, E>;

/**
 * Is the value an ok result?
 *
 * _Available as `isOk` and `ok.is`_
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isOk<V = unknown, E = Error>(value: unknown): value is Ok<V, E>;

export function isOk(value: unknown): value is Ok<unknown, unknown> {
	return isResultItem(RESULT_NAME_VALUE_OK, value);
}

/**
 * Is the result similar to an ok result?
 *
 * _Available as `isOkLike` and `ok.like`_
 *
 * @param result Result to check
 * @returns `true` if so, otherwise `false`
 */
export function isOkLike<V = unknown, E = Error>(result: Result<V, E>): result is Ok<V, E>;

/**
 * Is the value similar to an ok result?
 *
 * _Available as `isOkLike` and `ok.like`_
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isOkLike<V = unknown>(value: unknown): value is OkLike<V>;

export function isOkLike(value: unknown): value is OkLike<unknown> {
	return isResultLikeValue(value, RESULT_NAME_VALUE_OK);
}

export function isOkLikeValue(value: object): value is OkLike<unknown> {
	return (
		(value as OkLike<unknown>).ok === true &&
		RESULT_OK_PROPERTY in value &&
		!(RESULT_ERROR_PROPERTY in value)
	);
}

/**
 * Is the value a result?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isResult<V = unknown, E = Error>(value: unknown): value is Result<V, E> {
	return isResultItem(RESULT_NAMES_VALUE, value);
}

function isResultItem(
	name: string | Set<string>,
	value: unknown,
): value is Result<unknown, unknown> {
	return (
		typeof value === 'object' &&
		value !== null &&
		RESULT_SYMBOL_BASE in value &&
		(typeof name === 'string'
			? value[RESULT_SYMBOL_BASE] === name
			: name.has(value[RESULT_SYMBOL_BASE] as string))
	);
}

/**
 * Is the value similar to a result?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isResultLike<V = unknown, E = Error>(value: unknown): value is ResultLike<V, E> {
	return isResultLikeValue(value);
}

function isResultLikeValue(value: unknown, name?: string): boolean {
	if (typeof value !== 'object' || value === null) {
		return false;
	}

	if (RESULT_SYMBOL_BASE in value) {
		return name == null
			? RESULT_NAMES_VALUE.has(value[RESULT_SYMBOL_BASE] as string)
			: value[RESULT_SYMBOL_BASE] === name;
	}

	if (name != null) {
		return name === RESULT_NAME_VALUE_OK ? isOkLikeValue(value) : isErrorLikeValue(value);
	}

	return isErrorLikeValue(value) || isOkLikeValue(value);
}

/**
 * Is the value a tagged error with a specific tag?
 *
 * @param value Value to check
 * @param tag Tag to check for
 * @returns `true` if so, otherwise `false`
 */
export function isTaggedError<E, Tag extends string>(
	value: E,
	tag: Tag & TaggedErrorTag<E>,
): value is Extract<E, {readonly tag: Tag}>;

/**
 * Is the value a tagged error with a specific tag?
 *
 * @param value Value to check
 * @param tag Tag to check for
 * @returns `true` if so, otherwise `false`
 */
export function isTaggedError<Tag extends string>(
	value: unknown,
	tag: Tag,
): value is TaggedError<Tag, {}>;

/**
 * Is the value a tagged error?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isTaggedError(value: unknown): value is TaggedError<string, {}>;

export function isTaggedError(value: unknown, tag?: string): boolean {
	return (
		isResultItem(RESULT_NAME_TAGGED, value) &&
		(tag == null || (value as unknown as TaggedError<string, {}>).tag === tag)
	);
}

// #endregion
