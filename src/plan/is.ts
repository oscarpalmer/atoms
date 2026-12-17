import type {PlainObject} from '../models/misc.model';
import {
	PLAN_FAILURE_ASYNC,
	PLAN_FAILURE_SYNC,
	PLAN_STEP_ASYNC,
	PLAN_STEP_SYNC,
	PLAN_SUCCESS_ASYNC,
	PLAN_SUCCESS_SYNC,
	PLAN_SYMBOL_BASE,
	PLAN_TYPE_ASYNC,
	PLAN_TYPE_SYNC,
	type AsyncFailure,
	type AsyncPlan,
	type AsyncStep,
	type AsyncSuccess,
	type Failure,
	type Plan,
	type Step,
	type Success,
} from '../models/plan.model';

// #region Functions

/**
 * Is the value an asynchronous, immediately failing plan?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isAsyncFailure<Value = unknown>(value: unknown): value is AsyncFailure<Value> {
	return isPlanInstance(PLAN_FAILURE_ASYNC, value);
}

/**
 * Is the value an asynchronous plan?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isAsyncPlan<
	Yielded = unknown,
	Returned = unknown,
	Parameters extends unknown[] = unknown[],
>(value: unknown): value is AsyncPlan<Yielded, Returned, Parameters> {
	return isPlanInstance(PLAN_TYPE_ASYNC, value);
}

/**
 * Is the value an asynchronous step?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isAsyncStep<Value = unknown>(value: unknown): value is AsyncStep<Value> {
	return isPlanInstance(PLAN_STEP_ASYNC, value);
}

/**
 * Is the value an asynchronous, immediately successful plan?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isAsyncSuccess<Value = unknown>(value: unknown): value is AsyncSuccess<Value> {
	return isPlanInstance(PLAN_SUCCESS_ASYNC, value);
}

/**
 * Is the value an immediately failing plan?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isFailure<Value = unknown>(value: unknown): value is Failure<Value> {
	return isPlanInstance(PLAN_FAILURE_SYNC, value);
}

/**
 * Is the value a plan?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isPlan<
	Yielded = unknown,
	Returned = unknown,
	Parameters extends unknown[] = unknown[],
>(value: unknown): value is Plan<Yielded, Returned, Parameters> {
	return isPlanInstance(PLAN_TYPE_SYNC, value);
}

function isPlanInstance(type: string, value: unknown): boolean {
	return (
		typeof value === 'object' &&
		value !== null &&
		PLAN_SYMBOL_BASE in value &&
		((value as PlainObject)[PLAN_SYMBOL_BASE] as PlainObject).type === type
	);
}

/**
 * Is the value a step?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isStep<Value = unknown>(value: unknown): value is Step<Value> {
	return isPlanInstance(PLAN_STEP_SYNC, value);
}

/**
 * Is the value an immediately successful plan?
 *
 * @param value Value to check
 * @returns `true` if so, otherwise `false`
 */
export function isSuccess<Value = unknown>(value: unknown): value is Success<Value> {
	return isPlanInstance(PLAN_SUCCESS_SYNC, value);
}

// #endregion
