import {PROPERTY_PROTO} from '../internal/constants';
import {isArrayOrPlainObject, isTypedArray} from '../internal/is';
import {createValueHandler} from '../internal/value/handlers';
import type {ArrayOrPlainObject, Constructor, PlainObject, TypedArray} from '../models/misc.model';
import {
	CLONE_COPY_OPTIONS,
	CLONE_DEFAULT_OPTIONS,
	CLONE_EXPRESSION_NATIVE,
	CLONE_MAX_DEPTH,
	CLONE_NAME,
	CLONE_PRIMITIVES,
	CLONE_SYMBOL,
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
	return cloneAny(value, {copy: false} as CloneParameters, 0, options);
}

function cloneAny(
	value: unknown,
	parameters: CloneParameters,
	depth: number,
	options?: unknown,
): unknown {
	switch (true) {
		case value === null || CLONE_PRIMITIVES[typeof value as string]:
			return value;

		case value instanceof Date:
			return new Date(value);

		case typeof value === 'function': {
			parameters.options ??= createCloneOptions(options);

			return parameters.options.copyFunctions ? value : undefined;
		}

		case typeof value === 'symbol': {
			parameters.options ??= createCloneOptions(options);

			return parameters.options.copySymbols ? value : Symbol(value.description);
		}

		default:
			break;
	}

	parameters.options ??= createCloneOptions(options);
	parameters.references ??= new WeakMap();

	switch (true) {
		case parameters.references.has(value as object):
			return parameters.references!.get(value as object);

		case isArrayOrPlainObject(value):
			return cloneObject(value, parameters, depth);

		case value instanceof ArrayBuffer:
			return cloneArrayBuffer(value, parameters, depth);

		case value instanceof DataView:
			return cloneDataView(value, parameters, depth);

		case value instanceof RegExp:
			return cloneRegularExpression(value, parameters, depth);

		case value instanceof Map:
			return cloneMap(value, parameters, depth);

		case typeof Node !== 'undefined' && value instanceof Node:
			return cloneNode(value, parameters, depth);

		case value instanceof Set:
			return cloneSet(value, parameters, depth);

		case isTypedArray(value):
			return cloneTypedArray(value, parameters, depth);

		default:
			return parameters.copy ? value : clone.handlers.handle(value, parameters, depth);
	}
}

function cloneArrayBuffer(
	value: ArrayBuffer,
	parameters: CloneParameters,
	depth: number,
): ArrayBuffer {
	if (parameters.copy || depth >= CLONE_MAX_DEPTH) {
		return value;
	}

	const cloned = new ArrayBuffer(value.byteLength);

	new Uint8Array(cloned).set(new Uint8Array(value));

	parameters.references.set(value, cloned);

	return cloned;
}

function cloneDataView(value: DataView, parameters: CloneParameters, depth: number): DataView {
	if (parameters.copy || depth >= CLONE_MAX_DEPTH) {
		return value;
	}

	const buffer = cloneArrayBuffer(value.buffer as ArrayBuffer, parameters, depth);

	const cloned = new DataView(buffer, value.byteOffset, value.byteLength);

	parameters.references.set(value, cloned);

	return cloned;
}

function cloneFromCloner(this: Cloner, value: unknown): unknown {
	return cloneAny(
		value,
		{
			copy: false,
			options: (this as InternalCloner)[CLONE_SYMBOL],
		} as CloneParameters,
		0,
	);
}

function cloneInstance(value: object, parameters: CloneParameters, depth: number): object {
	const cloned = Object.create(Object.getPrototypeOf(value)) as object;

	parameters.references.set(value, cloned);

	const descriptors = Object.getOwnPropertyDescriptors(value);
	const keys = Reflect.ownKeys(descriptors);
	const {length} = keys;

	for (let index = 0; index < length; index += 1) {
		const key = keys[index];
		const descriptor = descriptors[key as keyof typeof descriptors];

		if ('value' in descriptor) {
			descriptor.value = cloneAny(descriptor.value, parameters, depth + 1);
		}

		Object.defineProperty(cloned, key, descriptor);
	}

	return cloned;
}

function cloneMap(
	map: Map<unknown, unknown>,
	parameters: CloneParameters,
	depth: number,
): Map<unknown, unknown> {
	if (depth >= CLONE_MAX_DEPTH) {
		return map;
	}

	if (parameters.copy) {
		return new Map(map);
	}

	const cloned = new Map<unknown, unknown>();

	parameters.references.set(map, cloned);

	for (const [key, value] of map.entries()) {
		cloned.set(cloneAny(key, parameters, depth + 1), cloneAny(value, parameters, depth + 1));
	}

	return cloned;
}

function cloneNode(node: Node, parameters: CloneParameters, depth: number): Node {
	if (parameters.copy || depth >= CLONE_MAX_DEPTH) {
		return node;
	}

	const cloned = node.cloneNode(true);

	parameters.references.set(node, cloned);

	return cloned;
}

function cloneObject(
	value: ArrayOrPlainObject,
	parameters: CloneParameters,
	depth: number,
): ArrayOrPlainObject {
	if (depth >= CLONE_MAX_DEPTH) {
		return value;
	}

	const isArray = Array.isArray(value);

	if (parameters.copy) {
		return isArray ? value.slice() : {...value};
	}

	const cloned = (isArray ? new Array(value.length) : {}) as PlainObject;
	const keys = isArray ? undefined : Reflect.ownKeys(value);
	const {length} = keys ?? (value as unknown[]);

	parameters.references.set(value, cloned);

	for (let index = 0; index < length; index += 1) {
		if (isArray && !(index in value)) {
			continue;
		}

		const key = keys?.[index] ?? index;

		if (!isArray && !Object.prototype.propertyIsEnumerable.call(value, key)) {
			continue;
		}

		const clonedValue = cloneAny((value as PlainObject)[key], parameters, depth + 1);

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

	return cloned;
}

function cloneRegularExpression(value: RegExp, parameters: CloneParameters, depth: number): RegExp {
	if (parameters.copy || depth >= CLONE_MAX_DEPTH) {
		return value;
	}

	const cloned = new RegExp(value.source, value.flags);

	cloned.lastIndex = value.lastIndex;

	parameters.references.set(value, cloned);

	return cloned;
}

function cloneSet(set: Set<unknown>, parameters: CloneParameters, depth: number): Set<unknown> {
	if (depth >= CLONE_MAX_DEPTH) {
		return set;
	}

	if (parameters.copy) {
		return new Set(set);
	}

	const cloned = new Set<unknown>();

	parameters.references.set(set, cloned);

	for (const value of set.values()) {
		cloned.add(cloneAny(value, parameters, depth + 1));
	}

	return cloned;
}

function cloneTypedArray(
	value: TypedArray,
	parameters: CloneParameters,
	depth: number,
): TypedArray {
	if (parameters.copy || depth >= CLONE_MAX_DEPTH) {
		return value;
	}

	const cloned = new (value.constructor as new (...args: unknown[]) => TypedArray)(value);

	parameters.references.set(value, cloned);

	return cloned as TypedArray;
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
	return cloneAny(
		value,
		{
			copy: true,
			options: CLONE_COPY_OPTIONS,
			references: undefined as never,
		},
		0,
	);
}

function createCloneOptions(input?: unknown): Required<CloneOptions> {
	if (typeof input !== 'object' || input === null) {
		return CLONE_DEFAULT_OPTIONS;
	}

	return {
		copyFunctions: (input as PlainObject).copyFunctions === true,
		copySymbols: (input as PlainObject).copySymbols === true,
	};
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

function isNativeInstance(value: object): boolean {
	const constructor = (Object.getPrototypeOf(value) as {constructor?: unknown} | null)?.constructor;

	if (typeof constructor !== 'function' || constructor === Object) {
		return false;
	}

	let native = nativeInstances.get(constructor);

	if (native == null) {
		native = CLONE_EXPRESSION_NATIVE.test(Function.prototype.toString.call(constructor));

		nativeInstances.set(constructor, native);
	}

	return native;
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
	if (depth >= CLONE_MAX_DEPTH) {
		return value;
	}

	if (!isNativeInstance(value)) {
		return cloneInstance(value, parameters, depth);
	}

	let cloned: object;

	try {
		cloned = structuredClone(value);
	} catch {
		cloned = value;
	}

	parameters.references.set(value, cloned);

	return cloned;
}

// #endregion

// #region Variables

const cloneHandler: ValueHandler = createValueHandler(clone, {
	callback: tryStructuredClone,
	method: CLONE_NAME,
});

const nativeInstances: WeakMap<Function, boolean> = new WeakMap();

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
