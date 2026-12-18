import {expectTypeOf, test} from 'vite-plus/test';
import {getValue, setValue, type NestedKeys, type PlainObject} from '../../src';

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

	// Array indices may be out of bounds
	expectTypeOf(getValue(data, 'list.0')).toEqualTypeOf<{id: number} | undefined>();
	expectTypeOf(getValue(data, 'list.0.id')).toEqualTypeOf<number | undefined>();

	// Unknown paths are allowed but not typed
	expectTypeOf(getValue(data, 'unknown')).toEqualTypeOf<unknown>();
});

test('getValue: index signatures', () => {
	const value = {} as {
		any: any;
		numbers: Record<number, {id: number}>;
		strings: Record<string, number>;
	};

	expectTypeOf(getValue(value, 'any.anything')).toEqualTypeOf<any>();
	expectTypeOf(getValue(value, 'numbers.1')).toEqualTypeOf<{id: number} | undefined>();
	expectTypeOf(getValue(value, 'numbers.1.id')).toEqualTypeOf<number | undefined>();
	expectTypeOf(getValue(value, 'strings.key')).toEqualTypeOf<number | undefined>();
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
});

test('NestedKeys', () => {
	expectTypeOf<NestedKeys<Data>>().toEqualTypeOf<
		| 'list'
		| `list.${number}`
		| `list.${number}.id`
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
	expectTypeOf<NestedKeys<Deep, 2>>().toEqualTypeOf<'a' | 'a.b'>();
});

test('NestedKeys: any', () => {
	expectTypeOf<NestedKeys<{any: any; value: string}>>().toEqualTypeOf<
		'any' | `any.${string}` | 'value'
	>();
});

test('NestedKeys: index signatures', () => {
	expectTypeOf<NestedKeys<PlainObject>>().toEqualTypeOf<string>();
	expectTypeOf<
		NestedKeys<{[key: string]: unknown; known: {value: number}}>
	>().toEqualTypeOf<string>();

	expectTypeOf<
		NestedKeys<{numbers: Record<number, {id: number}>; strings: Record<string, number>}>
	>().toEqualTypeOf<
		'numbers' | `numbers.${number}` | `numbers.${number}.id` | 'strings' | `strings.${string}`
	>();
});

test('NestedKeys: interfaces', () => {
	interface Nested {
		value: number;
	}

	interface Root {
		nested: Nested;
	}

	const root = {} as Root;

	expectTypeOf<NestedKeys<Root>>().toEqualTypeOf<'nested' | 'nested.value'>();
	expectTypeOf(getValue(root, 'nested.value')).toEqualTypeOf<number>();
	expectTypeOf(setValue(root, 'nested.value', 123)).toEqualTypeOf<Root>();
});

test('NestedKeys: leaves', () => {
	expectTypeOf<
		NestedKeys<{
			buffer: ArrayBuffer;
			callback: () => void;
			date: Date;
			map: Map<string, {value: number}>;
			nothing: null;
			optionalCallback?: () => void;
			promise: Promise<{value: number}>;
			set: Set<{value: number}>;
		}>
	>().toEqualTypeOf<'buffer' | 'date' | 'map' | 'nothing' | 'promise' | 'set'>();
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

	// @ts-expect-error Testing invalid value for array index
	setValue(data, 'list.0.id', 'invalid');
});

test('setValue: loose', () => {
	const key = 'key' as string;
	const record = {} as Record<string, unknown>;

	setValue(data, key, 'anything');
	setValue(data, 'Nested.Required.Value', 'anything', true);
	setValue(data, 'unknown', 'anything');
	setValue(record, 'first.second', 'anything');

	expectTypeOf(getValue(record, 'first.second')).toEqualTypeOf<unknown>();

	function generic<Value extends PlainObject>(value: Value): void {
		setValue(value, key, 'anything');
	}

	expectTypeOf(generic).toBeFunction();
});
