import {expectTypeOf, test} from 'vite-plus/test';
import {
	attemptRun,
	plan,
	use,
	type AsyncResult,
	type AsyncStep,
	type Result,
	type Step,
} from '../../src';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
	returnsNeverAsync,
} from '../.fixtures/callback.fixture';
import type {TestNotFoundError, TestTimeoutError} from '../.fixtures/result.fixture';

type Tagged = Result<number, TestNotFoundError | TestTimeoutError>;

declare const tagged: Tagged;

declare function getTagged(): Promise<Tagged>;

test('callbacks', () => {
	expectTypeOf(use(async () => returnsAny())).toEqualTypeOf<AsyncStep<any>>();
	expectTypeOf(use(async () => 123)).toEqualTypeOf<AsyncStep<number>>();
	expectTypeOf(use(returnsBoolean)).toEqualTypeOf<Step<boolean>>();

	// @ts-expect-error Testing callback that may return a promise
	use(returnsMixed);
});

test('never', () => {
	expectTypeOf(use(returnsNever)).toEqualTypeOf<Step<never>>();
	expectTypeOf(use(returnsNeverAsync)).toEqualTypeOf<AsyncStep<never>>();

	const result = attemptRun(function* () {
		return yield* use(returnsNever);
	});

	expectTypeOf(result).toEqualTypeOf<Result<never>>();
});

test('plan', () => {
	const inner = plan(function* () {
		yield new RangeError('failure');

		return 'inner';
	});

	const outer = attemptRun(function* () {
		return yield* use(inner);
	});

	expectTypeOf(outer).toEqualTypeOf<Result<string, Error | RangeError>>();
});

test('recovery: asynchronous', () => {
	const recovered = attemptRun(async function* () {
		return yield* use(getTagged, {NotFound: async () => 'recovered'});
	});

	expectTypeOf(recovered).toEqualTypeOf<AsyncResult<number | string, Error | TestTimeoutError>>();
});

test('recovery: synchronous', () => {
	const all = attemptRun(function* () {
		return yield* use(tagged, {NotFound: () => 'recovered', Timeout: () => null});
	});

	const some = attemptRun(function* () {
		return yield* use(tagged, {
			NotFound: notFound => {
				expectTypeOf(notFound).toEqualTypeOf<TestNotFoundError>();

				return 'recovered';
			},
		});
	});

	expectTypeOf(all).toEqualTypeOf<Result<number | string | null>>();
	expectTypeOf(some).toEqualTypeOf<Result<number | string, Error | TestTimeoutError>>();

	// @ts-expect-error Testing unknown tag
	use(tagged, {Unknown: () => 'recovered'});
});

test('results', () => {
	const asynchronous = attemptRun(async function* () {
		const value = yield* use(getTagged);

		expectTypeOf(value).toEqualTypeOf<number>();

		return value;
	});

	const synchronous = attemptRun(function* () {
		const value = yield* use(tagged);

		expectTypeOf(value).toEqualTypeOf<number>();

		return value;
	});

	type ExpectedError = Error | TestNotFoundError | TestTimeoutError;

	expectTypeOf(asynchronous).toEqualTypeOf<AsyncResult<number, ExpectedError>>();
	expectTypeOf(synchronous).toEqualTypeOf<Result<number, ExpectedError>>();
});
