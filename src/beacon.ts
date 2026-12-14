import {noop} from './internal/function/misc';
import {isPlainObject} from './internal/is';
import {onSubscriptionRemoved, subscriptions} from './internal/subscription';
import {
	BEACON_MESSAGE_RETRIEVE,
	BEACON_MESSAGE_SUBSCRIBE,
	BEACON_NAME,
	BEACON_OBSERVABLE,
	BEACON_SYMBOL,
	BEACON_TYPE_COMPLETE,
	BEACON_TYPE_ERROR,
	BEACON_TYPE_NEXT,
	type Beacon,
	type BeaconJson,
	type BeaconOptions,
	type BeaconState,
	type InternalBeacon,
	type InternalObservable,
	type InternalObservableIterator,
	type Observable,
	type ObservableIteratorState,
	type ObservableJson,
	type Observer,
} from './models/beacon.model';
import type {GenericCallback, PlainObject} from './models/misc.model';
import type {Subscription} from './subscription';

// #region Instances

function Beacon(this: InternalBeacon, value: unknown, options?: BeaconOptions<unknown>): void {
	this[BEACON_SYMBOL] = {
		value,
		active: true,
		options: createBeaconOptions(options),
		name: BEACON_NAME,
	};
}

Beacon.prototype.deactivate = deactivateBeacon;
Beacon.prototype.emit = emitBeaconValue;
Beacon.prototype.error = emitBeaconError;
Beacon.prototype.finish = finishBeacon;
Beacon.prototype.toJSON = getBeaconJson;

Object.defineProperties(Beacon.prototype, {
	active: {
		enumerable: true,
		get: getBeaconActive,
	},
	observable: {
		enumerable: true,
		get: getBeaconObservable,
	},
	value: {
		enumerable: true,
		get: getBeaconValue,
	},
});

function Observable(this: InternalObservable, beacon: BeaconState<unknown>): void {
	this[BEACON_SYMBOL] = {
		beacon,
		active: beacon.active,
		name: BEACON_OBSERVABLE,
	};
}

Observable.prototype.deactivate = deactivateObservable;
Observable.prototype.subscribe = subscribeToObservable;
Observable.prototype.toJSON = getObservableJson;

Observable.prototype[Symbol.asyncIterator] = getObservableIterator;

Object.defineProperty(Observable.prototype, 'active', {
	enumerable: true,
	get: getObservableActive,
});

function ObservableIterator(
	this: InternalObservableIterator,
	observable: InternalObservable,
): void {
	const state: ObservableIteratorState = {
		active: true,
		requests: [],
		values: [],
	};

	this[BEACON_SYMBOL] = state;

	state.subscription = observable.subscribe({
		error: error => closeIterator(state, {error}),
		next: value => pushToIterator(state, value),
	});

	// Covers completion as well, as finished beacons remove their subscriptions
	onSubscriptionRemoved(state.subscription, () => closeIterator(state));
}

ObservableIterator.prototype.next = getNextFromIterator;
ObservableIterator.prototype.return = returnFromIterator;

ObservableIterator.prototype[Symbol.asyncIterator] = function (
	this: InternalObservableIterator,
): InternalObservableIterator {
	return this;
};

// #endregion

// #region Functions

/**
 * Create a _Beacon_
 *
 * @param value Initial value
 * @param options _Beacon_ options
 * @returns _Beacon_ instance
 */
export function beacon<Value>(value: Value, options?: BeaconOptions<Value>): Beacon<Value> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Beacon(value, options);
}

function closeBeacon<Value>(state: BeaconState<Value>, emit: boolean): void {
	if (!state.active) {
		return;
	}

	state.active = false;

	try {
		if (emit) {
			state.subscriptions?.emit([BEACON_TYPE_COMPLETE, state.value]);
		}
	} finally {
		state.observable?.deactivate();
	}
}

function closeIterator(
	state: ObservableIteratorState,
	failure?: ObservableIteratorState['failure'],
): void {
	if (!state.active) {
		return;
	}

	state.active = false;
	state.failure = failure;

	const requests = state.requests.splice(0);

	for (const request of requests) {
		if (state.failure == null) {
			request.resolve({done: true, value: undefined});
		} else {
			request.reject(state.failure.error);

			// Only the first request should fail, same as for generators
			state.failure = undefined;
		}
	}

	state.subscription?.unsubscribe();
}

function createBeaconOptions<Value>(input?: BeaconOptions<Value>): BeaconState<Value>['options'] {
	const options: BeaconOptions<Value> = isPlainObject(input) ? input : {};

	return {
		equal: typeof options.equal === 'function' ? options.equal : Object.is,
		onError: typeof options.onError === 'function' ? options.onError : undefined,
	};
}

function createObserver<Value>(first: unknown, second?: unknown, third?: unknown): Observer<Value> {
	let observer: Observer<Value> = {
		next: noop,
	};

	if (typeof first === 'function') {
		observer = {
			error: getObservableCallback(second),
			next: getObservableCallback(first),
			complete: getObservableCallback(third),
		};
	} else if (typeof first === 'object') {
		const object = first as Record<string, unknown>;

		observer.complete = getObservableCallback(object?.complete);
		observer.error = getObservableCallback(object?.error);
		observer.next = getObservableCallback(object?.next);
	}

	return observer;
}

function deactivateBeacon(this: InternalBeacon): void {
	closeBeacon(this[BEACON_SYMBOL], false);
}

function deactivateObservable(this: InternalObservable): void {
	const state = this[BEACON_SYMBOL];

	if (!state.active) {
		return;
	}

	state.active = false;
	state.beacon.observable = undefined;

	state.beacon.subscriptions?.clear();
}

function emitBeaconError(this: InternalBeacon, error: unknown, finish?: boolean): void {
	updateBeacon(this, BEACON_TYPE_ERROR, error, finish ?? false);
}

function emitBeaconValue(this: InternalBeacon, value: unknown, finish?: boolean): void {
	updateBeacon(this, BEACON_TYPE_NEXT, value, finish ?? false);
}

function finishBeacon(this: InternalBeacon): void {
	closeBeacon(this[BEACON_SYMBOL], true);
}

function getBeaconActive(this: InternalBeacon): boolean {
	return this[BEACON_SYMBOL].active;
}

function getBeaconJson(this: InternalBeacon): BeaconJson {
	const state = this[BEACON_SYMBOL];

	return {
		active: state.active,
		value: state.value ?? null,
	};
}

function getBeaconObservable(this: InternalBeacon): Observable<unknown> {
	const state = this[BEACON_SYMBOL];

	if (!state.active) {
		throw new Error(BEACON_MESSAGE_RETRIEVE);
	}

	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	state.observable ??= new Observable(state);

	return state.observable!;
}

function getBeaconValue(this: InternalBeacon): unknown {
	return this[BEACON_SYMBOL].value;
}

function getNextFromIterator(
	this: InternalObservableIterator,
): Promise<IteratorResult<unknown, void>> {
	const state = this[BEACON_SYMBOL];

	if (state.values.length > 0) {
		return Promise.resolve({done: false, value: state.values.shift()});
	}

	if (state.failure != null) {
		const {error} = state.failure;

		state.failure = undefined;

		return Promise.reject(error);
	}

	if (!state.active) {
		return Promise.resolve({done: true, value: undefined});
	}

	return new Promise((resolve, reject) => {
		state.requests.push({reject, resolve});
	});
}

function getObservableActive(this: InternalObservable): boolean {
	const state = this[BEACON_SYMBOL];

	return state.beacon.active && state.active;
}

function getObservableCallback(value: unknown): GenericCallback {
	return typeof value === 'function' ? (value as GenericCallback) : noop;
}

function getObservableIterator(this: InternalObservable): InternalObservableIterator {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new ObservableIterator(this);
}

function getObservableJson(this: InternalObservable): ObservableJson {
	return {
		active: this[BEACON_SYMBOL].active,
	};
}

/**
 * Is the value a beacon?
 *
 * @param value Value to check
 * @returns `true` if the value is a beacon, otherwise `false`
 */
export function isBeacon<Value = unknown>(value: unknown): value is Beacon<Value> {
	return isBeaconInstance<Beacon<Value>>(BEACON_NAME, value);
}

function isBeaconInstance<Instance>(name: string, value: unknown): value is Instance {
	return (
		typeof value === 'object' &&
		value !== null &&
		BEACON_SYMBOL in value &&
		(value[BEACON_SYMBOL] as PlainObject).name === name
	);
}

/**
 * Is the value an observable?
 *
 * @param value Value to check
 * @returns `true` if the value is an observable, otherwise `false`
 */
export function isObservable<Value = unknown>(value: unknown): value is Observable<Value> {
	return isBeaconInstance<Observable<Value>>(BEACON_OBSERVABLE, value);
}

function pushToIterator(state: ObservableIteratorState, value: unknown): void {
	const request = state.requests.shift();

	if (request == null) {
		state.values.push(value);
	} else {
		request.resolve({value, done: false});
	}
}

function returnFromIterator(
	this: InternalObservableIterator,
): Promise<IteratorResult<unknown, void>> {
	const state = this[BEACON_SYMBOL];

	closeIterator(state);

	state.failure = undefined;
	state.values = [];

	return Promise.resolve({done: true, value: undefined});
}

function subscribeToObservable(
	this: InternalObservable,
	first: unknown,
	second?: unknown,
	third?: unknown,
): Subscription {
	const state = this[BEACON_SYMBOL];

	if (!state.beacon.active || !state.active) {
		throw new Error(BEACON_MESSAGE_SUBSCRIBE);
	}

	state.beacon.subscriptions ??= subscriptions({
		onError: state.beacon.options.onError,
	});

	const store = state.beacon.subscriptions;

	const observer = createObserver(first, second, third);

	const [subscription] = store.create(
		(type: keyof Observer<never>, value: unknown) => {
			observer[type]?.(value as never);
		},
		{
			signal: typeof first === 'function' ? undefined : (second as AbortSignal),
		},
	);

	try {
		store.emit(subscription, [BEACON_TYPE_NEXT, state.beacon.value]);
	} catch (error) {
		// The caller never receives the subscription, so it needs to be removed here
		subscription.unsubscribe();

		throw error;
	}

	return subscription;
}

function updateBeacon(
	instance: InternalBeacon,
	type: typeof BEACON_TYPE_NEXT | typeof BEACON_TYPE_ERROR,
	value: unknown,
	finish?: boolean,
): void {
	const state = instance[BEACON_SYMBOL];

	if (!state.active) {
		return;
	}

	if (type === BEACON_TYPE_NEXT) {
		if (state.options.equal(state.value, value)) {
			return;
		}

		state.value = value;
	}

	try {
		state.subscriptions?.emit([type, value]);
	} finally {
		if (finish === true) {
			closeBeacon(state, type === BEACON_TYPE_NEXT);
		}
	}
}

// #endregion

// #region Exports

export type {Beacon, BeaconOptions, Observable, Observer};

// #endregion
