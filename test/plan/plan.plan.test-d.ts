import {expectTypeOf, test} from 'vite-plus/test';
import {
	attempt,
	attemptRun,
	error,
	fail,
	ok,
	plan,
	run,
	use,
	type AsyncPlan,
	type AsyncResult,
	type Err,
	type Result,
} from '../../src';

test('attemptRun: errors', () => {
	const returned = attemptRun(function* () {
		return error('failure');
	});

	const thrown = attemptRun(function* () {
		throw new Error('failure');
	});

	const used = attemptRun(function* () {
		yield* fail('failure');

		return 123;
	});

	const yielded = attemptRun(function* () {
		yield new RangeError('failure');

		return 123;
	});

	expectTypeOf(returned).toEqualTypeOf<Result<never, Error | string>>();
	expectTypeOf(thrown).toEqualTypeOf<Result<never>>();
	expectTypeOf(used).toEqualTypeOf<Result<number, Error | string>>();
	expectTypeOf(yielded).toEqualTypeOf<Result<number, Error | RangeError>>();
});

test('attemptRun: values', () => {
	const any = attemptRun(function* (): Generator<never, any> {
		return 123;
	});

	const boolean = attemptRun(function* (): Generator<never, boolean> {
		return true;
	});

	const result = attemptRun(function* () {
		return ok(123);
	});

	expectTypeOf(any).toEqualTypeOf<Result<any, any>>();
	expectTypeOf(boolean).toEqualTypeOf<Result<boolean>>();
	expectTypeOf(result).toEqualTypeOf<Result<number>>();
});

test('plan: asynchronous', () => {
	const planned = plan(async function* (value: number) {
		yield* use(async () => error('failure') as Err<number, string>);

		return String(value);
	});

	expectTypeOf(planned.attempt([123])).toEqualTypeOf<AsyncResult<string, Error | string>>();
	expectTypeOf(planned.run([123])).toEqualTypeOf<Promise<string>>();

	expectTypeOf(attemptRun(planned, [123])).toEqualTypeOf<AsyncResult<string, Error | string>>();

	expectTypeOf(run(planned, [123])).toEqualTypeOf<Promise<string>>();

	// @ts-expect-error Testing invalid parameter
	void planned.run(['123']);
});

test('plan: asynchronous results', () => {
	const planned = plan(async function* (result: AsyncResult<number, RangeError>) {
		const value = yield* result;

		expectTypeOf(value).toEqualTypeOf<number>();

		return String(value);
	});

	const attempted = plan(async function* (promise: Promise<number>) {
		return yield* attempt(promise);
	});

	expectTypeOf(planned).toEqualTypeOf<
		AsyncPlan<Err<never, RangeError>, string, [result: AsyncResult<number, RangeError>]>
	>();

	expectTypeOf(attempted).toEqualTypeOf<
		AsyncPlan<Err<never, Error>, number, [promise: Promise<number>]>
	>();
});

test('plan: synchronous', () => {
	const planned = plan(function* (value: number) {
		yield* use(error('failure') as Err<number, string>);

		return String(value);
	});

	expectTypeOf(planned.attempt(123)).toEqualTypeOf<Result<string, Error | string>>();
	expectTypeOf(planned.run(123)).toEqualTypeOf<string>();
	expectTypeOf(attemptRun(planned, 123)).toEqualTypeOf<Result<string, Error | string>>();
	expectTypeOf(run(planned, 123)).toEqualTypeOf<string>();

	// @ts-expect-error Testing invalid parameter
	planned.run('123');
});
