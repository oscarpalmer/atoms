import type {BuiltIns, GenericCallback, Simplify, TypedArray} from '../misc.model';

// #region Types

/**
 * Is the value a callback? _(ignoring nullish values)_
 */
type IsCallback<Value> =
	IsUnknownOrAny<Value> extends true
		? false
		: [NonNullable<Value>] extends [never]
			? false
			: [NonNullable<Value>] extends [GenericCallback]
				? true
				: false;

/**
 * Is the value `any` or `unknown`?
 *
 * _(`unknown extends Value` alone is also true for all-optional object types when `strictNullChecks` is off, so keyless types are required for `unknown`)_
 */
type IsUnknownOrAny<Value> = 0 extends 1 & Value
	? true
	: unknown extends Value
		? [keyof Value] extends [never]
			? true
			: false
		: false;

/**
 * Keys of an object that are not from index signatures
 */
type LiteralKeys<Value> = keyof {
	[Key in keyof Value as {} extends Record<Key, unknown> ? never : Key]: unknown;
};

/**
 * Nested keys of an object _(up to `Depth` levels deep, default 5)_
 *
 * _(Properties with callbacks as values are not included)_
 */
export type NestedKeys<Value extends object, Depth extends number = 5> = _NestedKeys<
	Value,
	Depth,
	[],
	false
>;

// `Callbacks` keeps properties with callbacks as values, for `Smushed`
type _NestedArrayKeys<
	Value extends readonly unknown[],
	Depth extends number,
	Count extends unknown[],
	Callbacks extends boolean,
> = number extends Value['length']
	? _NestedKey<`${number}`, Value[number], Depth, Count, Callbacks>
	: {
			[Key in keyof Value]-?: Key extends `${number}`
				? _NestedKey<Key, Value[Key], Depth, Count, Callbacks>
				: never;
		}[number];

type _NestedKey<
	Key extends number | string,
	Child,
	Depth extends number,
	Count extends unknown[],
	Callbacks extends boolean,
> =
	| `${Key}`
	| (NonNullable<Child> extends infer Inner
			? Inner extends NestedLeaf
				? never
				: Inner extends object
					? `${Key}.${_NestedKeys<Inner, Depth, [...Count, unknown], Callbacks>}`
					: never
			: never);

type _NestedKeys<
	Value,
	Depth extends number,
	Count extends unknown[],
	Callbacks extends boolean,
> = Count['length'] extends Depth
	? never
	: IsUnknownOrAny<Value> extends true
		? string
		: Value extends NestedLeaf
			? never
			: Value extends readonly unknown[]
				? _NestedArrayKeys<Value, Depth, Count, Callbacks>
				: Value extends object
					? _NestedObjectKeys<Value, Depth, Count, Callbacks>
					: never;

type _NestedObjectKeys<
	Value extends object,
	Depth extends number,
	Count extends unknown[],
	Callbacks extends boolean,
> = {
	[Key in keyof Value]-?: Key extends number | string
		? [Callbacks, IsCallback<Value[Key]>] extends [false, true]
			? never
			: _NestedKey<Key, Value[Key], Depth, Count, Callbacks>
		: never;
}[keyof Value];

/**
 * Values that are never recursed into
 */
type NestedLeaf =
	| ArrayBuffer
	| BuiltIns
	| GenericCallback
	| Promise<unknown>
	| ReadonlyMap<unknown, unknown>
	| ReadonlySet<unknown>
	| TypedArray
	| WeakMap<object, unknown>
	| WeakSet<object>;

/**
 * Value for a nested key of an object
 */
export type NestedValue<Value extends object, Path extends string> = _NestedValue<Value, Path>;

/**
 * Nested _(keyed)_ values of an object _(up to `Depth` levels deep, default 5)_
 */
export type NestedValues<Value extends object, Depth extends number = 5> = Simplify<{
	[Path in NestedKeys<Value, Depth>]: NestedValue<Value, Path>;
}>;

type _NestedValue<Value, Path extends string> =
	IsUnknownOrAny<Value> extends true
		? Value
		: Value extends null | undefined
			? undefined
			: Path extends `${infer ItemKey}.${infer Rest}`
				? _NestedValue<_NestedValueItem<Value, ItemKey>, Rest>
				: _NestedValueItem<Value, Path>;

type _NestedValueItem<Value, ItemKey extends string> = ItemKey extends keyof Value
	? _NestedValueProperty<Value, ItemKey>
	: ItemKey extends `${infer Index extends number}`
		? Index extends keyof Value
			? _NestedValueProperty<Value, Index>
			: undefined
		: undefined;

// Index signatures _(including array indices)_ may not have a value for the key
type _NestedValueProperty<Value, Key extends keyof Value> =
	Key extends LiteralKeys<Value> ? Value[Key] : Value[Key] | undefined;

/**
 * A smushed object, with all nested objects flattened into a single level, using dot notation keys
 *
 * _(Class instances are typed as flattened, even though `smush` keeps them as values)_
 */
export type Smushed<Value extends object> = Simplify<{
	[Path in _NestedKeys<Value, 5, [], true>]: NestedValue<Value, Path>;
}>;

// #endregion
