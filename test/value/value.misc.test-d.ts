import {expectTypeOf, test} from 'vite-plus/test';
import {shake, smush} from '../../src';

test('shake', () => {
	const shaken = shake(
		{} as {
			both: string | undefined;
			nullable: string | null;
			optional?: number;
			required: boolean;
			undefined: undefined;
		},
	);

	expectTypeOf(shaken).toEqualTypeOf<{
		both?: string;
		nullable: string | null;
		optional?: number;
		required: boolean;
	}>();
});

test('smush', () => {
	const smushed = smush({first: {second: {third: 'value'}}, fourth: 123});

	expectTypeOf(smushed).toEqualTypeOf<{
		first: {second: {third: string}};
		'first.second': {third: string};
		'first.second.third': string;
		fourth: number;
	}>();
});

test('smush: callbacks', () => {
	type Data = {nested: {callback: () => number; value: string}};

	expectTypeOf(smush({} as Data)).toEqualTypeOf<{
		nested: {callback: () => number; value: string};
		'nested.callback': () => number;
		'nested.value': string;
	}>();
});

test('smush: interfaces', () => {
	interface Data {
		nested: {value: number};
	}

	expectTypeOf(smush({} as Data)).toEqualTypeOf<{
		nested: {value: number};
		'nested.value': number;
	}>();
});
