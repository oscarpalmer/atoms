import {expectTypeOf, test} from 'vite-plus/test';
import {freeze} from '../../src';

type Item = {nested: {value: number}};

type FrozenItem = {readonly nested: {readonly value: number}};

declare const item: Item;

test('freeze: arrays', () => {
	const tuple: [Item, string] = [item, ''];

	expectTypeOf(freeze([item])).toEqualTypeOf<readonly FrozenItem[]>();
	expectTypeOf(freeze([[item]])).toEqualTypeOf<ReadonlyArray<readonly FrozenItem[]>>();
	expectTypeOf(freeze({list: [item]})).toEqualTypeOf<{readonly list: readonly FrozenItem[]}>();

	expectTypeOf(freeze({tuple})).toEqualTypeOf<{
		readonly tuple: readonly [FrozenItem, string];
	}>();
});

test('freeze: collections', () => {
	expectTypeOf(freeze(new Map([['key', [item]]]))).toEqualTypeOf<
		ReadonlyMap<string, readonly FrozenItem[]>
	>();

	expectTypeOf(freeze(new Set([[item]]))).toEqualTypeOf<ReadonlySet<readonly FrozenItem[]>>();
});

test('freeze: unknown values', () => {
	expectTypeOf(freeze([] as any[])).toEqualTypeOf<readonly any[]>();

	expectTypeOf(freeze({} as {any: any; unknown: unknown})).toEqualTypeOf<{
		readonly any: any;
		readonly unknown: unknown;
	}>();
});
