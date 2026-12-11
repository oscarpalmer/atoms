import {PROPERTY_PROTO} from '../internal/constants';
import {isPlainObject, isTypedArray} from '../internal/is';
import {createValueHandler} from '../internal/value/handlers';
import type {Constructor, PlainObject, TypedArray} from '../models/misc.model';
import {
	CLONE_EXPRESSION_NATIVE,
	CLONE_INSTANCE_CUSTOM,
	CLONE_INSTANCE_NATIVE,
	CLONE_INSTANCE_UNCLONEABLE,
	CLONE_MAX_DEPTH,
	CLONE_NAME,
	CLONE_OPTIONS_ALL,
	CLONE_OPTIONS_DEFAULT,
	CLONE_OPTIONS_FUNCTION,
	CLONE_OPTIONS_SYMBOL,
	CLONE_SYMBOL,
	type CloneInstanceType,
	type CloneOptions,
	type CloneParameters,
	type Cloner,
	type InternalCloner,
} from '../models/value/value.clone.model';
import type {ValueHandler} from '../models/value/value.handler.model';

// #region Instances

function Cloner(this: InternalCloner, options: Required<CloneOptions>): void {
	this[CLONE_SYMBOL] = options;
}

Cloner.prototype.clone = cloneFromCloner;
Cloner.prototype.deregister = deregisterCloner;
Cloner.prototype.register = registerCloner;

// #endregion

// #region Functions

/**
 * Clone any kind of value _(deeply, if needed)_
 *
 * @param value Value to clone
 * @param options Clone options
 * @returns Cloned value
 */
export function clone<Value>(value: Value, options?: CloneOptions): Value;

export function clone(value: unknown, options?: unknown): unknown {
	return cloneAny(value, 0, createCloneOptions(options));
}

function cloneAny(
	value: unknown,
	depth: number,
	options: Required<CloneOptions>,
	parameters?: CloneParameters,
): unknown {
	switch (typeof value) {
		case 'function':
			return options.copyFunctions ? value : undefined;

		case 'object':
			break;

		case 'symbol':
			return options.copySymbols ? value : Symbol(value.description);

		default:
			return value;
	}

	if (value === null) {
		return value;
	}

	if (value instanceof Date) {
		return new Date(value);
	}

	if (depth >= CLONE_MAX_DEPTH) {
		return value;
	}

	parameters ??= {
		options,
		references: new Map(),
	};

	const existing = parameters.references.get(value);

	if (existing !== undefined) {
		return existing;
	}

	switch (true) {
		case Array.isArray(value):
			return cloneArray(value, parameters, depth);

		case isPlainObject(value):
			return clonePlainObject(value, parameters, depth);

		case value instanceof ArrayBuffer:
			return cloneArrayBuffer(value, parameters);

		case value instanceof DataView:
			return cloneDataView(value, parameters);

		case value instanceof RegExp:
			return cloneRegularExpression(value, parameters);

		case value instanceof Map:
			return cloneMap(value, parameters, depth);

		case value instanceof Set:
			return cloneSet(value, parameters, depth);

		case HAS_NODE && value instanceof Node:
			return cloneNode(value, parameters);

		case isTypedArray(value):
			return cloneTypedArray(value, parameters);

		default:
			return cloneHandler.handle(value, parameters, depth);
	}
}

function cloneArray(value: unknown[], parameters: CloneParameters, depth: number): unknown[] {
	const {length} = value;

	// Filled in order, so dense arrays stay packed _(holes are only created when the original has them)_
	const cloned: unknown[] = [];

	parameters.references.set(value, cloned);

	for (let index = 0; index < length; index += 1) {
		if (index in value) {
			cloned[index] = cloneAny(value[index], depth + 1, parameters.options, parameters);
		}
	}

	// Trailing holes are never assigned, so the length must be set explicitly
	if (cloned.length !== length) {
		cloned.length = length;
	}

	return cloned;
}

function cloneArrayBuffer(value: ArrayBuffer, parameters: CloneParameters): ArrayBuffer {
	const cloned = new ArrayBuffer(value.byteLength);

	new Uint8Array(cloned).set(new Uint8Array(value));

	parameters.references.set(value, cloned);

	return cloned;
}

function cloneDataView(value: DataView, parameters: CloneParameters): DataView {
	const buffer = cloneArrayBuffer(value.buffer as ArrayBuffer, parameters);

	const cloned = new DataView(buffer, value.byteOffset, value.byteLength);

	parameters.references.set(value, cloned);

	return cloned;
}

function cloneFromCloner(this: InternalCloner, value: unknown): unknown {
	return cloneAny(value, 0, this[CLONE_SYMBOL]);
}

function cloneInstance(
	value: object,
	prototype: object | null,
	parameters: CloneParameters,
	depth: number,
): object {
	const cloned = Object.create(prototype) as PlainObject;

	parameters.references.set(value, cloned);

	// Faster than `Reflect.ownKeys`, with the same order _(strings, then symbols)_
	cloneInstanceProperties(
		value,
		Object.getOwnPropertyNames(value),
		cloned,
		prototype,
		parameters,
		depth,
	);
	cloneInstanceProperties(
		value,
		Object.getOwnPropertySymbols(value),
		cloned,
		prototype,
		parameters,
		depth,
	);

	return cloned;
}

function cloneInstanceProperties(
	value: object,
	keys: PropertyKey[],
	cloned: PlainObject,
	prototype: object | null,
	parameters: CloneParameters,
	depth: number,
): void {
	const {length} = keys;

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];
		const descriptor = Object.getOwnPropertyDescriptor(value, key)!;

		if (!('value' in descriptor)) {
			Object.defineProperty(cloned, key, descriptor);

			continue;
		}

		descriptor.value = cloneAny(descriptor.value, depth + 1, parameters.options, parameters);

		// Assignment is much faster than `defineProperty`, but only equivalent for a regular
		// data property that cannot hit an inherited setter or read-only property
		if (
			descriptor.configurable &&
			descriptor.enumerable &&
			descriptor.writable &&
			(prototype === null || !(key in prototype))
		) {
			cloned[key as never] = descriptor.value as never;
		} else {
			Object.defineProperty(cloned, key, descriptor);
		}
	}
}

function cloneMap(
	map: Map<unknown, unknown>,
	parameters: CloneParameters,
	depth: number,
): Map<unknown, unknown> {
	const cloned = new Map<unknown, unknown>();

	parameters.references.set(map, cloned);

	for (const [key, value] of map) {
		cloned.set(
			cloneAny(key, depth + 1, parameters.options, parameters),
			cloneAny(value, depth + 1, parameters.options, parameters),
		);
	}

	return cloned;
}

function cloneNode(node: Node, parameters: CloneParameters): Node {
	const cloned = node.cloneNode(true);

	parameters.references.set(node, cloned);

	return cloned;
}

function clonePlainObject(
	value: PlainObject,
	parameters: CloneParameters,
	depth: number,
): PlainObject {
	const cloned: PlainObject = {};

	parameters.references.set(value, cloned);

	const keys = Object.keys(value);
	const {length} = keys;

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];
		const clonedValue = cloneAny(value[key], depth + 1, parameters.options, parameters);

		if (key === PROPERTY_PROTO) {
			// Plain assignment would replace the clone's prototype, not copy an own key
			Object.defineProperty(cloned, key, {
				configurable: true,
				enumerable: true,
				value: clonedValue,
				writable: true,
			});
		} else {
			cloned[key] = clonedValue;
		}
	}

	const symbols = Object.getOwnPropertySymbols(value);
	const symbolsLength = symbols.length;

	for (let index = 0; index < symbolsLength; index += 1) {
		const symbol = symbols[index];

		if (Object.prototype.propertyIsEnumerable.call(value, symbol)) {
			cloned[symbol as never] = cloneAny(
				value[symbol as never],
				depth + 1,
				parameters.options,
				parameters,
			);
		}
	}

	return cloned;
}

function cloneRegularExpression(value: RegExp, parameters: CloneParameters): RegExp {
	const cloned = new RegExp(value.source, value.flags);

	cloned.lastIndex = value.lastIndex;

	parameters.references.set(value, cloned);

	return cloned;
}

function cloneSet(set: Set<unknown>, parameters: CloneParameters, depth: number): Set<unknown> {
	const cloned = new Set<unknown>();

	parameters.references.set(set, cloned);

	for (const value of set) {
		cloned.add(cloneAny(value, depth + 1, parameters.options, parameters));
	}

	return cloned;
}

function cloneTypedArray(value: TypedArray, parameters: CloneParameters): TypedArray {
	const cloned = new (value.constructor as new (...args: unknown[]) => TypedArray)(value);

	parameters.references.set(value, cloned);

	return cloned;
}

/**
 * Copy any kind of value
 *
 * - Copies the value shallowly _(if possible)_, without copying or cloning nested values
 * - To copy a value deeply, use `clone` instead
 *
 * @param value Value to copy
 * @returns Copied value
 */
export function copy<Value>(value: Value): Value;

export function copy(value: unknown): unknown {
	if (typeof value !== 'object' || value === null) {
		return value;
	}

	switch (true) {
		case value instanceof Date:
			return new Date(value);

		case Array.isArray(value):
			return value.slice();

		case isPlainObject(value):
			return {...value};

		case value instanceof Map:
			return new Map(value);

		case value instanceof Set:
			return new Set(value);

		default:
			return value;
	}
}

function createCloneOptions(input?: unknown): Required<CloneOptions> {
	if (typeof input !== 'object' || input === null) {
		return CLONE_OPTIONS_DEFAULT;
	}

	const copyFunctions = (input as PlainObject).copyFunctions === true;
	const copySymbols = (input as PlainObject).copySymbols === true;

	if (copyFunctions) {
		return copySymbols ? CLONE_OPTIONS_ALL : CLONE_OPTIONS_FUNCTION;
	}

	return copySymbols ? CLONE_OPTIONS_SYMBOL : CLONE_OPTIONS_DEFAULT;
}

/**
 * Deregister a clone handler for a specific class
 *
 * _Available as `deregisterCloner` and `template.deregister`_
 *
 * @param constructor Class constructor
 */
export function deregisterCloner<Instance>(constructor: Constructor<Instance>): void {
	cloneHandler.base.deregister(constructor);
}

function getInstanceType(constructor: unknown): CloneInstanceType {
	if (typeof constructor !== 'function' || constructor === Object) {
		return CLONE_INSTANCE_CUSTOM;
	}

	let type = instanceTypes.get(constructor);

	if (type == null) {
		type = CLONE_EXPRESSION_NATIVE.test(Function.prototype.toString.call(constructor))
			? CLONE_INSTANCE_NATIVE
			: CLONE_INSTANCE_CUSTOM;

		instanceTypes.set(constructor, type);
	}

	return type;
}

/**
 * Create a cloner with predefined options
 *
 * _Available as `initializeCloner` and `clone.initialize`_
 *
 * @param options Clone options
 * @returns _Cloner_ instance
 */
export function initializeCloner(options?: CloneOptions): Cloner {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Cloner(createCloneOptions(options));
}

/**
 * Register a clone handler for a specific class
 *
 * _Available as `registerCloner` and `template.register`_
 *
 * @param constructor Class constructor
 * @param handler Method name or clone function _(defaults to method name `clone`)_
 */
export function registerCloner<Instance>(
	constructor: Constructor<Instance>,
	handler?: string | ((value: Instance) => Instance),
): void {
	cloneHandler.base.register(constructor, handler);
}

function tryStructuredClone(value: object, parameters: CloneParameters, depth: number): unknown {
	const prototype = Object.getPrototypeOf(value) as {constructor?: unknown} | null;
	const constructor = prototype?.constructor;
	const type = getInstanceType(constructor);

	if (type === CLONE_INSTANCE_CUSTOM) {
		return cloneInstance(value, prototype, parameters, depth);
	}

	let cloned: object = value;

	if (type === CLONE_INSTANCE_NATIVE) {
		try {
			cloned = structuredClone(value);
		} catch {
			// Throwing is expensive, so skip `structuredClone` for this constructor from now on
			instanceTypes.set(constructor as Function, CLONE_INSTANCE_UNCLONEABLE);
		}
	}

	parameters.references.set(value, cloned);

	return cloned;
}

// #endregion

// #region Variables

const HAS_NODE = typeof Node !== 'undefined';

const cloneHandler: ValueHandler = createValueHandler(clone, {
	callback: tryStructuredClone,
	method: CLONE_NAME,
});

const instanceTypes: WeakMap<Function, CloneInstanceType> = new WeakMap();

// #endregion

// #region Namespace

export declare namespace clone {
	export var deregister: typeof deregisterCloner;
	export var handlers: ValueHandler;
	export var initialize: typeof initializeCloner;
	export var register: typeof registerCloner;
}

// #endregion

// #region Initialization

clone.deregister = deregisterCloner;
clone.handlers = cloneHandler;
clone.initialize = initializeCloner;
clone.register = registerCloner;

// #endregion

// #region Exports

export type {CloneOptions, Cloner};

// #endregion
