import {
	type InternalMemoized,
	MEMOIZED_CACHE_SIZE_DEFAULT,
	MEMOIZED_KEY_PREFIX_BOOLEAN_FALSE,
	MEMOIZED_KEY_PREFIX_BOOLEAN_TRUE,
	MEMOIZED_KEY_PREFIX_UNDEFINED,
	MEMOIZED_KEY_SEPARATOR,
	MEMOIZED_MESSAGE_CALLBACK,
	MEMOIZED_MESSAGE_PROMISE,
	MEMOIZED_SYMBOL,
	type Memoized,
	type MemoizedOptions,
	type MemoizedState,
	type MemoizedStateOptions,
} from '../../models/function/memoize.model';
import type {
	GenericAsyncCallback,
	GenericCallback,
	GenericSyncCallback,
} from '../../models/misc.model';
import {getNumberOrDefault} from '../defaults';
import {isAsyncFunction, isPlainObject, isThenable} from '../is';
import {swallowThenable} from '../promise';
import {SizedMap} from '../sized/map';
import {noop} from './misc';

// #region Instances

function Memoized(
	this: InternalMemoized,
	callback: GenericCallback,
	options: MemoizedStateOptions,
): void {
	this[MEMOIZED_SYMBOL] = {
		options,
		cache: new SizedMap(options.cacheSize),
		getter: noop,
		symbols: new Map(),
	};

	this[MEMOIZED_SYMBOL].getter = isAsyncFunction(callback)
		? createAsynchronousGetter(this[MEMOIZED_SYMBOL], callback)
		: createSynchronousGetter(this[MEMOIZED_SYMBOL], callback);
}

Memoized.prototype.clear = clearMemoized;
Memoized.prototype.delete = deleteMemoizedValue;
Memoized.prototype.get = getMemoizedValue;
Memoized.prototype.has = hasMemoizedValue;
Memoized.prototype.run = runMemoized;

Object.defineProperties(Memoized.prototype, {
	maximum: {
		enumerable: true,
		get: getMemoizedMaximum,
	},
	size: {
		enumerable: true,
		get: getMemoizedSize,
	},
});

// #endregion

// #region Functions

function clearMemoized(this: InternalMemoized): void {
	const state = this[MEMOIZED_SYMBOL];

	state.cache.clear();

	// Symbol identifiers are held strongly, so they're released along with the cache
	state.symbols.clear();
}

function deleteMemoizedValue(this: InternalMemoized, ...parameters: unknown[]): boolean {
	const state = this[MEMOIZED_SYMBOL];

	return state.cache.delete(getKey(state, parameters));
}

function createAsynchronousGetter(
	state: MemoizedState,
	callback: GenericAsyncCallback,
): GenericAsyncCallback {
	return async (...parameters: unknown[]) => {
		const key = getKey(state, parameters);

		if (state.cache.has(key)) {
			return state.cache.get(key);
		}

		const promise = callback(...parameters);

		state.cache.set(key, promise);

		// Evict on rejection, so failures are not sticky (and only if the entry is still this promise)
		promise.then(noop, () => {
			if (state.cache.get(key) === promise) {
				state.cache.delete(key);
			}
		});

		return promise;
	};
}

function createSynchronousGetter(
	state: MemoizedState,
	callback: GenericCallback,
): GenericSyncCallback {
	return (...parameters: unknown[]) => {
		const key = getKey(state, parameters);

		if (state.cache.has(key)) {
			return state.cache.get(key);
		}

		const value = callback(...parameters);

		if (isThenable(value)) {
			swallowThenable(value);

			throw new Error(MEMOIZED_MESSAGE_PROMISE);
		}

		state.cache.set(key, value);

		return value;
	};
}

function createMemoizationOptions<Callback extends GenericCallback>(
	input?: MemoizedOptions<Callback>,
): MemoizedStateOptions {
	const {cacheKey, cacheSize} = isPlainObject(input) ? input : {};

	return {
		cacheKey: typeof cacheKey === 'function' ? cacheKey : undefined,
		cacheSize: getNumberOrDefault(cacheSize, MEMOIZED_CACHE_SIZE_DEFAULT),
	};
}

function getIdentifier(
	store: Map<symbol, number> | WeakMap<WeakKey, number>,
	value: unknown,
): number {
	let identifier = store.get(value as never);

	if (identifier == null) {
		identifierCount += 1;

		identifier = identifierCount;

		store.set(value as never, identifier);
	}

	return identifier;
}

function getKey(state: MemoizedState, parameters: unknown[]): unknown {
	const key = state.options.cacheKey?.(...parameters);

	if (key != null) {
		return key;
	}

	if (parameters.length !== 1) {
		return parameters.map(parameter => getKeyPart(state, parameter)).join(MEMOIZED_KEY_SEPARATOR);
	}

	const [parameter] = parameters;

	// Strings are encoded, so they can't collide with joined keys for other parameter counts
	return typeof parameter === 'string' ? getKeyPart(state, parameter) : parameter;
}

function getKeyPart(state: MemoizedState, value: unknown): string {
	switch (typeof value) {
		case 'bigint':
			return `b${value}`;

		case 'boolean':
			return value ? MEMOIZED_KEY_PREFIX_BOOLEAN_TRUE : MEMOIZED_KEY_PREFIX_BOOLEAN_FALSE;

		case 'number':
			return `n${value}`;

		case 'string':
			return `s${value.length}:${value}`;

		case 'symbol':
			return `y${getIdentifier(state.symbols, value)}`;

		case 'undefined':
			return MEMOIZED_KEY_PREFIX_UNDEFINED;

		default:
			return value === null ? 'l' : `o${getIdentifier(objectIdentifiers, value)}`;
	}
}

function getMemoizedMaximum(this: InternalMemoized): number {
	return this[MEMOIZED_SYMBOL].cache.maximum;
}

function getMemoizedSize(this: InternalMemoized): number {
	return this[MEMOIZED_SYMBOL].cache.size;
}

function getMemoizedValue(this: InternalMemoized, ...parameters: unknown[]): unknown {
	const state = this[MEMOIZED_SYMBOL];

	return state.cache.get(getKey(state, parameters));
}

function hasMemoizedValue(this: InternalMemoized, ...parameters: unknown[]): boolean {
	const state = this[MEMOIZED_SYMBOL];

	return state.cache.has(getKey(state, parameters));
}

/**
 * Memoize a function, caching and retrieving results based on the first parameter
 *
 * @param callback Callback to memoize
 * @param options Memoization options
 * @returns _Memoized_ instance
 */
export function memoize<Callback extends GenericCallback>(
	callback: Callback,
	options?: MemoizedOptions<Callback>,
): Memoized<Callback> {
	if (typeof callback !== 'function') {
		throw new TypeError(MEMOIZED_MESSAGE_CALLBACK);
	}

	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Memoized(callback, createMemoizationOptions(options));
}

function runMemoized(this: InternalMemoized, ...parameters: Parameters<GenericCallback>): unknown {
	return this[MEMOIZED_SYMBOL].getter(...parameters);
}

// #endregion

// #region Variables

const objectIdentifiers = new WeakMap<WeakKey, number>();

let identifierCount = 0;

// #endregion

// #region Exports

export type {Memoized, MemoizedOptions};

// #endregion
