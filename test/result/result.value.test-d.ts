import {expectTypeOf, test} from 'vite-plus/test';
import {
	attempt,
	collect,
	error,
	ok,
	tap,
	tapError,
	type AsyncErr,
	type AsyncOk,
	type AsyncResult,
	type Err,
	type Ok,
	type Result,
	type ResultLike,
} from '../../src';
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

declare const asyncError: AsyncErr<string, Error>;
declare const asyncOk: AsyncOk<string, Error>;
declare const asyncResult: AsyncResult<string>;
declare const next: Result<number, TypeError>;
declare const resultLike: ResultLike<string>;

test('async: and', () => {
	expectTypeOf(asyncError.and(returnsBoolean)).toEqualTypeOf<AsyncErr<boolean, Error>>();
	expectTypeOf(asyncError.and(next)).toEqualTypeOf<AsyncErr<number, Error | TypeError>>();

	expectTypeOf(asyncOk.and(returnsBoolean)).toEqualTypeOf<AsyncOk<boolean, Error>>();
	expectTypeOf(asyncOk.and(returnsMixed)).toEqualTypeOf<AsyncOk<number, Error>>();
	expectTypeOf(asyncOk.and(returnsNeverAsync)).toEqualTypeOf<AsyncOk<never, Error>>();
	expectTypeOf(asyncOk.and(next)).toEqualTypeOf<AsyncResult<number, Error | TypeError>>();

	expectTypeOf(asyncResult.and(returnsBoolean)).toEqualTypeOf<AsyncResult<boolean>>();
	expectTypeOf(asyncResult.and(next)).toEqualTypeOf<AsyncResult<number, Error | TypeError>>();
});

test('async: assignable', () => {
	expectTypeOf(asyncError).toExtend<AsyncResult<string>>();
	expectTypeOf(asyncOk).toExtend<AsyncResult<string>>();
	expectTypeOf(asyncResult).toExtend<Promise<Result<string>>>();

	expectTypeOf(asyncResult).not.toExtend<AsyncOk<string, Error>>();
	expectTypeOf(v).not.toExtend<AsyncResult<string>>();
});

test('async: iterator', () => {
	expectTypeOf(asyncError[Symbol.asyncIterator]()).toEqualTypeOf<
		AsyncGenerator<Err<never, Error>, never, unknown>
	>();

	expectTypeOf(asyncOk[Symbol.asyncIterator]()).toEqualTypeOf<
		AsyncGenerator<Err<never, Error>, string, unknown>
	>();

	expectTypeOf(asyncResult[Symbol.asyncIterator]()).toEqualTypeOf<
		AsyncGenerator<Err<never, Error>, string, unknown>
	>();
});

test('async: map & mapError', () => {
	expectTypeOf(asyncError.map(returnsMixed)).toEqualTypeOf<AsyncErr<number, Error>>();
	expectTypeOf(asyncOk.map(returnsMixed)).toEqualTypeOf<AsyncOk<number, Error>>();
	expectTypeOf(asyncOk.map(returnsNeverAsync)).toEqualTypeOf<AsyncOk<never, Error>>();
	expectTypeOf(asyncResult.map(returnsMixed)).toEqualTypeOf<AsyncResult<number>>();

	expectTypeOf(asyncError.mapError(returnsMixed)).toEqualTypeOf<AsyncErr<string, number>>();
	expectTypeOf(asyncOk.mapError(returnsMixed)).toEqualTypeOf<AsyncOk<string, number>>();
	expectTypeOf(asyncResult.mapError(returnsMixed)).toEqualTypeOf<AsyncResult<string, number>>();
});

test('async: or', () => {
	expectTypeOf(asyncError.or(returnsMixed)).toEqualTypeOf<AsyncOk<number, never>>();
	expectTypeOf(asyncError.or(next)).toEqualTypeOf<AsyncResult<number, TypeError>>();

	expectTypeOf(asyncOk.or(returnsMixed)).toEqualTypeOf<AsyncOk<string, Error>>();
	expectTypeOf(asyncOk.or(next)).toEqualTypeOf<AsyncOk<string, Error>>();

	expectTypeOf(asyncResult.or(returnsMixed)).toEqualTypeOf<AsyncResult<number | string, never>>();
	expectTypeOf(asyncResult.or(next)).toEqualTypeOf<AsyncResult<number | string, TypeError>>();
});

test('async: tap & tapError', () => {
	expectTypeOf(asyncError.tap(returnsMixed)).toEqualTypeOf<AsyncErr<string, Error>>();
	expectTypeOf(asyncOk.tap(returnsMixed)).toEqualTypeOf<AsyncOk<string, Error>>();
	expectTypeOf(asyncResult.tap(returnsMixed)).toEqualTypeOf<AsyncResult<string>>();

	expectTypeOf(asyncError.tapError(returnsMixed)).toEqualTypeOf<AsyncErr<string, Error>>();
	expectTypeOf(asyncOk.tapError(returnsMixed)).toEqualTypeOf<AsyncOk<string, Error>>();
	expectTypeOf(asyncResult.tapError(returnsMixed)).toEqualTypeOf<AsyncResult<string>>();
});

test('async: unwrap', () => {
	expectTypeOf(asyncResult.unwrap()).toEqualTypeOf<Promise<string>>();
	expectTypeOf(asyncResult.unwrap(123)).toEqualTypeOf<Promise<number | string>>();
	expectTypeOf(asyncResult.unwrap(returnsMixed)).toEqualTypeOf<Promise<number | string>>();
});

test('collect', () => {
	const first = ok(123) as Result<number, TypeError>;
	const second = ok('') as Result<string, RangeError>;

	expectTypeOf(collect([first, second])).toEqualTypeOf<
		Result<[number, string], RangeError | TypeError>
	>();

	expectTypeOf(collect({first, second})).toEqualTypeOf<
		Result<{first: number; second: string}, RangeError | TypeError>
	>();

	const third = {ok: true, value: true} as ResultLike<boolean, SyntaxError>;

	expectTypeOf(collect([first, third])).toEqualTypeOf<
		Result<[number, boolean], SyntaxError | TypeError>
	>();

	expectTypeOf(collect({first, third})).toEqualTypeOf<
		Result<{first: number; third: boolean}, SyntaxError | TypeError>
	>();

	expectTypeOf(collect([attempt(() => 123), attempt(() => '')])).toEqualTypeOf<
		Result<[number, string], Error>
	>();

	expectTypeOf(collect({first: attempt(() => 123)})).toEqualTypeOf<
		Result<{first: number}, Error>
	>();

	// @ts-expect-error Missing value
	collect([{ok: true}]);
});

test('error & ok', () => {
	expectTypeOf(error(returnsAny())).toEqualTypeOf<AsyncErr<never, any> | Err<never, any>>();
	expectTypeOf(error(returnsBoolean())).toEqualTypeOf<Err<never, boolean>>();

	expectTypeOf(error(returnsMixed())).toEqualTypeOf<AsyncErr<never, number> | Err<never, number>>();

	expectTypeOf(error(null as never)).toEqualTypeOf<Err<never, never>>();
	expectTypeOf(error(returnsNeverAsync())).toEqualTypeOf<AsyncErr<never, never>>();

	expectTypeOf(ok(returnsAny())).toEqualTypeOf<AsyncOk<any> | Ok<any>>();
	expectTypeOf(ok(returnsBoolean())).toEqualTypeOf<Ok<boolean>>();
	expectTypeOf(ok(returnsMixed())).toEqualTypeOf<AsyncOk<number> | Ok<number>>();
	expectTypeOf(ok(null as never)).toEqualTypeOf<Ok<never>>();
	expectTypeOf(ok(returnsNeverAsync())).toEqualTypeOf<AsyncOk<never>>();
});

test('error.and & ok.and', () => {
	expectTypeOf(e.and(returnsAny)).toEqualTypeOf<Err<any, Error>>();
	expectTypeOf(e.and(returnsBoolean)).toEqualTypeOf<Err<boolean, Error>>();
	expectTypeOf(e.and(returnsMixed)).toEqualTypeOf<Err<number, Error>>();
	expectTypeOf(e.and(returnsNever)).toEqualTypeOf<Err<never, Error>>();

	expectTypeOf(v.and(returnsAny)).toEqualTypeOf<
		AsyncResult<unknown, unknown> | Result<unknown, unknown>
	>();

	expectTypeOf(v.and(returnsBoolean)).toEqualTypeOf<Ok<boolean, Error>>();

	expectTypeOf(v.and(returnsMixed)).toEqualTypeOf<AsyncOk<number, Error> | Ok<number, Error>>();

	expectTypeOf(v.and(returnsNever)).toEqualTypeOf<Ok<never, Error>>();
	expectTypeOf(v.and(returnsNeverAsync)).toEqualTypeOf<AsyncOk<never, Error>>();
});

test('error.mapError', () => {
	expectTypeOf(e.mapError(returnsAny)).toEqualTypeOf<AsyncErr<string, any> | Err<string, any>>();

	expectTypeOf(e.mapError(returnsBoolean)).toEqualTypeOf<Err<string, boolean>>();

	expectTypeOf(e.mapError(returnsMixed)).toEqualTypeOf<
		AsyncErr<string, number> | Err<string, number>
	>();

	expectTypeOf(e.mapError(returnsNever)).toEqualTypeOf<Err<string, never>>();
	expectTypeOf(e.mapError(returnsNeverAsync)).toEqualTypeOf<AsyncErr<string, never>>();
});

test('error.or', () => {
	expectTypeOf(e.or(returnsAny)).toEqualTypeOf<
		AsyncResult<unknown, unknown> | Result<unknown, unknown>
	>();

	expectTypeOf(e.or(returnsBoolean)).toEqualTypeOf<Ok<boolean, never>>();

	expectTypeOf(e.or(returnsMixed)).toEqualTypeOf<AsyncOk<number, never> | Ok<number, never>>();

	expectTypeOf(e.or(returnsNever)).toEqualTypeOf<Ok<never, never>>();
	expectTypeOf(e.or(returnsNeverAsync)).toEqualTypeOf<AsyncOk<never, never>>();
});

test('ok.map', () => {
	expectTypeOf(v.map(returnsAny)).toEqualTypeOf<AsyncOk<any, Error> | Ok<any, Error>>();
	expectTypeOf(v.map(returnsBoolean)).toEqualTypeOf<Ok<boolean, Error>>();

	expectTypeOf(v.map(returnsMixed)).toEqualTypeOf<AsyncOk<number, Error> | Ok<number, Error>>();

	expectTypeOf(v.map(returnsNever)).toEqualTypeOf<Ok<never, Error>>();
	expectTypeOf(v.map(returnsNeverAsync)).toEqualTypeOf<AsyncOk<never, Error>>();
});

test('tap', () => {
	type Both = AsyncOk<string, Error> | Result<string>;

	expectTypeOf(tap(result, returnsAny)).toEqualTypeOf<Both>();
	expectTypeOf(tap(result, returnsBoolean)).toEqualTypeOf<Result<string>>();
	expectTypeOf(tap(result, returnsMixed)).toEqualTypeOf<Both>();
	expectTypeOf(tap(result, returnsNever)).toEqualTypeOf<Result<string>>();

	expectTypeOf(tap(resultLike, returnsBoolean)).toEqualTypeOf<Result<string>>();
	expectTypeOf(tap(resultLike, returnsMixed)).toEqualTypeOf<Both>();

	expectTypeOf(v.tap(returnsMixed)).toEqualTypeOf<AsyncOk<string, Error> | Ok<string, Error>>();

	expectTypeOf(v.tap(returnsNever)).toEqualTypeOf<Ok<string, Error>>();
});

test('tapError', () => {
	type Both = AsyncErr<string, Error> | Result<string>;

	expectTypeOf(tapError(result, returnsAny)).toEqualTypeOf<Both>();
	expectTypeOf(tapError(result, returnsBoolean)).toEqualTypeOf<Result<string>>();
	expectTypeOf(tapError(result, returnsMixed)).toEqualTypeOf<Both>();
	expectTypeOf(tapError(result, returnsNever)).toEqualTypeOf<Result<string>>();

	expectTypeOf(tapError(resultLike, returnsBoolean)).toEqualTypeOf<Result<string>>();
	expectTypeOf(tapError(resultLike, returnsMixed)).toEqualTypeOf<Both>();

	expectTypeOf(e.tapError(returnsMixed)).toEqualTypeOf<
		AsyncErr<string, Error> | Err<string, Error>
	>();

	expectTypeOf(e.tapError(returnsNever)).toEqualTypeOf<Err<string, Error>>();
});
