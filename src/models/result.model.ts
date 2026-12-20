import {PROPERTY_PROTO} from '../internal/constants';
import type {ErrorJson, GenericCallback, PlainObject} from './misc.model';

// #region Special variables

declare const CHECKED: unique symbol;

// #endregion

// #region Types

/**
 * Result of an attempted callback, promised if the callback returns a promise
 *
 * _(Distributes on purpose, so that callbacks that may return a promise, including `any`, get both)_
 */
export type Attempted<V, E> = [V] extends [never]
	? Result<never, E>
	: V extends Promise<infer U>
		? Promise<Result<U, E>>
		: Result<V, E>;

/**
 * A synchronous _Flow_, a function that attempts to pipe values through a series of functions
 */
export type AttemptFlow<Callback extends GenericCallback, V, E = Error> = (
	...args: Parameters<Callback>
) => Result<UnwrapValue<V>, E>;

/**
 * An asynchronous _Flow_, a function that attempts to pipe values through a series of functions
 */
export type AttemptAsyncFlow<Callback extends GenericCallback, V, E = Error> = (
	...args: Parameters<Callback>
) => Promise<Result<UnwrapValue<V>, E>>;

export type AttemptItem = ((signal: AbortSignal) => unknown) | Promise<unknown>;

export type AttemptItemValue<Item> = Item extends GenericCallback
	? Awaited<ReturnType<Item>>
	: Awaited<Item>;

// No `then` key, as the items would be treated as a thenable
export type AttemptItems = AttemptItem[] | [] | (Record<string, AttemptItem> & {then?: never});

/**
 * Options for attempting multiple items
 */
export type AttemptOptions = {
	/**
	 * How many callbacks to run concurrently _(defaults to no limit; already started Promises are not limited)_
	 */
	concurrency?: number;
	/**
	 * AbortSignal for aborting the attempt, rejecting with the signal's reason
	 */
	signal?: AbortSignal;
};

export type AttemptResults<Items extends AttemptItems> = {
	[ItemsKey in keyof Items]: Result<AttemptItemValue<Items[ItemsKey]>>;
} extends infer Results
	? Results
	: never;

type CheckedResult = {readonly [CHECKED]: true};

export type CollectArray = CollectItem[] | [];

export type CollectError<Items extends CollectArray | CollectObject> = UnwrapReturnedError<
	Items extends unknown[] ? Items[number] : Items[keyof Items]
>;

// Only the symbol, so that `attempt(...)` calls within the items don't have their error type inferred as `unknown`
export type CollectItem = Pick<Result<unknown, unknown>, typeof RESULT_SYMBOL>;

export type CollectObject = Record<string, CollectItem>;

export type CollectValue<Items extends CollectArray | CollectObject> = {
	[ItemsKey in keyof Items]: UnwrapReturned<Items[ItemsKey]>;
} extends infer Value
	? Value
	: never;

/**
 * An error result
 */
export type Err<V, E> = {
	[RESULT_SYMBOL]: typeof RESULT_NAME_ERR;

	/**
	 * Get a new result based on the current value
	 *
	 * _The error is returned unchanged_
	 *
	 * @param next Next result value, or a callback that returns it
	 * @returns Same error result
	 */
	and<Next>(next: ((value: V) => Next) | Next): ErrAnd<Awaited<Next>, E>;

	/**
	 * Clone the result
	 *
	 * @returns New result with the same value or error
	 */
	clone(): Err<V, E>;

	isError: IsError<V, E>;

	isOk: IsOk<V, E>;

	/**
	 * Map the result into another result
	 *
	 * _The error is returned unchanged_
	 *
	 * @param mapper Mapping callback for the value
	 * @returns Same error result
	 */
	map<Mapped>(mapper: (value: V) => Mapped): Err<Awaited<Mapped>, E>;

	/**
	 * Map the result into another result
	 *
	 * _`async`-prefixed callbacks run when awaited, others immediately_
	 *
	 * @param mapper Mapping callback for the error
	 * @returns Mapped result
	 */
	mapError<Mapped>(mapper: (error: E) => Mapped): ErrMapped<V, SplitPromise<Mapped>>;

	match: Matchers<V, E>;

	/**
	 * Get a new result based on the current error
	 *
	 * _Lazy Promises and `async`-prefixed callbacks run when awaited, other callbacks immediately_
	 *
	 * @param next Value to return as result, or a callback that returns it
	 * @returns Next result
	 */
	or<Next>(next: ((error: E) => Next) | Next): ErrOr<SplitPromise<Next>>;

	/**
	 * Run a callback for the result, without changing it
	 *
	 * - _The callback for the ok result is ignored_
	 * - _The callback for the error result runs immediately, even if `async`-prefixed_
	 *
	 * @param ok Callback for the ok result
	 * @param error Callback for the error result
	 * @returns Same error result
	 */
	tap<Next, Nope>(ok: (value: V) => Next, error?: (error: E) => Nope): Tapped<Nope, Err<V, E>>;

	/**
	 * Run a callback for the error, without changing the result
	 *
	 * _The callback runs immediately, even if `async`-prefixed_
	 *
	 * @param callback Callback for the error
	 * @returns Same error result
	 */
	tapError<Nope>(callback: (error: E) => Nope): Tapped<Nope, Err<V, E>>;

	/**
	 * Get the _JSON_ representation of the error result
	 *
	 * @returns _JSON_ representation
	 */
	toJSON(): ErrLike<unknown>;

	/**
	 * Unwrap the error result with a fallback
	 *
	 * _Throws if no fallback is given_
	 *
	 * @param next Fallback value for the error, or a callback that returns it
	 * @returns Fallback result
	 */
	unwrap<Next = never>(next?: ((error: E) => Next) | Next): Next;

	/**
	 * Iterator for the result
	 */
	[Symbol.iterator](): Generator<Err<never, E>, never, unknown>;

	/**
	 * Asynchronous iterator for the result
	 */
	[Symbol.asyncIterator](): AsyncGenerator<Err<never, E>, never, unknown>;
} & ErrLike<E>;

type ErrAnd<Next, E> = [Next] extends [never]
	? Err<never, E>
	: 0 extends 1 & Next
		? Err<Next, E>
		: [Next] extends [Result<infer NV, infer NE>]
			? Err<NV, E | NE>
			: Err<Next, E>;

/**
 * An error-like result
 */
export type ErrLike<E> = {
	/**
	 * Error value
	 */
	readonly error: E;
	/**
	 * Result is an error
	 */
	readonly ok: false;
};

type ErrMapped<V, Split> =
	Split extends Promise<infer P> ? Promise<Err<V, P>> : Split extends [infer M] ? Err<V, M> : never;

type ErrOr<Split> =
	Split extends Promise<infer P>
		? Promise<ErrOrResult<P>>
		: Split extends [infer Next]
			? ErrOrResult<Next>
			: never;

type ErrOrResult<Next> = [Next] extends [never]
	? Ok<never>
	: [Next] extends [Result<infer NV, infer NE>]
		? Result<NV, NE>
		: Ok<Next>;

interface IsError<V, E> {
	/**
	 * Is the result an error?
	 *
	 * @returns `true` if so, otherwise `false`
	 */
	(): this is Err<V, E>;

	/**
	 * Is the result a narrowed error?
	 *
	 * @param predicate Predicate to narrow the error type
	 * @returns `true` if so, otherwise `false`
	 */
	<Narrowed extends E>(predicate: (error: E) => error is Narrowed): this is Err<V, Narrowed>;

	/**
	 * Is the result an error based on the given predicate
	 *
	 * @param predicate Predicate to check the error
	 * @returns `true` if so, otherwise `false`
	 */
	(predicate: (error: E) => boolean): this is Err<V, E> & CheckedResult;
}

interface IsOk<V, E> {
	/**
	 * Is the result an ok result?
	 *
	 * @returns `true` if so, otherwise `false`
	 */
	(): this is Ok<V, E>;

	/**
	 * Is the result an ok result based on the given predicate
	 *
	 * @param predicate Predicate to narrow the value type
	 * @returns `true` if so, otherwise `false`
	 */
	<Narrowed extends V>(predicate: (value: V) => value is Narrowed): this is Ok<Narrowed, E>;

	/**
	 * Is the result an ok result based on the given predicate
	 *
	 * @param predicate Predicate to check the value
	 * @returns `true` if so, otherwise `false`
	 */
	(predicate: (value: V) => boolean): this is Ok<V, E> & CheckedResult;
}

type Matchers<V, E> = {
	/**
	 * Match the result with handlers for ok and error
	 *
	 * _`async`-prefixed callbacks run when awaited, others immediately_
	 *
	 * @param ok Callback for the ok result
	 * @param error Callback for the error result
	 * @returns Matched result
	 */
	<Next, Nope>(ok: (value: V) => Next, error: (error: E) => Nope): Next | Nope;

	/**
	 * Match the result with handlers for ok and error
	 *
	 * _`async`-prefixed callbacks run when awaited, others immediately_
	 *
	 * @param matchers Match callbacks
	 * @returns Matched result
	 */
	<Matcher extends ResultMatch<V, E>>(
		matchers: Matcher & ResultMatchStrict<Matcher, E>,
	): ResultMatched<Matcher>;
};

/**
 * A successful result
 */
export type Ok<V, E = never> = {
	[RESULT_SYMBOL]: typeof RESULT_NAME_OK;

	/**
	 * Result is ok
	 */
	readonly ok: true;

	/**
	 * Ok value
	 */
	readonly value: V;

	/**
	 * Get the next result based on the current value
	 *
	 * _Lazy Promises and `async`-prefixed callbacks run when awaited, other callbacks immediately_
	 *
	 * @param next Next result value, or a callback that returns it
	 * @returns Next result
	 */
	and<Next>(next: ((value: V) => Next) | Next): OkAnd<SplitPromise<Next>, E>;

	/**
	 * Clone the result
	 *
	 * @returns New result with the same value or error
	 */
	clone(): Ok<V, E>;

	isError: IsError<V, E>;

	isOk: IsOk<V, E>;

	/**
	 * Map the result into another result
	 *
	 * _`async`-prefixed callbacks run when awaited, others immediately_
	 *
	 * @param mapper Mapping callback for the value
	 * @returns Mapped result
	 */
	map<Mapped>(mapper: (value: V) => Mapped): OkMapped<SplitPromise<Mapped>, E>;

	/**
	 * Map the result into another result
	 *
	 * _The value is returned unchanged_
	 *
	 * @param mapper Mapping callback for the error
	 * @returns Same ok result
	 */
	mapError<Mapped>(mapper: (error: E) => Mapped): Ok<V, Awaited<Mapped>>;

	match: Matchers<V, E>;

	/**
	 * Get a new result based on the current error
	 *
	 * _The value is returned unchanged_
	 *
	 * @param next Value to return as result, or a callback that returns it
	 * @returns Same ok result
	 */
	or<Next>(next: ((error: E) => Next) | Next): Ok<V, E>;

	/**
	 * Run a callback for the result, without changing it
	 *
	 * - _The callback for the error result is ignored_
	 * - _The callback for the ok result runs immediately, even if `async`-prefixed_
	 *
	 * @param ok Callback for the ok result
	 * @param error Callback for the error result
	 * @returns Same ok result
	 */
	tap<Next, Nope>(ok: (value: V) => Next, error?: (error: E) => Nope): Tapped<Next, Ok<V, E>>;

	/**
	 * Run a callback for the error, without changing the result
	 *
	 * _The callback is ignored_
	 *
	 * @param callback Callback for the error
	 * @returns Same ok result
	 */
	tapError<Nope>(callback: (error: E) => Nope): Ok<V, E>;

	/**
	 * Get the _JSON_ representation of the result
	 *
	 * @returns _JSON_ representation
	 */
	toJSON(): OkLike<V | null>;

	/**
	 * Unwrap the ok result, returning its value
	 *
	 * _Any fallback is ignored_
	 *
	 * @param next Fallback value for the error, or a callback that returns it
	 * @returns Ok value
	 */
	unwrap<Next = never>(next?: ((error: E) => Next) | Next): V;

	/**
	 * Iterator for the result
	 */
	[Symbol.iterator](): Generator<Err<never, E>, V, unknown>;

	/**
	 * Asynchronous iterator for the result
	 */
	[Symbol.asyncIterator](): AsyncGenerator<Err<never, E>, Awaited<V>, unknown>;
} & OkLike<V>;

type OkAnd<Split, E> =
	Split extends Promise<infer P>
		? Promise<OkAndResult<P, E>>
		: Split extends [infer Next]
			? OkAndResult<Next, E>
			: never;

type OkAndResult<Next, E> = [Next] extends [never]
	? Ok<never, E>
	: [Next] extends [Result<infer NV, infer NE>]
		? Result<NV, E | NE>
		: Ok<Next, E>;

/**
 * An ok-like result
 */
export type OkLike<V> = {
	/**
	 * Result is ok
	 */
	readonly ok: true;
	/**
	 * Ok value
	 */
	readonly value: V;
};

type OkMapped<Split, E> =
	Split extends Promise<infer P> ? Promise<Ok<P, E>> : Split extends [infer M] ? Ok<M, E> : never;

/**
 * An unknown result
 */
export type Result<V, E = Error> = Err<V, E> | Ok<V, E>;

/**
 * A result-like value
 */
export type ResultLike<V, E = Error> = ErrLike<E> | OkLike<V>;

/**
 * Match callbacks for a result
 */
export type ResultMatch<V, E = Error, Next = unknown, Nope = unknown> = {
	/**
	 * Callback for error result
	 *
	 * @param error Error value
	 * @returns Value to return
	 */
	error(error: E): Nope;
	/**
	 * Callback for ok result
	 *
	 * @param value Ok value
	 * @returns Value to return
	 */
	ok(value: V): Next;
} & {
	[Tag in TaggedErrorTag<E>]?: (error: Extract<E, {readonly tag: Tag}>) => Nope;
};

/**
 * Get the returned value for a set of match callbacks
 */
export type ResultMatched<Matcher> = {
	[Key in keyof Matcher]-?: NonNullable<Matcher[Key]> extends (...args: any[]) => infer Returned
		? Returned
		: never;
}[keyof Matcher];

/**
 * Disallow callbacks that are neither `error`, `ok`, nor a tag in `E`
 */
export type ResultMatchStrict<Matcher, E> = [
	Exclude<keyof Matcher, TaggedErrorTag<E> | 'error' | 'ok'>,
] extends [never]
	? unknown
	: {[Key in Exclude<keyof Matcher, TaggedErrorTag<E> | 'error' | 'ok'>]: never};

/**
 * Split a returned value into its plain part, wrapped in a tuple, and its promised part
 *
 * _(The tuple keeps unions like `boolean` whole when distributing over the parts; `any` may be either, so it's both)_
 */
type SplitPromise<Value> = [Value] extends [never]
	? [never]
	: 0 extends 1 & Value
		? Promise<Value> | [Value]
		: | ([Exclude<Value, Promise<unknown>>] extends [never]
					? never
					: [Exclude<Value, Promise<unknown>>])
			| ([Extract<Value, Promise<unknown>>] extends [never]
					? never
					: [Extract<Value, Promise<unknown>>] extends [Promise<infer P>]
						? Promise<P>
						: never);

/**
 * A tagged error with a specific tag and properties
 */
export type TaggedError<Tag extends string, Properties extends PlainObject> = Error & {
	/**
	 * Error tag
	 */
	get tag(): Tag;
	/**
	 * Get the JSON representation of the tagged error
	 *
	 * @returns JSON representation
	 */
	toJSON(): TaggedErrorJSON<Tag, Properties>;
} & Readonly<Properties>;

/**
 * The generic class wrapper for a tagged error
 */
export type TaggedErrorClass<Tag extends string> = {
	new <Properties extends PlainObject & TaggedReservedKeys = {}>(
		...args: keyof Properties extends never
			? [properties?: TaggedErrorProperties]
			: {} extends Properties
				? [properties?: TaggedErrorProperties & Properties]
				: [properties: TaggedErrorProperties & Properties]
	): TaggedError<Tag, Properties>;
};

type TaggedErrorJSON<Tag extends string, Properties extends PlainObject> = {
	cause: unknown;
	message: string;
	name: string;
	tag: Tag;
} & Properties;

type TaggedErrorProperties = Partial<Pick<ErrorJson, 'cause' | 'message'>>;

type TaggedReservedKeys = {
	name?: never;
	stack?: never;
	tag?: never;
	toJSON?: never;
};

export type TaggedErrorTag<E> =
	E extends TaggedError<infer Tag extends string, {}>
		? string extends Tag
			? never
			: Exclude<Tag, 'error' | 'ok'>
		: never;

export type Tapped<Returned, Original> = [Returned] extends [never]
	? Original
	: Returned extends Promise<unknown>
		? Promise<Original>
		: Original;

/**
 * Unwrap all known errors from a value _(always includes `Error`, as anything may be thrown)_
 */
export type UnwrapError<Original> =
	| Error
	| (Original extends GenericCallback
			? UnwrapReturnedError<ReturnType<Original>>
			: UnwrapReturnedError<Original>);

/**
 * Unwrap a result value
 */
type UnwrapResult<Original extends Result<unknown, unknown>> =
	Original extends Ok<infer V, unknown> ? V : never;

/**
 * Unwrap any value
 */
export type UnwrapValue<Original> = Original extends GenericCallback
	? UnwrapReturned<ReturnType<Original>>
	: UnwrapReturned<Original>;

/**
 * Unwrap a returned value, resolving promises and results
 */
type UnwrapReturned<Original> =
	Original extends Result<unknown, unknown>
		? UnwrapResult<Original>
		: Original extends Promise<infer V>
			? UnwrapReturned<Awaited<V>>
			: Original;

/**
 * Unwrap the error of a returned value, resolving promises and results _(ignoring `any`)_
 */
type UnwrapReturnedError<Original> = 0 extends Original & 1
	? never
	: Original extends Err<infer _, infer E>
		? E
		: Original extends Promise<infer V>
			? UnwrapReturnedError<Awaited<V>>
			: never;

// #endregion

// #region Variables

export const RESULT_ERROR_PROPERTY = 'error';

export const RESULT_MESSAGE_ATTEMPT =
	'`attempt` expected a promise or a function that returns a value';

export const RESULT_MESSAGE_COLLECT_ITEM = '`collect` expected a result for each item';

export const RESULT_MESSAGE_COLLECT_ITEMS = '`collect` expected an array or an object of results';

export const RESULT_MESSAGE_MATCH_ERROR = '`match` expected an Error callback';

export const RESULT_MESSAGE_MATCH_OK = '`match` expected an Ok callback';

export const RESULT_MESSAGE_MATCH_RESULT =
	'`match` expected a Result or a function that returns a Result';

export const RESULT_MESSAGE_PROMISE = `'toPromise' expected to receive a Result`;

export const RESULT_MESSAGE_TAGGED_PROPERTIES_KEY =
	"`taggedError` received invalid key '<>' for a property";

export const RESULT_MESSAGE_TAGGED_PROPERTIES_OBJECT =
	'`taggedError` expected a plain object for properties';

export const RESULT_MESSAGE_TAGGED_TAG_INVALID = "`taggedError` received invalid tag '<>'";

export const RESULT_MESSAGE_TAGGED_TAG_TYPE = '`taggedError` expected a string tag';

export const RESULT_MESSAGE_TAP = '`tap` expected a Result';

export const RESULT_MESSAGE_TAP_ERROR = '`tapError` expected a Result';

export const RESULT_MESSAGE_TEMPLATE = '<>';

export const RESULT_MESSAGE_UNWRAP =
	'`unwrap` expected an Ok result, fallback callback, or fallback value';

export const RESULT_NAME_ERR = 'error';

export const RESULT_NAME_OK = 'ok';

export const RESULT_NAME_TAGGED = 'tagged';

export const RESULT_NAMES_VALUE: Set<string> = new Set([RESULT_NAME_ERR, RESULT_NAME_OK]);

export const RESULT_OK_PROPERTY = 'value';

export const RESULT_SYMBOL: unique symbol = Symbol('result');

export const RESULT_TAGGED_RESERVED_KEYS: Set<string> = new Set([
	PROPERTY_PROTO,
	'name',
	'stack',
	'tag',
	'toJSON',
]);

export const RESULT_TAGGED_RESERVED_TAGS: Set<string> = new Set([RESULT_NAME_ERR, RESULT_NAME_OK]);

// #endregion
