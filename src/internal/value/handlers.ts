import type {Constructor, GenericCallback} from '../../models/misc.model';
import type {
	BaseHandler,
	BaseHandlerOptions,
	CompareHandler,
	Constructable,
	Handleable,
	ValueHandler,
} from '../../models/value/value.handler.model';
import {isNonConstructor} from '../is';

// #region Instances

function BaseHandler(this: BaseHandler, owner: GenericCallback, options: BaseHandlerOptions): void {
	this.handlers = new WeakMap<Constructor, string | GenericCallback>();
	this.owner = owner;
	this.options = options;
}

BaseHandler.prototype.deregister = deregisterHandler;
BaseHandler.prototype.get = getHandler;
BaseHandler.prototype.register = registerHandler;

function CompareHandler(this: CompareHandler<unknown>, base: BaseHandler): void {
	this.base = base;
}

CompareHandler.prototype.handle = handleComparison;

function ValueHandler(this: ValueHandler, value: BaseHandler): void {
	this.base = value;
}

ValueHandler.prototype.handle = handleValue;

// #endregion

// #region Functions

function createBaseHandler(owner: GenericCallback, options: BaseHandlerOptions) {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new BaseHandler(owner, options);
}

export function createCompareHandler<Value>(
	owner: GenericCallback,
	options: BaseHandlerOptions,
): CompareHandler<Value> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new CompareHandler(createBaseHandler(owner, options));
}

export function createValueHandler(
	owner: GenericCallback,
	options: BaseHandlerOptions,
): ValueHandler {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new ValueHandler(createBaseHandler(owner, options));
}

function deregisterHandler(this: BaseHandler, value: WeakKey) {
	this.handlers.delete(value);
}

function getHandler(
	this: BaseHandler,
	first: unknown,
	second: unknown,
): string | GenericCallback | undefined {
	if (
		isConstructable(first) &&
		isConstructable(second) &&
		first.constructor === second.constructor
	) {
		return this.handlers.get(first.constructor);
	}

	return undefined;
}

function handleComparison(
	this: CompareHandler<unknown>,
	first: unknown,
	second: unknown,
	parameter?: unknown,
): unknown {
	const handler = this.base.get(first, second);

	if (handler == null) {
		return this.base.options.callback(first, second, parameter);
	}

	return typeof handler === 'function'
		? handler(first, second)
		: (first as Handleable)[handler](second);
}

function isConstructable(value: unknown): value is Constructable {
	return typeof value === 'object' && value !== null;
}

function registerHandler(
	this: BaseHandler,
	constructor: Constructor,
	handler?: string | GenericCallback,
) {
	if (isNonConstructor(constructor) || handler === this.owner) {
		return;
	}

	let actual: string | GenericCallback | undefined = handler ?? this.options.method;

	if (typeof actual !== 'function' && typeof actual !== 'string') {
		return;
	}

	if (typeof actual === 'string') {
		actual = typeof constructor.prototype[actual] === 'function' ? actual : undefined;
	}

	if (actual != null) {
		this.handlers.set(constructor, actual);
	}
}

function handleValue(
	this: ValueHandler,
	value: unknown,
	parameters: unknown,
	depth: number,
): unknown {
	// Only called with non-null objects _(clone checks before calling)_
	const handler = this.base.handlers.get((value as Constructable).constructor);

	if (handler == null) {
		return this.base.options.callback(value, parameters, depth);
	}

	return typeof handler === 'function' ? handler(value) : (value as any)[handler]();
}

// #endregion
