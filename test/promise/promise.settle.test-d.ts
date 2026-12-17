import {expectTypeOf, test} from 'vite-plus/test';
import {settle, type FulfilledPromise, type RejectedPromise} from '../../src';

type Settled<Value> = FulfilledPromise<Value> | RejectedPromise;

declare const number: Promise<number>;
declare const string: Promise<string>;

test('bail', () => {
	expectTypeOf(settle([number, string], 'bail')).toEqualTypeOf<Promise<[number, string]>>();

	expectTypeOf(settle({number, string}, 'bail')).toEqualTypeOf<
		Promise<{number: number; string: string}>
	>();
});

test('complete', () => {
	expectTypeOf(settle([number, string])).toEqualTypeOf<
		Promise<[Settled<number>, Settled<string>]>
	>();

	expectTypeOf(settle({number, string}, 'complete')).toEqualTypeOf<
		Promise<{number: Settled<number>; string: Settled<string>}>
	>();
});
