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
