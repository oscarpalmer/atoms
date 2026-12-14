import {
	HERALD_MESSAGE_ARRAY,
	HERALD_MESSAGE_ONCREATE,
	HERALD_MESSAGE_ONERROR,
	HERALD_NAME_EVENTS,
	HERALD_NAME_HERALD,
	HERALD_SYMBOL,
	type Herald,
	type HeraldEvents,
	type HeraldOptions,
	type HeraldState,
	type InternalHerald,
	type InternalHeraldEvents,
} from '../models/herald.model';
import type {GenericCallback, PlainObject} from '../models/misc.model';
import type {Subscription} from '../models/subscription.model';
import {isPlainObject} from './is';
import {subscriptions} from './subscription';

// #region Instances

function Events(this: InternalHeraldEvents, herald: InternalHerald, state: HeraldState): void {
	this[HERALD_SYMBOL] = {
		name: HERALD_NAME_EVENTS,
	};

	for (const key of state.keys) {
		Object.defineProperty(this, key, {
			value: (callback: never, signal?: AbortSignal) => herald.subscribe(key, callback, signal),
		});
	}
}

function Herald(this: InternalHerald, state: HeraldState): void {
	this[HERALD_SYMBOL] = {
		state,
		// @ts-expect-error Using old school function constructor, so all good, no worries :-)
		events: new Events(this, state),
		name: HERALD_NAME_HERALD,
	};
}

Herald.prototype.clear = clearHerald;
Herald.prototype.emit = emitForHerald;
Herald.prototype.observed = eventIsObserved;
Herald.prototype.subscribe = subscribeToHerald;

Object.defineProperty(Herald.prototype, 'events', {
	enumerable: true,
	get: getHeraldEvents,
});

// #endregion

// #region Functions

function clearHerald(this: InternalHerald): void {
	this[HERALD_SYMBOL].state.store.clear();
}

function createHeraldState(input: unknown): HeraldState {
	const options = (isPlainObject(input) ? input : {}) as HeraldOptions<{}>;

	if (
		!Array.isArray(options.names) ||
		options.names.length === 0 ||
		!options.names.every(name => typeof name === 'string')
	) {
		throw new Error(HERALD_MESSAGE_ARRAY);
	}

	if (options.onCreate != null && typeof options.onCreate !== 'function') {
		throw new Error(HERALD_MESSAGE_ONCREATE);
	}

	if (options.onError != null && typeof options.onError !== 'function') {
		throw new Error(HERALD_MESSAGE_ONERROR);
	}

	const keys = new Set(options.names);

	const store = subscriptions({
		keys,
		onError: options.onError,
	});

	return {
		keys,
		store,
		onCreate: options.onCreate,
	};
}

function emitForHerald(this: InternalHerald, event: string, ...parameters: unknown[]): void {
	this[HERALD_SYMBOL].state.store.emit(event, parameters);
}

function eventIsObserved(this: InternalHerald, event: string): boolean {
	return (this[HERALD_SYMBOL].state.store.items.keyed?.get(event)?.size ?? 0) > 0;
}

function getHeraldEvents(this: InternalHerald): HeraldEvents<Record<string, GenericCallback>> {
	return this[HERALD_SYMBOL].events;
}

/**
 * Create a _Herald_ for announcing named events
 *
 * @param options _Herald_ options
 * @returns _Herald_ instance
 */
export function herald<Events extends Record<string, GenericCallback>>(
	options: HeraldOptions<Events>,
): Herald<Events> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Herald(createHeraldState(options));
}

/**
 * Is the value a herald?
 *
 * @param value Value to check
 * @returns `true` if the value is a herald, otherwise `false`
 */
export function isHerald<
	Events extends Record<string, GenericCallback> = Record<string, GenericCallback>,
>(value: unknown): value is Herald<Events> {
	return isHeraldInstance(HERALD_NAME_HERALD, value);
}

/**
 * Is the value events for a herald?
 *
 * @param value Value to check
 * @returns `true` if the value is events for a herald, otherwise `false`
 */
export function isHeraldEvents<
	Events extends Record<string, GenericCallback> = Record<string, GenericCallback>,
>(value: unknown): value is HeraldEvents<Events> {
	return isHeraldInstance(HERALD_NAME_EVENTS, value);
}

function isHeraldInstance<Instance>(name: string, value: unknown): value is Instance {
	return (
		typeof value === 'object' &&
		value !== null &&
		HERALD_SYMBOL in value &&
		(value[HERALD_SYMBOL] as PlainObject).name === name
	);
}

function subscribeToHerald(
	this: InternalHerald,
	key: string,
	callback: GenericCallback,
	signal?: AbortSignal,
): Subscription {
	const {state} = this[HERALD_SYMBOL];

	const [subscription, existing] = state.store.create(key, callback, {
		signal,
	});

	if (!existing) {
		try {
			state.onCreate?.(key, callback, subscription);
		} catch (error) {
			// The caller never receives the subscription, so it needs to be removed here
			subscription.unsubscribe();

			throw error;
		}
	}

	return subscription;
}

// #endregion
