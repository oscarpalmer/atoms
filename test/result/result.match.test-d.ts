import {expectTypeOf, test} from 'vite-plus/test';
import {match, type Result} from '../../src';
import type {TestNotFoundError, TestTimeoutError} from '../.fixtures/result.fixture';

type Tagged = Result<number, TestNotFoundError | TestTimeoutError>;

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
