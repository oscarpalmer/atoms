import {expectTypeOf, test} from 'vite-plus/test';
import {attempt, type Result} from '../../src';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
	returnsNeverAsync,
} from '../.fixtures/callback.fixture';

test('any', () => {
	expectTypeOf(attempt(returnsAny)).toEqualTypeOf<Promise<Result<unknown>> | Result<any>>();
});

test('boolean', () => {
	expectTypeOf(attempt(returnsBoolean)).toEqualTypeOf<Result<false> | Result<true>>();
});

test('error', () => {
	const onError = (error: unknown): string => String(error);

	expectTypeOf(attempt(returnsMixed, onError)).toEqualTypeOf<
		Promise<Result<number, string>> | Result<number, string>
	>();

	expectTypeOf(attempt(returnsNever, onError)).toEqualTypeOf<Result<never, string>>();
});

test('mixed', () => {
	expectTypeOf(attempt(returnsMixed)).toEqualTypeOf<Promise<Result<number>> | Result<number>>();
});

test('never', () => {
	expectTypeOf(attempt(returnsNever)).toEqualTypeOf<Result<never>>();
	expectTypeOf(attempt(returnsNeverAsync)).toEqualTypeOf<Promise<Result<never>>>();
});
