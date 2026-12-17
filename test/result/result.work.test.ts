import {expect, test} from 'vite-plus/test';
import {
	attempt,
	attemptFlow,
	attemptPipe,
	type Err,
	error,
	getString,
	isError,
	isOk,
	match,
	ok,
	type Ok,
	type Result,
} from '../../src';
import {
	WORK_MESSAGE_FLOW_ARRAY,
	WORK_MESSAGE_FLOW_PROMISE,
	WORK_MESSAGE_NESTING,
	WORK_MESSAGE_PIPE_ARRAY,
	WORK_MESSAGE_PIPE_PROMISE,
} from '../../src/models/function/work.model';
import {TestNotFoundError, TestTimeoutError} from '../.fixtures/result.fixture';

test('flow: asynchronous', async () => {
	const nameTransformer = attemptFlow(
		async (name: string) => name.trim(),
		async name => name.split(' '),
		async parts => parts.map(part => part[0].toUpperCase() + part.slice(1)),
		async parts => parts.join(' '),
	);

	const transformedName = await nameTransformer('  oscar de la renta  ');

	expect(isOk(transformedName)).toBe(true);
	expect((transformedName as Ok<string>).value).toBe('Oscar De La Renta');

	const invalidName = await nameTransformer(123 as never);

	expect(isError(invalidName)).toBe(true);
	expect((invalidName as Err<never, Error>).error).toBeInstanceOf(Error);

	const invalidFlow = await attemptFlow(async () => {}, 'not a function' as never)();

	expect(isError(invalidFlow)).toBe(true);
	expect((invalidFlow as Err<never, Error>).error.message).toBe(WORK_MESSAGE_FLOW_ARRAY);

	const handleResult = attemptFlow(
		async (_: unknown) => {},
		async () => 'Test value!',
	);

	const errorResult = await handleResult(error('Test error!'));
	const okResult = await handleResult(ok('Should pass'));

	expect(isError(errorResult)).toBe(true);
	expect(isOk(okResult)).toBe(true);

	expect((errorResult as Err<unknown, unknown>).error).toBe('Test error!');
	expect((okResult as Ok<string>).value).toBe('Test value!');
});

test('flow: synchronous', () => {
	const nameTransformer = attemptFlow(
		(name: string) => name.trim(),
		name => name.split(' '),
		parts => parts.map(part => part[0].toUpperCase() + part.slice(1)),
		parts => parts.join(' '),
	);

	const transformedName = nameTransformer('  oscar de la renta  ');

	expect(isOk(transformedName)).toBe(true);
	expect((transformedName as Ok<string>).value).toBe('Oscar De La Renta');

	const invalidName = nameTransformer(123 as never);

	expect(isError(invalidName)).toBe(true);
	expect((invalidName as Err<never, Error>).error).toBeInstanceOf(Error);

	const invalidFlow = attemptFlow(() => {}, 'not a function' as never)();

	expect(isError(invalidFlow)).toBe(true);
	expect((invalidFlow as Err<never, Error>).error.message).toBe(WORK_MESSAGE_FLOW_ARRAY);

	const handleResult = attemptFlow(
		(_: unknown) => {},
		() => 'Test value!',
	);

	const errorResult = handleResult(error('Test error!'));
	const okResult = handleResult(ok('Should pass'));

	expect(isError(errorResult)).toBe(true);
	expect(isOk(okResult)).toBe(true);

	expect((errorResult as Err<unknown, unknown>).error).toBe('Test error!');
	expect((okResult as Ok<string>).value).toBe('Test value!');
});

test('pipe: asynchronous', async () => {
	const fn = await attemptPipe(
		async () => 123,
		x => x + 1,
		x => x * 2,
	);

	const same = await attemptPipe(
		123,
		x => x + 1,
		x => x * 2,
	);

	const diff = await attemptPipe(
		123,
		x => x + 1,
		x => getString(x),
		x => `${x} is a number`,
	);

	const resultOk = await attemptPipe(
		attempt(async () => 123),
		x => x + 1,
		x => x * 2,
	);

	const resultErr = await attemptPipe(
		attempt(async () => {
			throw new Error('Test error');
		}),
	);

	const simple = await attemptPipe(123);

	expect(isOk(fn)).toBe(true);
	expect((fn as Ok<number>).value).toBe(248);

	expect(isOk(same)).toBe(true);
	expect((same as Ok<number>).value).toBe(248);

	expect(isOk(diff)).toBe(true);
	expect((diff as Ok<string>).value).toBe('124 is a number');

	expect(isOk(resultOk)).toBe(true);
	expect((resultOk as Ok<number>).value).toBe(248);

	expect(isError(resultErr)).toBe(true);
	expect((resultErr as Err<never, Error>).error.message).toBe('Test error');

	expect(isOk(simple)).toBe(true);
	expect((simple as Ok<number>).value).toBe(123);

	//

	const invalid = await attemptPipe(123, (x: number) => x + 1, 'not a function' as never);

	expect(isError(invalid)).toBe(true);

	expect((invalid as Err<never, Error>).error.message).toBe(WORK_MESSAGE_PIPE_ARRAY);

	const failed = await attemptPipe(123 as never, (value: string) => value.trim());

	expect(isError(failed)).toBe(true);
});

test('pipe: synchronous', () => {
	const fn = attemptPipe(
		() => 123,
		x => x + 1,
		x => x * 2,
	);

	const same = attemptPipe(
		123,
		x => x + 1,
		x => x * 2,
	);

	const diff = attemptPipe(
		123,
		x => x + 1,
		x => getString(x),
		x => `${x} is a number`,
	);

	const resultOk = attemptPipe(
		attempt(() => 123),
		x => x + 1,
		x => x * 2,
	);

	const resultErr = attemptPipe(
		attempt(() => {
			throw new Error('Test error');
		}),
	);

	const simple = attemptPipe(123);

	expect(isOk(fn)).toBe(true);
	expect((fn as Ok<number>).value).toBe(248);

	expect(isOk(same)).toBe(true);
	expect((same as Ok<number>).value).toBe(248);

	expect(isOk(diff)).toBe(true);
	expect((diff as Ok<string>).value).toBe('124 is a number');

	expect(isOk(resultOk)).toBe(true);
	expect((resultOk as Ok<number>).value).toBe(248);

	expect(isError(resultErr)).toBe(true);
	expect((resultErr as Err<never, Error>).error.message).toBe('Test error');

	expect(isOk(simple)).toBe(true);
	expect((simple as Ok<number>).value).toBe(123);

	//

	const invalid = attemptPipe(123, (x: number) => x + 1, 'not a function' as never);

	expect(isError(invalid)).toBe(true);

	expect((invalid as Err<never, Error>).error.message).toBe(WORK_MESSAGE_PIPE_ARRAY);

	const failed = attemptPipe(123 as never, (value: string) => value.trim());

	expect(isError(failed)).toBe(true);
});

test('pipe: initial values', async () => {
	const fromPromise = await attemptPipe(Promise.resolve(1), x => x + 1);
	const fromAsyncThunk = await attemptPipe(
		async () => 1,
		x => x + 1,
	);
	const fromPromiseResult = await attemptPipe(Promise.resolve(ok(1)));
	const fromThunkResult = attemptPipe(() => ok(1));
	const fromFailedPromise = await attemptPipe(Promise.resolve(error('failed')), x => x);

	expect(isOk(fromPromise)).toBe(true);
	expect((fromPromise as Ok<number>).value).toBe(2);

	expect(isOk(fromAsyncThunk)).toBe(true);
	expect((fromAsyncThunk as Ok<number>).value).toBe(2);

	expect(isOk(fromPromiseResult)).toBe(true);
	expect((fromPromiseResult as Ok<number>).value).toBe(1);

	expect(isOk(fromThunkResult)).toBe(true);
	expect((fromThunkResult as Ok<number>).value).toBe(1);

	expect(isError(fromFailedPromise)).toBe(true);
	expect((fromFailedPromise as unknown as Err<never, string>).error).toBe('failed');

	const promiseThunk = attemptPipe((() => Promise.resolve(1)) as never, (x: number) => x);

	expect(isError(promiseThunk)).toBe(true);
	expect((promiseThunk as Err<never, Error>).error.message).toBe(WORK_MESSAGE_PIPE_PROMISE);
});

test('return types', () => {
	const basicFlow = attemptFlow(
		() => 'Initial value!',
		() => attempt(() => 'Returned value!'),
	)();

	const basicPipe = attemptPipe(
		() => {},
		() => attempt(() => 'Test value!'),
	);

	expect(isOk(basicFlow)).toBe(true);
	expect(isOk(basicPipe)).toBe(true);

	expect((basicFlow as unknown as Ok<string>).value).toBe('Returned value!');
	expect((basicPipe as unknown as Ok<string>).value).toBe('Test value!');

	const errorFlow = attemptFlow(
		() => {},
		() =>
			attempt(() => {
				throw new Error('Test error!');
			}),
	)();

	const errorPipe = attemptPipe(
		() => {},
		() =>
			attempt(() => {
				throw new Error('Test error!');
			}),
	);

	expect(isError(errorFlow)).toBe(true);
	expect(isError(errorPipe)).toBe(true);

	expect((errorFlow as Err<never, Error>).error.message).toBe('Test error!');
	expect((errorPipe as Err<never, Error>).error.message).toBe('Test error!');

	const promiseFailFlow = attemptFlow(() => {}, (() => Promise.resolve()) as never)();

	const promiseFailPipe = attemptPipe(() => {}, (() => Promise.resolve()) as never);

	expect(isError(promiseFailFlow)).toBe(true);
	expect(isError(promiseFailPipe)).toBe(true);

	expect((promiseFailFlow as Err<never, Error>).error.message).toBe(WORK_MESSAGE_FLOW_PROMISE);

	expect((promiseFailPipe as Err<never, Error>).error.message).toBe(WORK_MESSAGE_PIPE_PROMISE);

	const nestingFailFlow = attemptFlow(
		() => {},
		() => () => () => {},
	)();

	const nestingFailPipe = attemptPipe(
		() => {},
		() => () => () => {},
	);

	expect(isError(nestingFailFlow)).toBe(true);
	expect(isError(nestingFailPipe)).toBe(true);

	expect((nestingFailFlow as Err<never, Error>).error.message).toBe(WORK_MESSAGE_NESTING);

	expect((nestingFailPipe as Err<never, Error>).error.message).toBe(WORK_MESSAGE_NESTING);
});

test('tagged errors', async () => {
	function find(id: number): Result<string, TestNotFoundError> {
		return id > 0 ? ok(`item ${id}`) : error(new TestNotFoundError({id}));
	}

	function getLength(value: string): Result<number, TestTimeoutError> {
		return value.length < 7 ? ok(value.length) : error(new TestTimeoutError({duration: 1}));
	}

	const flow = attemptFlow(find, getLength);

	const asyncFlow = attemptFlow(async (id: number) => find(id), getLength);

	for (const [id, expected] of [
		[0, 'not found: 0'],
		[1, 'ok: 6'],
		[10, 'timeout: 1'],
	] as const) {
		const matchers = {
			NotFound: (e: TestNotFoundError) => `not found: ${e.id}`,
			Timeout: (e: TestTimeoutError) => `timeout: ${e.duration}`,
			error: () => 'error',
			ok: (value: number) => `ok: ${value}`,
		};

		expect(match(flow(id), matchers)).toBe(expected);
		expect(match(attemptPipe(id, find, getLength), matchers)).toBe(expected);

		expect(await match(asyncFlow(id), matchers)).toBe(expected);

		expect(
			await match(
				attemptPipe(id, async value => find(value), getLength),
				matchers,
			),
		).toBe(expected);
	}
});
