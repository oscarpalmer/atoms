import {getNumberOrDefault} from '../internal/defaults';
import {isPlainObject} from '../internal/is';
import {error, ok} from '../internal/result/value';
import type {PlainObject, RequiredKeys} from '../models/misc.model';
import {
	PROMISE_STRATEGY_ALL,
	PROMISE_STRATEGY_DEFAULT,
	PROMISE_TYPE_FULFILLED,
	PROMISE_TYPE_REJECTED,
	type FulfilledPromise,
	type PromiseOptions,
	type PromisesOptions,
	type PromiseStrategy,
	type PromisesValue,
	type RejectedPromise,
} from '../models/promise.model';

// #region Functions

export function createPromiseOptions(input: unknown): RequiredKeys<PromiseOptions, 'time'> {
	if (typeof input === 'number') {
		return {
			time: getNumberOrDefault(input, 0),
		};
	}

	if (input instanceof AbortSignal) {
		return {signal: input, time: 0};
	}

	const options = isPlainObject(input) ? input : {};

	return {
		signal: options.signal instanceof AbortSignal ? options.signal : undefined,
		time: getNumberOrDefault(options.time, 0),
	};
}

export function createPromisesOptions(
	input: unknown,
): RequiredKeys<PromisesOptions, 'concurrency' | 'strategy'> {
	if (typeof input === 'string') {
		return {
			concurrency: Number.POSITIVE_INFINITY,
			strategy: getStrategyOrDefault(input),
		};
	}

	if (input instanceof AbortSignal) {
		return {
			concurrency: Number.POSITIVE_INFINITY,
			signal: input,
			strategy: PROMISE_STRATEGY_DEFAULT,
		};
	}

	const options = isPlainObject(input) ? input : {};

	return {
		concurrency: getNumberOrDefault(options.concurrency, Number.POSITIVE_INFINITY, 1),
		signal: options.signal instanceof AbortSignal ? options.signal : undefined,
		strategy: getStrategyOrDefault(options.strategy),
	};
}

export function getResultsFromPromises(
	promised: Array<PromisesValue<unknown>> | Record<string, PromisesValue<unknown>>,
): unknown {
	const isArray = Array.isArray(promised);

	const entries = isArray
		? promised.map((value, index) => [index, value] as const)
		: Object.entries(promised);

	const {length} = entries;

	const results = isArray ? [] : {};

	for (let index = 0; index < length; index += 1) {
		const [key, value] = entries[index];

		(results as PlainObject)[key] = isFulfilled(value) ? ok(value.value) : error(value.reason);
	}

	return results;
}

export function getStrategyOrDefault(value: unknown): PromiseStrategy {
	return typeof value === 'string' && PROMISE_STRATEGY_ALL.has(value)
		? (value as PromiseStrategy)
		: PROMISE_STRATEGY_DEFAULT;
}

/**
 * Is the value a fulfilled Promise result?
 *
 * @param value Value to check
 * @returns `true` if the value is a fulfilled Promise result, otherwise `false`
 */
export function isFulfilled<Value>(value: unknown): value is FulfilledPromise<Value> {
	return isPromiseResult(value, PROMISE_TYPE_FULFILLED);
}

function isPromiseResult(value: unknown, type: string): boolean {
	return isPlainObject(value) && 'status' in value && value.status === type;
}

/**
 * Is the value a rejected Promise result?
 *
 * @param value Value to check
 * @returns `true` if the value is a rejected Promise result, otherwise `false`
 */
export function isRejected(value: unknown): value is RejectedPromise {
	return isPromiseResult(value, PROMISE_TYPE_REJECTED);
}

// #endregion
