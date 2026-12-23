import {expectTypeOf, test} from 'vite-plus/test';
import {attempt, type AsyncResult, type Result} from '../../src';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
	returnsNeverAsync,
} from '../.fixtures/callback.fixture';

test('any', () => {
	expectTypeOf(attempt(returnsAny)).toEqualTypeOf<AsyncResult<unknown> | Result<any>>();
});

test('boolean', () => {
	expectTypeOf(attempt(returnsBoolean)).toEqualTypeOf<Result<false> | Result<true>>();
});

test('error', () => {
	const onError = (error: unknown): string => String(error);

	expectTypeOf(attempt(returnsMixed, onError)).toEqualTypeOf<
		AsyncResult<number, string> | Result<number, string>
	>();

	expectTypeOf(attempt(returnsNever, onError)).toEqualTypeOf<Result<never, string>>();
});

test('mixed', () => {
	expectTypeOf(attempt(returnsMixed)).toEqualTypeOf<AsyncResult<number> | Result<number>>();
});

test('multiple', () => {
	expectTypeOf(attempt([async () => 123, returnsBoolean, Promise.resolve('')])).toEqualTypeOf<
		Promise<[Result<number>, Result<boolean>, Result<string>]>
	>();

	expectTypeOf(attempt({any: returnsAny, mixed: returnsMixed, never: returnsNever})).toEqualTypeOf<
		Promise<{any: Result<any>; mixed: Result<number>; never: Result<never>}>
	>();
});

test('never', () => {
	expectTypeOf(attempt(returnsNever)).toEqualTypeOf<Result<never>>();
	expectTypeOf(attempt(returnsNeverAsync)).toEqualTypeOf<AsyncResult<never>>();
});
