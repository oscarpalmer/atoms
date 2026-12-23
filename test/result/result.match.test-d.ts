import {expectTypeOf, test} from 'vite-plus/test';
import {match, type AsyncOk, type AsyncResult, type Ok, type Result} from '../../src';
import type {TestNotFoundError, TestTimeoutError} from '../.fixtures/result.fixture';

type Tagged = Result<number, TestNotFoundError | TestTimeoutError>;

declare const asyncResult: AsyncResult<number, TestNotFoundError | TestTimeoutError>;
declare const mixed: AsyncOk<number, Error> | Ok<number, Error>;
declare const result: Tagged;

declare function getResult(): Promise<Tagged>;

test('callbacks', () => {
	expectTypeOf(match(getResult, String, () => null)).toEqualTypeOf<Promise<string | null>>();
	expectTypeOf(match(result, String, () => null)).toEqualTypeOf<string | null>();

	// Parameters should be inferred, even if the callbacks return different types
	const asynchronous = match(
		getResult,
		value => value,
		async error => error.message,
	);

	const synchronous = match(
		result,
		value => value,
		error => {
			expectTypeOf(error).toEqualTypeOf<TestNotFoundError | TestTimeoutError>();

			return error.message;
		},
	);

	expectTypeOf(asynchronous).toEqualTypeOf<Promise<number | string>>();
	expectTypeOf(synchronous).toEqualTypeOf<number | string>();
});

test('matchers', () => {
	const matched = match(result, {
		NotFound: notFound => {
			expectTypeOf(notFound).toEqualTypeOf<TestNotFoundError>();

			return true;
		},
		error: () => null,
		ok: value => {
			expectTypeOf(value).toEqualTypeOf<number>();

			return 'ok';
		},
	});

	expectTypeOf(matched).toEqualTypeOf<boolean | string | null>();

	// @ts-expect-error Testing unknown tag
	match(result, {Unknown: () => true, error: () => null, ok: () => 'ok'});
});

test('method: asynchronous', () => {
	expectTypeOf(asyncResult.match(String, async () => null)).toEqualTypeOf<Promise<string | null>>();

	const matched = asyncResult.match({
		NotFound: async notFound => {
			expectTypeOf(notFound).toEqualTypeOf<TestNotFoundError>();

			return true;
		},
		error: () => null,
		ok: value => {
			expectTypeOf(value).toEqualTypeOf<number>();

			return 'ok';
		},
	});

	expectTypeOf(matched).toEqualTypeOf<Promise<boolean | string | null>>();

	// @ts-expect-error Testing unknown tag
	void asyncResult.match({Unknown: () => true, error: () => null, ok: () => 'ok'});
});

test('method: mixed', () => {
	type Expected = Promise<number | null> | number | null;

	const callbacks = mixed.match(
		value => {
			expectTypeOf(value).toEqualTypeOf<number>();

			return value;
		},
		() => null,
	);

	expectTypeOf(callbacks).toEqualTypeOf<Expected>();
	expectTypeOf(mixed.match({error: () => null, ok: value => value})).toEqualTypeOf<Expected>();
});

test('method: synchronous', () => {
	expectTypeOf(result.match(String, () => null)).toEqualTypeOf<string | null>();
	expectTypeOf(result.match({error: () => null, ok: String})).toEqualTypeOf<string | null>();
});
