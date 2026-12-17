import {expectTypeOf, test} from 'vite-plus/test';
import {collect, error, ok, tap, tapError, type Err, type Ok, type Result} from '../../src';
import {
	returnsAny,
	returnsBoolean,
	returnsMixed,
	returnsNever,
	returnsNeverAsync,
} from '../.fixtures/callback.fixture';

const e = error<string, Error>(new Error('failure'));
const v = ok<string, Error>('success');

const result = v as Result<string>;

test('collect', () => {
	const first = ok(123) as Result<number, TypeError>;
	const second = ok('') as Result<string, RangeError>;

	expectTypeOf(collect([first, second])).toEqualTypeOf<
		Result<[number, string], RangeError | TypeError>
	>();

	expectTypeOf(collect({first, second})).toEqualTypeOf<
		Result<{first: number; second: string}, RangeError | TypeError>
	>();
});

test('error.and & ok.and', () => {
	expectTypeOf(e.and(returnsAny)).toEqualTypeOf<Err<any, Error>>();
	expectTypeOf(e.and(returnsBoolean)).toEqualTypeOf<Err<boolean, Error>>();
	expectTypeOf(e.and(returnsMixed)).toEqualTypeOf<Err<number, Error>>();
	expectTypeOf(e.and(returnsNever)).toEqualTypeOf<Err<never, Error>>();

	expectTypeOf(v.and(returnsAny)).toEqualTypeOf<
		Promise<Result<unknown, unknown>> | Result<unknown, unknown>
	>();

	expectTypeOf(v.and(returnsBoolean)).toEqualTypeOf<Ok<boolean, Error>>();

	expectTypeOf(v.and(returnsMixed)).toEqualTypeOf<Promise<Ok<number, Error>> | Ok<number, Error>>();

	expectTypeOf(v.and(returnsNever)).toEqualTypeOf<Ok<never, Error>>();
	expectTypeOf(v.and(returnsNeverAsync)).toEqualTypeOf<Promise<Ok<never, Error>>>();
});

test('error.mapError', () => {
	expectTypeOf(e.mapError(returnsAny)).toEqualTypeOf<
		Promise<Err<string, any>> | Err<string, any>
	>();

	expectTypeOf(e.mapError(returnsBoolean)).toEqualTypeOf<Err<string, boolean>>();

	expectTypeOf(e.mapError(returnsMixed)).toEqualTypeOf<
		Promise<Err<string, number>> | Err<string, number>
	>();

	expectTypeOf(e.mapError(returnsNever)).toEqualTypeOf<Err<string, never>>();
	expectTypeOf(e.mapError(returnsNeverAsync)).toEqualTypeOf<Promise<Err<string, never>>>();
});

test('error.or', () => {
	expectTypeOf(e.or(returnsAny)).toEqualTypeOf<
		Promise<Result<unknown, unknown>> | Result<unknown, unknown>
	>();

	expectTypeOf(e.or(returnsBoolean)).toEqualTypeOf<Ok<boolean, never>>();

	expectTypeOf(e.or(returnsMixed)).toEqualTypeOf<Promise<Ok<number, never>> | Ok<number, never>>();

	expectTypeOf(e.or(returnsNever)).toEqualTypeOf<Ok<never, never>>();
	expectTypeOf(e.or(returnsNeverAsync)).toEqualTypeOf<Promise<Ok<never, never>>>();
});

test('ok.map', () => {
	expectTypeOf(v.map(returnsAny)).toEqualTypeOf<Promise<Ok<any, Error>> | Ok<any, Error>>();
	expectTypeOf(v.map(returnsBoolean)).toEqualTypeOf<Ok<boolean, Error>>();

	expectTypeOf(v.map(returnsMixed)).toEqualTypeOf<Promise<Ok<number, Error>> | Ok<number, Error>>();

	expectTypeOf(v.map(returnsNever)).toEqualTypeOf<Ok<never, Error>>();
	expectTypeOf(v.map(returnsNeverAsync)).toEqualTypeOf<Promise<Ok<never, Error>>>();
});

test('tap', () => {
	type Both = Promise<Ok<string, Error>> | Result<string>;

	expectTypeOf(tap(result, returnsAny)).toEqualTypeOf<Both>();
	expectTypeOf(tap(result, returnsBoolean)).toEqualTypeOf<Result<string>>();
	expectTypeOf(tap(result, returnsMixed)).toEqualTypeOf<Both>();
	expectTypeOf(tap(result, returnsNever)).toEqualTypeOf<Result<string>>();

	expectTypeOf(v.tap(returnsMixed)).toEqualTypeOf<Promise<Ok<string, Error>> | Ok<string, Error>>();

	expectTypeOf(v.tap(returnsNever)).toEqualTypeOf<Ok<string, Error>>();
});

test('tapError', () => {
	type Both = Promise<Err<string, Error>> | Result<string>;

	expectTypeOf(tapError(result, returnsAny)).toEqualTypeOf<Both>();
	expectTypeOf(tapError(result, returnsBoolean)).toEqualTypeOf<Result<string>>();
	expectTypeOf(tapError(result, returnsMixed)).toEqualTypeOf<Both>();
	expectTypeOf(tapError(result, returnsNever)).toEqualTypeOf<Result<string>>();

	expectTypeOf(e.tapError(returnsMixed)).toEqualTypeOf<
		Promise<Err<string, Error>> | Err<string, Error>
	>();

	expectTypeOf(e.tapError(returnsNever)).toEqualTypeOf<Err<string, Error>>();
});
