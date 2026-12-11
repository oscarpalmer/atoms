import type {Constructor} from '../misc.model';

// #region Types

/**
 * How an instance is cloned: `custom` instances are cloned property-by-property, `native` instances use `structuredClone`, and `uncloneable` instances are returned as-is _(after `structuredClone` has failed for its constructor)_
 */
export type CloneInstanceType = 'custom' | 'native' | 'uncloneable';

export type CloneOptions = {
	/**
	 * Copy functions instead of returning `undefined`? _(defaults to `false`)_
	 */
	copyFunctions?: boolean;
	/**
	 * Copy symbols instead of returning `Symbol(description)`? _(defaults to `false`)_
	 */
	copySymbols?: boolean;
};

export type CloneParameters = {
	options: Required<CloneOptions>;
	references: Map<unknown, unknown>;
};

/**
 * A cloning function with predefined options
 */
export type Cloner = {
	/**
	 * Clone any kind of value
	 *
	 * @param value Value to clone
	 * @returns Cloned value
	 */
	clone<Value>(value: Value): Value;

	/**
	 * Deregister a clone handler for a specific class
	 *
	 * _Available as `deregisterCloner` and `template.deregister`_
	 *
	 * @param constructor Class constructor
	 */
	deregister<Instance>(constructor: Constructor<Instance>): void;

	/**
	 * Register a clone handler for a specific class
	 *
	 * _Available as `registerCloner` and `template.register`_
	 *
	 * @param constructor Class constructor
	 * @param handler Method name or clone function _(defaults to method name `clone`)_
	 */
	register<Instance>(
		constructor: Constructor<Instance>,
		handler?: string | ((value: Instance) => Instance),
	): void;
};

export type InternalCloner = {
	[CLONE_SYMBOL]: Required<CloneOptions>;
} & Cloner;

// #endregion

// #region Variables

export const CLONE_INSTANCE_CUSTOM = 'custom';

export const CLONE_INSTANCE_NATIVE = 'native';

export const CLONE_INSTANCE_UNCLONEABLE = 'uncloneable';

export const CLONE_NAME = 'clone';

export const CLONE_OPTIONS_ALL: Required<CloneOptions> = {
	copyFunctions: true,
	copySymbols: true,
};

export const CLONE_OPTIONS_DEFAULT: Required<CloneOptions> = {
	copyFunctions: false,
	copySymbols: false,
};

export const CLONE_OPTIONS_FUNCTION: Required<CloneOptions> = {
	copyFunctions: true,
	copySymbols: false,
};

export const CLONE_OPTIONS_SYMBOL: Required<CloneOptions> = {
	copyFunctions: false,
	copySymbols: true,
};

export const CLONE_EXPRESSION_NATIVE: RegExp = /\{\s*\[native code\]\s*\}\s*$/;

export const CLONE_MAX_DEPTH = 1_000;

export const CLONE_SYMBOL: unique symbol = Symbol(CLONE_NAME);

// #endregion
