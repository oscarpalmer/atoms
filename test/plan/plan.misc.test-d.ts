import {expectTypeOf, test} from 'vite-plus/test';
import {fail, succeed} from '../../src';
import type {AsyncFailure, AsyncSuccess, Failure, Success} from '../../src/models/plan.model';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
	returnsNeverAsync,
} from '../.fixtures/callback.fixture';

test('fail', () => {
	expectTypeOf(fail(returnsAny)).toEqualTypeOf<Failure<any>>();
	expectTypeOf(fail(returnsBoolean)).toEqualTypeOf<Failure<boolean>>();
	expectTypeOf(fail(returnsMixed)).toEqualTypeOf<Failure<number | Promise<number>>>();
	expectTypeOf(fail(returnsNever)).toEqualTypeOf<Failure<never>>();
	expectTypeOf(fail(returnsNeverAsync)).toEqualTypeOf<AsyncFailure<never>>();

	expectTypeOf(fail(async () => new Promise(resolve => resolve(1)))).toEqualTypeOf<
		AsyncFailure<unknown>
	>();
});

test('succeed', () => {
	expectTypeOf(succeed(returnsAny)).toEqualTypeOf<Success<any>>();
	expectTypeOf(succeed(returnsBoolean)).toEqualTypeOf<Success<boolean>>();
	expectTypeOf(succeed(returnsMixed)).toEqualTypeOf<Success<number | Promise<number>>>();
	expectTypeOf(succeed(returnsNever)).toEqualTypeOf<Success<never>>();
	expectTypeOf(succeed(returnsNeverAsync)).toEqualTypeOf<AsyncSuccess<never>>();

	expectTypeOf(succeed(async () => new Promise(resolve => resolve(1)))).toEqualTypeOf<
		AsyncSuccess<unknown>
	>();
});
