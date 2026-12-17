import {expect, test} from 'vite-plus/test';
import {
	clone,
	copy,
	deregisterCloner,
	isPlainObject,
	isTaggedError,
	type PlainObject,
} from '../../src';
import {TestCloneItem} from '../.fixtures/clone.fixture';
import {TestNotFoundError} from '../.fixtures/result.fixture';

test('instance', () => {
	const original = new TestCloneItem(1, 'Hello');

	let cloned = clone(original);
	let copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.register(TestCloneItem);

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(cloned.id).toBe(original.id);
	expect(cloned.name).toBe('clone');
	expect(copied).toBe(original);

	clone.register(TestCloneItem, 'custom');

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(cloned.id).toBe(original.id);
	expect(cloned.name).toBe('custom');
	expect(copied).toBe(original);

	clone.register(TestCloneItem, value => new TestCloneItem(value.id, 'callback'));

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(cloned.id).toBe(original.id);
	expect(cloned.name).toBe('callback');
	expect(copied).toBe(original);

	clone.deregister(TestCloneItem);

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.register(TestCloneItem, 'nonExistentMethod');

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	deregisterCloner(TestCloneItem);

	clone.register(TestCloneItem, clone);

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.register(TestCloneItem, 123 as never);

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.register(123 as never, 'custom');

	cloned = clone(original);
	copied = copy(original);

	expect(cloned).not.toBe(original);
	expect(isPlainObject(cloned)).toBe(false);
	expect(cloned).toBeInstanceOf(TestCloneItem);
	expect(copied).toBe(original);

	clone.deregister(123 as never);
});

test('instance: constructor is not a function', () => {
	function Test() {}
	Test.prototype.constructor = 'bad';

	// @ts-expect-error Testing old school constructor assignment
	const original = new Test();

	const cloned = clone(original);

	expect(cloned).toEqual(original);
	expect(cloned).not.toBe(original);
});

test('instance: own properties', () => {
	const original = new TestCloneItem(1, 'Hello') as TestCloneItem & {
		nested: {value: number};
		readonly computed: string;
	};

	const getter = () => original.name.toUpperCase();

	original.nested = {value: 1};

	Object.defineProperty(original, 'computed', {enumerable: true, get: getter});

	const cloned = clone(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(TestCloneItem);

	// Data properties are cloned, accessors are kept as they are
	expect(cloned.nested).toEqual(original.nested);
	expect(cloned.nested).not.toBe(original.nested);

	expect(Object.getOwnPropertyDescriptor(cloned, 'computed')?.get).toBe(getter);
	expect(cloned.computed).toBe('HELLO');
});

test('instance: descriptors', () => {
	const symbol = Symbol('key');

	const original = new TestCloneItem(1, 'Hello') as TestCloneItem & PlainObject;

	original[symbol] = {value: 2};

	Object.defineProperty(original, 'hidden', {
		configurable: true,
		enumerable: false,
		value: {value: 3},
		writable: true,
	});

	Object.defineProperty(original, 'locked', {
		configurable: false,
		enumerable: true,
		value: 4,
		writable: false,
	});

	const cloned = clone(original) as TestCloneItem & PlainObject;

	expect(Reflect.ownKeys(cloned)).toEqual(Reflect.ownKeys(original));

	expect(cloned[symbol]).toEqual(original[symbol]);
	expect(cloned[symbol]).not.toBe(original[symbol]);

	expect(cloned.hidden).toEqual(original.hidden);
	expect(cloned.hidden).not.toBe(original.hidden);

	for (const key of ['hidden', 'locked']) {
		const clonedDescriptor = Object.getOwnPropertyDescriptor(cloned, key);
		const originalDescriptor = Object.getOwnPropertyDescriptor(original, key);

		expect({...clonedDescriptor, value: undefined}).toEqual({
			...originalDescriptor,
			value: undefined,
		});
	}

	expect(cloned.locked).toBe(4);
});

test('instance: frozen', () => {
	const original = Object.freeze(new TestCloneItem(1, 'Hello'));
	const cloned = clone(original);

	expect(cloned).not.toBe(original);

	expect(Object.getOwnPropertyDescriptor(cloned, 'name')).toEqual(
		Object.getOwnPropertyDescriptor(original, 'name'),
	);
});

test('instance: inherited accessor', () => {
	class Base {
		setterCalled = false;

		get value(): unknown {
			return 'base';
		}

		set value(_: unknown) {
			this.setterCalled = true;
		}
	}

	class Child extends Base {
		// Class fields are defined, so this shadows the inherited accessor
		// @ts-expect-error Testing a field that overrides an accessor
		override value: unknown = 'own';
	}

	const original = new Child();
	const cloned = clone(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(Child);

	// An own key with an inherited accessor must be defined on the clone, not assigned
	expect(Object.hasOwn(cloned, 'value')).toBe(true);
	expect(cloned.value).toBe('own');
	expect(cloned.setterCalled).toBe(false);
});

test('instance: null prototype', () => {
	// Not a plain object _(because of the tag)_, so it is cloned as an instance
	const original = Object.create(null) as PlainObject;

	original[Symbol.toStringTag] = 'Custom';
	original.__proto__ = {value: 2};

	const cloned = clone(original);

	expect(cloned).not.toBe(original);
	expect(Object.getPrototypeOf(cloned)).toBe(null);
	expect(cloned[Symbol.toStringTag]).toBe('Custom');
	expect(cloned.__proto__).toEqual({value: 2});
	expect(cloned.__proto__).not.toBe(original.__proto__);
});

test('instance: tagged error', () => {
	const original = new TestNotFoundError({id: 123, message: 'Not found'});
	const cloned = clone(original);

	expect(cloned).not.toBe(original);
	expect(cloned).toBeInstanceOf(TestNotFoundError);
	expect(isTaggedError(cloned, 'NotFound')).toBe(true);
	expect(cloned.id).toBe(123);
	expect(cloned.message).toBe('Not found');
	expect(cloned.tag).toBe('NotFound');
	expect(cloned.toJSON()).toEqual(original.toJSON());
});

test('instance: uncloneable', () => {
	// `structuredClone` throws for these, so the first clone marks the constructor as uncloneable,
	// and later clones return the value as-is without trying again
	for (const Constructor of [WeakMap, WeakSet] as Array<new () => object>) {
		const first = new Constructor();
		const second = new Constructor();

		expect(clone(first)).toBe(first);
		expect(clone(second)).toBe(second);
		expect(clone({value: second}).value).toBe(second);
	}
});
