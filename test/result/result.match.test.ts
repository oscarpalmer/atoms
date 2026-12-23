import {expect, test} from 'vite-plus/test';
import {
	attempt,
	error,
	lazy,
	match,
	ok,
	type Result,
	type ResultLike,
	taggedError,
} from '../../src';
import {RESULT_MESSAGE_MATCH_RESULT} from '../../src/models/result.model';
import {TestNotFoundError, TestTimeoutError} from '../.fixtures/result.fixture';

test('match: asynchronous', async () => {
	const handler = {
		error(e: unknown) {
			return e;
		},
		ok(value: unknown) {
			return value;
		},
	};

	let errorResponse = await match(
		attempt(() => {
			throw 'failure 1';
		}),
		handler,
	);

	let okResponse = await match(
		attempt(() => 'success 1'),
		handler,
	);

	expect(errorResponse).toBe('failure 1');
	expect(okResponse).toBe('success 1');

	const errorResult = error('failure 2');
	const okResult = ok('success 2');

	errorResponse = await match(errorResult, handler);
	okResponse = await match(okResult, handler);

	expect(errorResponse).toBe('failure 2');
	expect(okResponse).toBe('success 2');

	errorResponse += (await match(errorResult, handler.ok, handler.error)) as string;
	okResponse += (await match(okResult, handler.ok, handler.error)) as string;

	expect(errorResponse).toBe('failure 2failure 2');
	expect(okResponse).toBe('success 2success 2');

	const promisedResponse = await match(
		new Promise<Result<string, string>>(resolve => resolve(ok('success 3'))),
		value => value,
		() => 'failure 3',
	);

	expect(promisedResponse).toBe('success 3');

	const callbackResponse = await match(
		() => new Promise<Result<string, string>>(resolve => resolve(error('failure 4'))),
		() => 'success 4',
		value => value,
	);

	expect(callbackResponse).toBe('failure 4');

	const asyncResponse = await match(
		new Promise<Result<string, string>>(resolve => resolve(ok('success 5'))),
		async value => `${value}!`,
		async () => 'failure 5',
	);

	expect(asyncResponse).toBe('success 5!');

	await expect(match(Promise.resolve('blah') as never, handler)).rejects.toThrow(Error);
	await expect(match(() => Promise.resolve('blah') as never, handler)).rejects.toThrow(Error);

	await expect(match(Promise.reject(new Error('rejected')) as never, handler)).rejects.toThrow(
		'rejected',
	);

	await expect(
		match(Promise.resolve(okResult), {
			error: 'blah' as never,
			ok: 'blah' as never,
		}),
	).rejects.toThrow(TypeError);
});

test('match: lazy', async () => {
	const handler = {
		error(e: unknown) {
			return `error: ${String(e)}`;
		},
		ok(value: unknown) {
			return `ok: ${String(value)}`;
		},
	};

	let called = 0;

	const fromCallback = match(async (): Promise<Result<string, string>> => {
		called += 1;

		return ok('callback');
	}, handler);

	const fromLazy = match(
		lazy(async (): Promise<Result<string, string>> => {
			called += 1;

			return error('lazy');
		}),
		handler.ok,
		handler.error,
	);

	const invalid = match(
		lazy(async () => {
			called += 1;

			return 'invalid';
		}) as never,
		handler,
	);

	const fromHandler = match(error('handler') as Result<string, string>, handler.ok, async value => {
		called += 1;

		return `async error: ${value}`;
	});

	await new Promise(resolve => setTimeout(resolve, 10));

	expect(called).toBe(0);

	expect(await fromCallback).toBe('ok: callback');
	expect(await fromLazy).toBe('error: lazy');
	expect(await fromHandler).toBe('async error: handler');

	await expect(invalid).rejects.toThrow(RESULT_MESSAGE_MATCH_RESULT);

	expect(called).toBe(4);
});

test('match: synchronous', () => {
	const handler = {
		error(e: unknown) {
			return e;
		},
		ok(value: unknown) {
			return value;
		},
	};

	const firstErrorResponse = match(
		attempt(() => {
			throw 'failure 1';
		}),
		handler,
	);

	const firstOkResponse = match(
		attempt(() => 'success 1'),
		handler,
	);

	expect(firstErrorResponse).toBe('failure 1');
	expect(firstOkResponse).toBe('success 1');

	const errorResult = error('failure 2');
	const okResult = ok('success 2');

	const secondErrorResponse = match(errorResult, handler);
	const secondOkResponse = match(okResult, handler);

	expect(secondErrorResponse).toBe('failure 2');
	expect(secondOkResponse).toBe('success 2');

	const thirdErrorResponse = match(errorResult, handler.ok, handler.error) as string;
	const thirdOkResponse = match(okResult, handler.ok, handler.error) as string;

	expect(secondErrorResponse + thirdErrorResponse).toBe('failure 2failure 2');
	expect(secondOkResponse + thirdOkResponse).toBe('success 2success 2');

	expect(match({ok: false, error: 'failure 3'}, handler)).toBe('failure 3');

	const okLike: ResultLike<string> = {ok: true, value: 'success 3'};

	expect(match(() => okLike, handler)).toBe('success 3');

	expect(() => match('blah' as never, handler)).toThrow(Error);
	expect(() => match(() => 'blah' as never, handler)).toThrow(Error);

	expect(() =>
		match(errorResult, {
			error: 'blah' as never,
			ok: 'blah' as never,
		}),
	).toThrow(Error);

	expect(() =>
		match(okResult, {
			error: 'blah' as never,
			ok: 'blah' as never,
		}),
	).toThrow(Error);

	expect(() => match(errorResult, 'blah' as never, 'blah' as never)).toThrow(Error);
	expect(() => match(okResult, 'blah' as never, 'blah' as never)).toThrow(Error);
});

test('match: tagged errors', async () => {
	type Errors = TestNotFoundError | TestTimeoutError | TypeError;

	const notFound: Result<string, Errors> = error(new TestNotFoundError({id: 123}));
	const okay: Result<string, Errors> = ok('success');
	const timeout: Result<string, Errors> = error(new TestTimeoutError({duration: 456}));
	const type: Result<string, Errors> = error(new TypeError('type'));

	function getMatched(result: Result<string, Errors>): unknown[] {
		const matchers = {
			NotFound: (e: TestNotFoundError) => `not found: ${e.id}`,
			error: (e: Errors) => `error: ${e.name}`,
			ok: (value: string) => `ok: ${value}`,
		};

		return [match(result, matchers), match(() => result, matchers), result.match(matchers)];
	}

	expect(getMatched(notFound)).toEqual(Array(3).fill('not found: 123'));
	expect(getMatched(okay)).toEqual(Array(3).fill('ok: success'));
	expect(getMatched(timeout)).toEqual(Array(3).fill('error: Timeout'));
	expect(getMatched(type)).toEqual(Array(3).fill('error: TypeError'));

	const asynchronous = await match(Promise.resolve(timeout), {
		error: () => 'error',
		ok: value => value,
		Timeout: async e => e.duration,
	});

	expect(asynchronous).toBe(456);

	// Not a function, so it falls back to the error handler
	for (const NotFound of [undefined, 'blah' as never]) {
		expect(notFound.match({NotFound, error: () => 'error', ok: () => 'ok'})).toBe('error');
	}

	// Only own handlers are used, not inherited ones
	for (const tag of ['constructor', 'toString']) {
		const Inherited = taggedError(tag);

		expect(match(error(new Inherited()), {error: () => 'error', ok: () => 'ok'})).toBe('error');
	}

	// Must be an actual tagged error
	const untagged = error({tag: 'NotFound'}) as unknown as typeof notFound;

	expect(untagged.match({error: () => 'error', NotFound: () => 'not found', ok: () => 'ok'})).toBe(
		'error',
	);

	expect(() => match(timeout, {NotFound: () => 'not found', ok: () => 'ok'} as never)).toThrow(
		TypeError,
	);
});

test('match: thenables', async () => {
	const thenable = {
		// Testing thenable behavior
		// oxlint-disable-next-line unicorn/no-thenable
		then(resolve: (value: unknown) => void): never {
			resolve(ok(1));

			return undefined as never;
		},
	};

	const matched = match(thenable as never, {error: () => 'error', ok: value => `ok: ${value}`});

	expect(matched).toBeInstanceOf(Promise);
	expect(await matched).toBe('ok: 1');
});
