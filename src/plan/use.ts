import {
	isAsyncFunction,
	isAsyncGenerator,
	isAsyncGeneratorFunction,
	isGenerator,
	isPlainObject,
	isThenable,
} from '../internal/is';
import {getGenerator} from '../internal/plan';
import {discardThenable} from '../internal/promise/misc';
import {isError, isOk} from '../internal/result/is';
import {getTaggedHandler} from '../internal/result/tagged';
import {
	PLAN_MESSAGE_USE_NESTED_FN,
	PLAN_MESSAGE_USE_SYNC_ASYNC,
	PLAN_STEP_ASYNC,
	PLAN_STEP_SYNC,
	PLAN_SYMBOL_BASE,
	PLAN_SYMBOL_SIGNAL,
	type AsyncStep,
	type AsyncStepValue,
	type AsyncStepYielded,
	type GenericPlanItem,
	type InternalAsyncStep,
	type InternalStep,
	type InvalidAsyncStepValue,
	type InvalidStepValue,
	type PlanErrorValues,
	type RecoveredAsyncStep,
	type RecoveredStep,
	type RecoveryHandlers,
	type RecoveryHandlersStrict,
	type Step,
	type StepValue,
	type StepYielded,
} from '../models/plan.model';
import {isAsyncFailure, isAsyncPlan, isAsyncStep, isAsyncSuccess} from './is';
import {fail} from './misc';

// #region Instances

function AsyncStep(this: InternalAsyncStep, generator: () => AsyncGenerator): void {
	this[PLAN_SYMBOL_BASE] = {
		generator,
		type: PLAN_STEP_ASYNC,
	};
}

AsyncStep.prototype[Symbol.asyncIterator] = getGenerator;

function Step(this: InternalStep, generator: () => Generator): void {
	this[PLAN_SYMBOL_BASE] = {
		generator,
		type: PLAN_STEP_SYNC,
	};
}

Step.prototype[Symbol.iterator] = getGenerator;

// #endregion

// #region Functions

function getAsyncRecovery(
	generator: () => AsyncGenerator,
	handlers: unknown,
): () => AsyncGenerator {
	if (!isPlainObject(handlers)) {
		return generator;
	}

	return async function* (): any {
		try {
			return yield* generator();
		} catch (error: unknown) {
			const handler = getTaggedHandler(error, handlers);

			if (handler == null) {
				throw error;
			}

			return yield* use(async () => handler(error));
		}
	};
}

function getAsyncUseStep(value: unknown): () => AsyncGenerator {
	return async function* (): any {
		let actual = value;

		if (typeof actual === 'function') {
			actual = actual();
		}

		actual = await actual;

		if (typeof actual === 'function') {
			throw new TypeError(PLAN_MESSAGE_USE_NESTED_FN);
		}

		if (typeof actual === 'object' && actual !== null && PLAN_SYMBOL_BASE in actual) {
			const planned = actual as GenericPlanItem;

			return yield* planned;
		}

		if (isAsyncGenerator(actual) || isGenerator(actual)) {
			return yield* actual;
		}

		if (isError(actual)) {
			yield* fail(actual.error);

			return;
		}

		if (isOk(actual)) {
			return actual.value;
		}

		if (actual instanceof Error) {
			yield* fail(actual);

			return;
		}

		return actual;
	};
}

function getRecovery(generator: () => Generator, handlers: unknown): () => Generator {
	if (!isPlainObject(handlers)) {
		return generator;
	}

	return function* (): any {
		try {
			return yield* generator();
		} catch (error: unknown) {
			const handler = getTaggedHandler(error, handlers);

			if (handler == null) {
				throw error;
			}

			return yield* use(() => handler(error));
		}
	};
}

function getUseStep(value: unknown): () => Generator {
	return function* (): any {
		let actual = value;

		if (typeof actual === 'function') {
			actual = actual();

			validateUseInput(actual, true);
		}

		if (typeof actual === 'object' && actual !== null && PLAN_SYMBOL_BASE in actual) {
			const planned = actual as GenericPlanItem;

			return yield* planned;
		}

		if (isGenerator(actual)) {
			return yield* actual;
		}

		if (isError(actual)) {
			yield* fail(actual.error);

			return;
		}

		if (isOk(actual)) {
			return actual.value;
		}

		if (actual instanceof Error) {
			yield* fail(actual);

			return;
		}

		return actual;
	};
}

function isAsynchronousInput(value: unknown): boolean {
	return (
		isAsyncFunction(value) ||
		isThenable(value) ||
		isAsyncFailure(value) ||
		isAsyncGenerator(value) ||
		isAsyncGeneratorFunction(value) ||
		isAsyncPlan(value) ||
		isAsyncStep(value) ||
		isAsyncSuccess(value)
	);
}

/**
 * Create an asynchronous step from a callback
 *
 * @param callback Callback for value
 * @returns Asynchronous step
 */
export function use<Value>(
	callback: () => Value & AsyncStepValue<Value>,
): [Value] extends [never] ? Step<never> : AsyncStep<Awaited<Value>>;

/**
 * Create an asynchronous step from a value
 *
 * @param value Value
 * @returns Asynchronous step
 */
export function use<Value>(value: Value & AsyncStepValue<Value>): AsyncStep<Awaited<Value>>;

/**
 * Create a step from a callback
 *
 * @param callback Callback
 * @returns Step
 * @throws Error If the input is invalid
 */
export function use<Value>(callback: () => Value & StepValue<Value>): Step<Value>;

/**
 * Create a step from a value
 *
 * @param value Value
 * @returns Step
 * @throws Error If the input is invalid
 */
export function use<Value>(value: Value & StepValue<Value>): Step<Value>;

/**
 * Create an asynchronous step from a callback, recovering from tagged errors
 *
 * _Returned values from handlers are used in place of the errors_
 *
 * @param callback Callback for value
 * @param recovery Handlers for tagged errors
 * @returns Asynchronous step
 */
export function use<
	Value,
	Recovery extends RecoveryHandlers<PlanErrorValues<AsyncStepYielded<Value>>>,
>(
	callback: () => Value & AsyncStepValue<Value>,
	recovery: Recovery &
		RecoveryHandlersStrict<
			Recovery,
			PlanErrorValues<AsyncStepYielded<Value>>,
			InvalidAsyncStepValue
		>,
): RecoveredAsyncStep<Value, Recovery>;

/**
 * Create an asynchronous step from a value, recovering from tagged errors
 *
 * _Returned values from handlers are used in place of the errors_
 *
 * @param value Value
 * @param recovery Handlers for tagged errors
 * @returns Asynchronous step
 */
export function use<
	Value,
	Recovery extends RecoveryHandlers<PlanErrorValues<AsyncStepYielded<Value>>>,
>(
	value: Value & AsyncStepValue<Value>,
	recovery: Recovery &
		RecoveryHandlersStrict<
			Recovery,
			PlanErrorValues<AsyncStepYielded<Value>>,
			InvalidAsyncStepValue
		>,
): RecoveredAsyncStep<Value, Recovery>;

/**
 * Create a step from a callback, recovering from tagged errors
 *
 * _Returned values from handlers are used in place of the errors_
 *
 * @param callback Callback
 * @param recovery Handlers for tagged errors
 * @returns Step
 * @throws Error If the input is invalid
 */
export function use<Value, Recovery extends RecoveryHandlers<PlanErrorValues<StepYielded<Value>>>>(
	callback: () => Value & StepValue<Value>,
	recovery: Recovery &
		RecoveryHandlersStrict<Recovery, PlanErrorValues<StepYielded<Value>>, InvalidStepValue>,
): RecoveredStep<Value, Recovery>;

/**
 * Create a step from a value, recovering from tagged errors
 *
 * _Returned values from handlers are used in place of the errors_
 *
 * @param value Value
 * @param recovery Handlers for tagged errors
 * @returns Step
 * @throws Error If the input is invalid
 */
export function use<Value, Recovery extends RecoveryHandlers<PlanErrorValues<StepYielded<Value>>>>(
	value: Value & StepValue<Value>,
	recovery: Recovery &
		RecoveryHandlersStrict<Recovery, PlanErrorValues<StepYielded<Value>>, InvalidStepValue>,
): RecoveredStep<Value, Recovery>;

export function use(value: unknown, recovery?: unknown): unknown {
	if (isAsynchronousInput(value)) {
		// @ts-expect-error Using old school function constructor, so all good, no worries :-)
		return new AsyncStep(getAsyncRecovery(getAsyncUseStep(value), recovery));
	}

	validateUseInput(value, false);

	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Step(getRecovery(getUseStep(value), recovery));
}

/**
 * Create an asynchronous step for getting the abort signal of the current run
 *
 * _The signal is `undefined` if the run was started without one_
 *
 * @returns Asynchronous step
 */
export function useSignal(): AsyncStep<AbortSignal | undefined> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new AsyncStep(async function* () {
		return yield PLAN_SYMBOL_SIGNAL;
	});
}

function validateUseInput(value: unknown, resolved: boolean): void {
	if (isAsynchronousInput(value)) {
		if (isThenable(value)) {
			discardThenable(value);
		}

		throw new Error(PLAN_MESSAGE_USE_SYNC_ASYNC);
	}

	if (resolved && typeof value === 'function') {
		throw new Error(PLAN_MESSAGE_USE_NESTED_FN);
	}
}

// #endregion

// #region Namespace

export declare namespace use {
	export var signal: typeof useSignal;
}

// #endregion

// #region Initialization

use.signal = useSignal;

// #endregion
