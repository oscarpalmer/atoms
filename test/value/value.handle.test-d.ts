import {expectTypeOf, test} from 'vite-plus/test';
import {getValue, setValue, type NestedKeys, type NestedValue, type PlainObject} from '../../src';

type Data = {
	list: Array<{id: number}>;
	nested: {
		optional?: {value: string};
		required: {value: number};
	};
	tuple: [{first: string}, boolean];
};

declare const data: Data;

test('getValue', () => {
	expectTypeOf(getValue(data, 'nested.required')).toEqualTypeOf<{value: number}>();
	expectTypeOf(getValue(data, 'nested.required.value')).toEqualTypeOf<number>();
	expectTypeOf(getValue(data, 'nested.optional.value')).toEqualTypeOf<string | undefined>();
	expectTypeOf(getValue(data, 'list')).toEqualTypeOf<Array<{id: number}>>();

	// Unknown paths, including array indices, are allowed but not typed
	expectTypeOf(getValue(data, 'list.0.id')).toEqualTypeOf<unknown>();
	expectTypeOf(getValue(data, 'unknown')).toEqualTypeOf<unknown>();
});

test('getValue: nullable & unions', () => {
	const value = {} as {
		both?: {value: boolean} | null;
		leaf: string | null;
		nullable: {value: number} | null;
		union: {first: number} | {second: string};
	};

	expectTypeOf(getValue(value, 'both.value')).toEqualTypeOf<boolean | undefined>();
	expectTypeOf(getValue(value, 'leaf')).toEqualTypeOf<string | null>();
	expectTypeOf(getValue(value, 'nullable')).toEqualTypeOf<{value: number} | null>();
	expectTypeOf(getValue(value, 'nullable.value')).toEqualTypeOf<number | undefined>();
	expectTypeOf(getValue(value, 'union.first')).toEqualTypeOf<number | undefined>();
	expectTypeOf(getValue(value, 'union.second')).toEqualTypeOf<string | undefined>();
});

test('getValue: numerical keys', () => {
	const value = {} as {
		object: {1: string; 2: {nested: boolean}};
		optional: [number, string?];
	};

	expectTypeOf(getValue(data, 'tuple.0')).toEqualTypeOf<{first: string}>();
	expectTypeOf(getValue(data, 'tuple.0.first')).toEqualTypeOf<string>();
	expectTypeOf(getValue(data, 'tuple.1')).toEqualTypeOf<boolean>();

	expectTypeOf(getValue(value, 'object.1')).toEqualTypeOf<string>();
	expectTypeOf(getValue(value, 'object.2.nested')).toEqualTypeOf<boolean>();
	expectTypeOf(getValue(value, 'optional.0')).toEqualTypeOf<number>();
	expectTypeOf(getValue(value, 'optional.1')).toEqualTypeOf<string | undefined>();

	// Array indices are not part of `NestedKeys`, but can still be used for `NestedValue`
	expectTypeOf<NestedValue<Data, 'list.0'>>().toEqualTypeOf<{id: number}>();
	expectTypeOf<NestedValue<Data, 'list.0.id'>>().toEqualTypeOf<number>();
});

test('NestedKeys', () => {
	expectTypeOf<NestedKeys<Data>>().toEqualTypeOf<
		| 'list'
		| 'nested'
		| 'nested.optional'
		| 'nested.optional.value'
		| 'nested.required'
		| 'nested.required.value'
		| 'tuple'
		| 'tuple.0'
		| 'tuple.0.first'
		| 'tuple.1'
	>();
});

test('NestedKeys: depth', () => {
	type Deep = {a: {b: {c: {d: {e: {f: number}}}}}};

	expectTypeOf<NestedKeys<Deep>>().toEqualTypeOf<'a' | 'a.b' | 'a.b.c' | 'a.b.c.d' | 'a.b.c.d.e'>();
});

test('setValue', () => {
	expectTypeOf(setValue(data, 'nested.required.value', 123)).toEqualTypeOf<Data>();

	setValue(data, 'nested.required.value', current => {
		expectTypeOf(current).toEqualTypeOf<number>();

		return current + 1;
	});
});

test('setValue: invalid', () => {
	// @ts-expect-error Testing invalid value
	setValue(data, 'nested.required.value', 'invalid');

	// @ts-expect-error Testing invalid value when ignoring case
	setValue(data, 'nested.required.value', 'invalid', true);

	// @ts-expect-error Testing invalid value from updater
	setValue(data, 'nested.required.value', () => 'invalid');

	// @ts-expect-error Testing invalid value for tuple position
	setValue(data, 'tuple.1', 'invalid');
});

test('setValue: loose', () => {
	const key = 'key' as string;
	const record = {} as Record<string, unknown>;

	setValue(data, key, 'anything');
	setValue(data, 'list.0.id', 'anything');
	setValue(data, 'Nested.Required.Value', 'anything', true);
	setValue(data, 'unknown', 'anything');
	setValue(record, 'first.second', 'anything');

	expectTypeOf(getValue(record, 'first.second')).toEqualTypeOf<unknown>();

	function generic<Value extends PlainObject>(value: Value): void {
		setValue(value, key, 'anything');
	}

	expectTypeOf(generic).toBeFunction();
});
