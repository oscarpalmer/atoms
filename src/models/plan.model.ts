import type {Err, Ok, Result, ResultMatched, TaggedErrorTag} from './result.model';

// #region Types

/**
 * An immediately failing asynchronous plan
 */
export type AsyncFailure<Value> = {
	/**
	 * Get the generator for the failed plan
	 *
	 * @returns Generator
	 */
	[Symbol.asyncIterator]: () => AsyncGenerator<Err<never, Value>, never>;
};

export type AsyncImmediateState = {
	generator: () => AsyncGenerator;
	type: typeof PLAN_FAILURE_ASYNC | typeof PLAN_SUCCESS_ASYNC;
};

/**
 * An asynchronous plan of execution that can yield intermediate results and eventually return a result
 */
export type AsyncPlan<Yielded, Returned, Parameters extends unknown[]> = {
	/**
	 * Get the asynchronous generator for the plan
	 *
	 * @returns Asynchronous generator
	 */
	[Symbol.asyncIterator]: (...parameters: Parameters) => AsyncGenerator<Yielded, Returned>;

	/**
	 * Attempt to run the plan to completion
	 *
	 * _Returns a promised {@link Result} instead of a raw value or throwing an error_
	 *
	 * @returns Attempted result
	 */
	attempt: Parameters extends [infer _, ...(infer _)[]]
		? (
				parameters: Parameters,
				signal?: AbortSignal,
			) => Promise<Result<PlannedOk<Returned>, PlannedError<Yielded, Returned>>>
		: (
				signal?: AbortSignal,
			) => Promise<Result<PlannedOk<Returned>, PlannedError<Yielded, Returned>>>;

	/**
	 * Run the plan to completion
	 *
	 * @throws {PlannedError<Yielded, Returned>}
	 * @returns Result
	 */
	run: Parameters extends [infer _, ...(infer _)[]]
		? (parameters: Parameters, signal?: AbortSignal) => Promise<PlannedReturned<Returned>>
		: (signal?: AbortSignal) => Promise<PlannedReturned<Returned>>;
};

/**
 * An immediately succeeding or failing asynchronous plan
 */
export type AsyncImmediate<Value, Error> = AsyncSuccess<Value> | AsyncFailure<Error>;

export type AsyncPlanState = {
	generator(...parameters: unknown[]): AsyncGenerator;
	type: typeof PLAN_TYPE_ASYNC;
};

/**
 * A single asynchronous step within a plan of execution
 */
export type AsyncStep<Input> = {
	/**
	 * Get the asynchronous generator for the step
	 *
	 * @returns Asynchronous generator
	 */
	[Symbol.asyncIterator]: () => AsyncGenerator<AsyncStepYielded<Input>, AsyncStepReturned<Input>>;
};

type AsyncStepReturned<Input> = AsyncStepReturnedItem<Awaited<Input>>;

type AsyncStepReturnedItem<Input> = Input extends {
	[Symbol.asyncIterator](): AsyncGenerator<infer _, infer Returned>;
}
	? Returned
	: StepReturned<Input>;

export type AsyncStepState = {
	generator: () => AsyncGenerator;
	type: typeof PLAN_STEP_ASYNC;
};

export type AsyncStepValue<Input> =
	Input extends Promise<infer Value>
		? [Value] extends [Result<infer _, infer __>]
			? Input
			: [Value] extends [SimpleAsyncPlan<Value>]
				? Input
				: [Extract<Value, InvalidAsyncStepValue>] extends [never]
					? Input
					: never
		: [Input] extends [Result<infer _, infer __>]
			? never
			: [Input] extends [{[Symbol.asyncIterator](): AsyncGenerator}]
				? Input
				: never;

export type AsyncStepYielded<Input> = AsyncStepYieldedItem<Awaited<Input>>;

type AsyncStepYieldedItem<Input> = Input extends {
	[Symbol.asyncIterator](): AsyncGenerator<infer Yielded>;
}
	? Yielded
	: StepYielded<Input>;

/**
 * An immediately successful asynchronous plan
 */
export type AsyncSuccess<Value> = {
	/**
	 * Get the generator for the successful plan
	 *
	 * @returns Generator
	 */
	[Symbol.asyncIterator]: () => AsyncGenerator<never, Value>;
};

/**
 * An immediately failing plan
 */
export type Failure<Value> = {
	/**
	 * Get the generator for the failed plan
	 *
	 * @returns Generator
	 */
	[Symbol.iterator]: () => Generator<Err<never, Value>, never>;
};

export type GenericPlanItem = {
	[PLAN_SYMBOL]: GenericPlanItemState;
	[Symbol.asyncIterator]: () => AsyncGenerator;
	[Symbol.iterator]: () => Generator;
};

export type GenericPlanItemState = {
	generator: () => AsyncGenerator | Generator;
	type: PlanType | ImmediateType | StepType;
};

/**
 * An immediately succeeding or failing plan
 */
export type Immediate<Value, Error> = Success<Value> | Failure<Error>;

export type ImmediateState = {
	generator: () => Generator;
	type: typeof PLAN_FAILURE_SYNC | typeof PLAN_SUCCESS_SYNC;
};

export type ImmediateType = 'asyncFailure' | 'asyncSuccess' | 'failure' | 'success';

export type InternalAsyncFailure = {
	[PLAN_SYMBOL]: AsyncImmediateState;
} & AsyncFailure<never>;

export type InternalAsyncPlan = {
	[PLAN_SYMBOL]: AsyncPlanState;
} & AsyncPlan<never, never, unknown[]>;

export type InternalAsyncStep = {
	[PLAN_SYMBOL]: AsyncStepState;
} & AsyncStep<never>;

export type InternalAsyncSuccess = {
	[PLAN_SYMBOL]: AsyncImmediateState;
} & AsyncSuccess<never>;

export type InternalFailure = {
	[PLAN_SYMBOL]: ImmediateState;
} & Failure<never>;

export type InternalPlan = {
	[PLAN_SYMBOL]: PlanState;
} & Plan<never, never, unknown[]>;

export type InternalSuccess = {
	[PLAN_SYMBOL]: ImmediateState;
} & Success<never>;

export type InternalStep = {
	[PLAN_SYMBOL]: StepState;
} & Step<never>;

export type InvalidAsyncStepValue = (...args: any[]) => unknown;

export type InvalidStepValue = ((...args: any[]) => unknown) | Promise<unknown>;

/**
 * A plan of execution that can yield intermediate results and eventually return a result
 */
export type Plan<Yielded, Returned, Parameters extends unknown[]> = {
	/**
	 * Get the generator for the plan
	 *
	 * @returns Generator
	 */
	[Symbol.iterator]: (...parameters: Parameters) => Generator<Yielded, Returned>;

	/**
	 * Attempt to run the plan to completion
	 *
	 * _Returns a {@link Result} instead of a raw value or throwing an error_
	 *
	 * @returns Attempted result
	 */

	attempt(...parameters: Parameters): Result<PlannedOk<Returned>, PlannedError<Yielded, Returned>>;
	/**
	 * Run the plan to completion
	 *
	 * @throws {PlannedError<Yielded, Returned>}
	 * @returns Result
	 */
	run(...parameters: Parameters): PlannedReturned<Returned>;
};

export type PlanState = {
	generator(...parameters: unknown[]): Generator;
	type: typeof PLAN_TYPE_SYNC;
};

/**
 * An error result of a plan execution _(always includes `Error`, as anything may be thrown)_
 */
export type PlannedError<Yielded, Returned> =
	| Error
	| PlanErrorValues<Returned>
	| PlanErrorValues<Yielded>;

export type PlanErrorValues<Original> = Original extends Error
	? Original
	: Original extends Err<infer _, infer E>
		? E
		: Original extends Failure<infer E>
			? E
			: never;

/**
 * An OK result of a plan execution
 */
export type PlannedOk<Returned> = Returned extends Error
	? never
	: Returned extends Err<infer _, infer _>
		? never
		: Returned extends Ok<infer Value>
			? Value
			: Returned;

/**
 * Returned result of a plan execution _(excluding errors, which are thrown)_
 */
export type PlannedReturned<Returned> = Returned extends Error
	? never
	: Returned extends Err<infer _, infer _>
		? never
		: Returned;

/**
 * An asynchronous step that recovers from tagged errors
 */
export type RecoveredAsyncStep<Input, Handlers> = AsyncStep<
	AsyncGenerator<
		| AsyncStepYielded<ResultMatched<Handlers>>
		| RecoveredYielded<AsyncStepYielded<Input>, RecoveredTag<Handlers>>,
		AsyncStepReturned<Input> | AsyncStepReturned<ResultMatched<Handlers>>
	>
>;

/**
 * A step that recovers from tagged errors
 */
export type RecoveredStep<Input, Handlers> = Step<
	Generator<
		| RecoveredYielded<StepYielded<Input>, RecoveredTag<Handlers>>
		| StepYielded<ResultMatched<Handlers>>,
		StepReturned<Input> | StepReturned<ResultMatched<Handlers>>
	>
>;

/**
 * Tags that are always recovered from _(ignoring optional handlers, as they may not exist)_
 */
type RecoveredTag<Handlers> = {
	[Tag in keyof Handlers]-?: undefined extends Handlers[Tag] ? never : Tag;
}[keyof Handlers];

/**
 * Yielded values, excluding any errors that are recovered from
 */
type RecoveredYielded<Yielded, Tag> = Yielded extends {readonly tag: Tag}
	? never
	: Yielded extends Err<infer _, infer E>
		? RecoveredYieldedError<E, Tag>
		: Yielded;

type RecoveredYieldedError<E, Tag> = E extends {readonly tag: Tag} ? never : Err<never, E>;

/**
 * Handlers for recovering from tagged errors
 */
export type RecoveryHandlers<E> = {
	[Tag in TaggedErrorTag<E>]?: (error: Extract<E, {readonly tag: Tag}>) => unknown;
};

/**
 * Disallow handlers for anything but tags in `E`, as well as handlers that return an invalid value
 */
export type RecoveryHandlersStrict<Handlers, E, Invalid> = [
	RecoveryInvalidTag<Handlers, E, Invalid>,
] extends [never]
	? unknown
	: {[Tag in RecoveryInvalidTag<Handlers, E, Invalid>]: never};

type RecoveryInvalidTag<Handlers, E, Invalid> = {
	[Tag in keyof Handlers]-?: Tag extends TaggedErrorTag<E>
		? [Extract<ResultMatched<Pick<Handlers, Tag>>, Invalid>] extends [never]
			? never
			: Tag
		: Tag;
}[keyof Handlers];

type SimpleAsyncPlan<Input> = Input extends {
	[Symbol.asyncIterator]: (...parameters: infer Parameters) => unknown;
}
	? [] extends Parameters
		? Input
		: never
	: never;

type SimplePlan<Input> = Input extends {
	[Symbol.iterator]: (...parameters: infer Parameters) => unknown;
}
	? [] extends Parameters
		? Input
		: never
	: never;

/**
 * A single step within a plan of execution
 */
export type Step<Input> = {
	/**
	 * Get the generator for the step
	 *
	 * @returns Generator
	 */
	[Symbol.iterator]: () => Generator<StepYielded<Input>, StepReturned<Input>>;
};

type StepReturned<Input> = Input extends Error
	? never
	: Input extends Err<infer _, infer __>
		? never
		: Input extends Ok<infer Value>
			? Value
			: Input extends {[Symbol.iterator](): Generator<infer _, infer Returned>}
				? Returned
				: Input;

export type StepState = {
	generator: () => Generator;
	type: typeof PLAN_STEP_SYNC;
};

export type StepType = 'asyncStep' | 'step';

export type StepValue<Input> =
	Input extends Result<infer _, infer __>
		? Input
		: Input extends SimplePlan<Input>
			? Input
			: [Extract<Input, InvalidStepValue>] extends [never]
				? Input
				: never;

export type StepYielded<Input> = Input extends Error
	? Err<never, Input>
	: Input extends Err<infer _, infer __>
		? Input
		: Input extends {[Symbol.iterator](): Generator<infer Yielded>}
			? Yielded
			: never;

export type PlanType = 'asyncPlan' | 'plan';

/**
 * An immediately successful plan
 */
export type Success<Value> = {
	/**
	 * Get the generator for the successful plan
	 *
	 * @returns Generator
	 */
	[Symbol.iterator]: () => Generator<never, Value>;
};

// #endregion

// #region Variables

export const GENERATOR_FUNCTION_TYPE_ASYNC = '[object AsyncGeneratorFunction]';

export const GENERATOR_FUNCTION_TYPE_SYNC = '[object GeneratorFunction]';

export const GENERATOR_TYPE_ASYNC = '[object AsyncGenerator]';

export const GENERATOR_TYPE_SYNC = '[object Generator]';

export const PLAN_FAILURE_ASYNC = 'asyncFailure' as const;

export const PLAN_FAILURE_SYNC = 'failure' as const;

export const PLAN_MESSAGE_FAIL_PROMISE = `Synchronous 'fail' received a promise; if the callback is asynchronous, prefix it with 'async'`;

export const PLAN_MESSAGE_PLAN_INPUT = `'plan' requires a generator function'`;

export const PLAN_MESSAGE_RUN_INPUT = `'run' requires a plan or generator function`;

export const PLAN_MESSAGE_SUCCEED_PROMISE = `Synchronous 'succeed' received a promise; if the callback is asynchronous, prefix it with 'async'`;

export const PLAN_MESSAGE_USE_NESTED_FN = `Cannot use nested functions with 'use'`;

export const PLAN_MESSAGE_USE_SYNC_ASYNC = `Cannot use asynchronous values with synchronous 'use'`;

export const PLAN_STEP_ASYNC = 'asyncStep' as const;

export const PLAN_STEP_SYNC = 'step' as const;

export const PLAN_SUCCESS_ASYNC = 'asyncSuccess' as const;

export const PLAN_SUCCESS_SYNC = 'success' as const;

export const PLAN_SYMBOL: unique symbol = Symbol('plan');

export const PLAN_TYPE_ASYNC = 'asyncPlan' as const;

export const PLAN_TYPE_SYNC = 'plan' as const;

// #endregion
