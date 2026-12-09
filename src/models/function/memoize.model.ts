import type {SizedMap} from '../../internal/sized/map';
import type {GenericCallback} from '../misc.model';

// #region Types

export type InternalMemoized = {
	[MEMOIZED_SYMBOL]: MemoizedState;
} & Memoized<GenericCallback>;

/**
 * A _Memoized_ function instance, caching and retrieving results based on the its parameters _(or a custom cache key)_
 */
export type Memoized<Callback extends GenericCallback> = {
	/**
	 * Maximum cache size
	 *
	 * @returns Maximum cache size
	 */
	get maximum(): number;

	/**
	 * Current cache size
	 *
	 * @returns Current cache size
	 */
	get size(): number;

	/**
	 * Clear the cache
	 */
	clear(): void;

	/**
	 * Delete a result from the cache
	 *
	 * @param parameters Parameters for result
	 * @returns `true` if the key existed and was removed, otherwise `false`
	 */
	delete(...parameters: Parameters<Callback>): boolean;

	/**
	 * Get a result from the cache
	 *
	 * @param parameters Parameters for result
	 * @returns Cached result or `undefined` if it does not exist
	 */
	get(...parameters: Parameters<Callback>): ReturnType<Callback> | undefined;

	/**
	 * Does the result exist?
	 *
	 * @param parameters Parameters for result
	 * @returns `true` if the result exists, otherwise `false`
	 */
	has(...parameters: Parameters<Callback>): boolean;

	/**
	 * Run the callback with the provided parameters
	 *
	 * @param parameters Parameters to pass to the callback
	 * @returns Cached or computed _(then cached)_ result
	 */
	run(...parameters: Parameters<Callback>): ReturnType<Callback>;
};

/**
 * Options for a _Memoized_ function
 */
export type MemoizedOptions<Callback extends GenericCallback> = {
	/**
	 * Callback for getting a cache key for the provided parameters
	 */
	cacheKey?: (...parameters: Parameters<Callback>) => unknown;
	/**
	 * Size of the cache
	 */
	cacheSize?: number;
};

export type MemoizedState = {
	cache: SizedMap<unknown, unknown>;
	getter: GenericCallback;
	options: MemoizedStateOptions;
	symbols: Map<symbol, number>;
};

export type MemoizedStateOptions = {
	cacheKey?: GenericCallback;
	cacheSize: number;
};

// #endregion

// #region Variables

export const MEMOIZED_CACHE_SIZE_DEFAULT = 1024;

export const MEMOIZED_MESSAGE_CALLBACK = 'Memoized requires a callback function';

export const MEMOIZED_MESSAGE_PROMISE = `Synchronous 'memoize' received a promise; if the callback is asynchronous, prefix it with 'async'`;

export const MEMOIZED_KEY_PREFIX_BOOLEAN_FALSE = 'f';

export const MEMOIZED_KEY_PREFIX_BOOLEAN_TRUE = 't';

export const MEMOIZED_KEY_PREFIX_UNDEFINED = 'u';

export const MEMOIZED_KEY_SEPARATOR = '_';

export const MEMOIZED_SYMBOL: unique symbol = Symbol('memoized');

// #endregion
