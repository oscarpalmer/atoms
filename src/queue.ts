import {createAborter} from './internal/aborter';
import {getBooleanOrDefault, getNumberOrDefault} from './internal/defaults';
import {noop} from './internal/function/misc';
import {attempt} from './internal/result/attempt';
import type {
	GenericAsyncCallback,
	GenericCallback,
	GenericSyncCallback,
	PlainObject,
} from './models/misc.model';
import {
	type BaseQueueOptions,
	type InternalKeyedQueue,
	type InternalQueue,
	type KeyedQueue,
	type KeyedQueueJson,
	type KeyedQueueOptions,
	type KeyedQueueState,
	type Queue,
	QUEUE_HANDLE_CLEAR,
	QUEUE_HANDLE_PAUSE,
	QUEUE_HANDLE_RESUME,
	QUEUE_MESSAGE_CALLBACK,
	QUEUE_MESSAGE_CLEAR,
	QUEUE_MESSAGE_KEY,
	QUEUE_MESSAGE_MAXIMUM,
	QUEUE_MESSAGE_REMOVE,
	QUEUE_NAME_KEYED,
	QUEUE_NAME_QUEUE,
	QUEUE_STATUS_ACTIVE,
	QUEUE_STATUS_EMPTY,
	QUEUE_STATUS_FULL,
	QUEUE_STATUS_PAUSED,
	QUEUE_SYMBOL,
	type QueueAddOptions,
	type Queued,
	type QueuedItem,
	QueueError,
	type QueueHandleType,
	type QueueJson,
	type QueueOptions,
	type QueueState,
	type QueueStatusKey,
} from './models/queue.model';

// #region Instances

function KeyedQueue(
	this: InternalKeyedQueue,
	callback: GenericAsyncCallback,
	options: Required<KeyedQueueOptions>,
): void {
	this[QUEUE_SYMBOL] = {
		callback,
		options,
		queues: new Map(),
		type: QUEUE_NAME_KEYED,
	};
}

KeyedQueue.prototype.add = addKeyedQueue;
KeyedQueue.prototype.clear = clearQueues;
KeyedQueue.prototype.isActive = isActiveQueue;
KeyedQueue.prototype.isEmpty = isEmptyQueue;
KeyedQueue.prototype.isFull = isFullQueue;
KeyedQueue.prototype.isPaused = isPausedQueue;
KeyedQueue.prototype.pause = pauseQueues;
KeyedQueue.prototype.remove = removeQueue;
KeyedQueue.prototype.resume = resumeQueues;
KeyedQueue.prototype.toJSON = getKeyedQueueJson;

Object.defineProperties(KeyedQueue.prototype, {
	active: {
		enumerable: true,
		get: getActiveQueues,
	},
	autostart: {
		enumerable: true,
		get: getQueueAutostart,
	},
	concurrency: {
		enumerable: true,
		get: getQueueConcurrency,
	},
	empty: {
		enumerable: true,
		get: getEmptyQueues,
	},
	full: {
		enumerable: true,
		get: getFullQueues,
	},
	items: {
		enumerable: true,
		get: getKeyedQueueItems,
	},
	keys: {
		enumerable: true,
		get: getQueueKeys,
	},
	maximum: {
		enumerable: true,
		get: getQueueMaximum,
	},
	paused: {
		enumerable: true,
		get: getPausedQueues,
	},
	queues: {
		enumerable: true,
		get: getKeyedQueueSize,
	},
});

function Queue(
	this: InternalQueue,
	callback: GenericAsyncCallback,
	options: Required<QueueOptions>,
	key?: string,
): void {
	this[QUEUE_SYMBOL] = {
		callback,
		key,
		options,
		handled: [],
		id: 0,
		idle: true,
		items: [],
		onIdle: [],
		paused: !options.autostart,
		runners: 0,
		type: QUEUE_NAME_QUEUE,
	};
}

Queue.prototype.add = addToQueue;
Queue.prototype.clear = clearQueue;
Queue.prototype.pause = pauseQueue;
Queue.prototype.remove = removeQueued;
Queue.prototype.resume = resumeQueue;
Queue.prototype.toJSON = getQueueJson;

Object.defineProperties(Queue.prototype, {
	active: {
		enumerable: true,
		get: getQueueActive,
	},
	autostart: {
		enumerable: true,
		get: getQueueAutostart,
	},
	concurrency: {
		enumerable: true,
		get: getQueueConcurrency,
	},
	empty: {
		enumerable: true,
		get: getQueueEmpty,
	},
	full: {
		enumerable: true,
		get: getQueueFull,
	},
	maximum: {
		enumerable: true,
		get: getQueueMaximum,
	},
	paused: {
		enumerable: true,
		get: getQueuePaused,
	},
	size: {
		enumerable: true,
		get: getQueueSize,
	},
});

// #endregion

// #region Functions

function addKeyedQueue(
	this: InternalKeyedQueue,
	key: string,
	parameters: unknown[],
	options?: AbortSignal | QueueAddOptions,
): Queued<unknown> {
	return getQueue.call(this, key, true)!.add(parameters, options as QueueAddOptions);
}

function addToQueue(
	this: InternalQueue,
	parameters: unknown[],
	options?: AbortSignal | QueueAddOptions,
): Queued<unknown> {
	if (this.full) {
		throw new QueueError(QUEUE_MESSAGE_MAXIMUM);
	}

	const {onIdle, signal} = createAddOptions(options);

	if (signal?.aborted ?? false) {
		throw signal?.reason;
	}

	const state = this[QUEUE_SYMBOL];

	const id = identify(state);

	let rejector: (reason?: unknown) => void;
	let resolver: (value: unknown) => void;

	const promise = new Promise<unknown>((resolve, reject) => {
		rejector = reject;
		resolver = resolve;
	});

	const aborter = createAborter(signal, () => rejector(signal?.reason));

	state.items.push({
		aborter,
		id,
		parameters,
		promise,
		key: state.key,
		reject: rejector!,
		resolve: resolver!,
	});

	state.idle = false;

	if (onIdle != null) {
		state.onIdle.push(onIdle);
	}

	if (state.options.autostart && !state.paused) {
		void runQueue(state);
	}

	return {id, promise};
}

function checkIdle(state: QueueState): void {
	if (!shouldIdle(state)) {
		return;
	}

	// Allows handlers for settled items to run first, as they may also add new items
	queueMicrotask(() => {
		if (shouldIdle(state)) {
			emitIdle(state);
		}
	});
}

function cleanupQueue(state: KeyedQueueState, key: string, queue: Queue<GenericCallback>): void {
	if (
		state.options.cleanup &&
		queue.empty &&
		!queue.active &&
		!queue.paused &&
		state.queues.get(key) === queue
	) {
		state.queues.delete(key);
	}
}

function clearQueue(this: InternalQueue): void {
	const state = this[QUEUE_SYMBOL];
	const items = state.items.splice(0);
	const {length} = items;

	for (let index = 0; index < length; index += 1) {
		const item = items[index];

		item.aborter?.cancel();

		item.reject(new QueueError(QUEUE_MESSAGE_CLEAR));
	}

	checkIdle(state);
}

function clearQueues(this: InternalKeyedQueue, key?: string): void {
	handleQueues(this, QUEUE_HANDLE_CLEAR, key);
}

function createAddOptions(input: unknown): QueueAddOptions {
	if (input instanceof AbortSignal) {
		return {signal: input};
	}

	const options = (typeof input === 'object' && input != null ? input : {}) as PlainObject;

	return {
		signal: options.signal instanceof AbortSignal ? options.signal : undefined,
		onIdle: typeof options.onIdle === 'function' ? (options.onIdle as GenericCallback) : undefined,
	};
}

function createBaseOptions(input: unknown): [PlainObject, Required<BaseQueueOptions>] {
	const options = (typeof input === 'object' && input != null ? input : {}) as PlainObject;

	return [
		options,
		{
			autostart: getBooleanOrDefault(options.autostart, true),
			concurrency: getNumberOrDefault(options.concurrency, 1, 1),
			maximum: getNumberOrDefault(options.maximum, 0),
		},
	];
}

function createKeyedQueueOptions(input?: KeyedQueueOptions): Required<KeyedQueueOptions> {
	const [inputOptions, baseOptions] = createBaseOptions(input);

	return {
		...baseOptions,
		cleanup: getBooleanOrDefault(inputOptions.cleanup, false),
		onIdle:
			typeof inputOptions.onIdle === 'function' ? (inputOptions.onIdle as GenericCallback) : noop,
	};
}

function createQueue(
	callback: GenericCallback,
	options?: QueueOptions,
	key?: string,
): Queue<never, never> {
	if (typeof callback !== 'function') {
		throw new TypeError(QUEUE_MESSAGE_CALLBACK);
	}

	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Queue(callback, createQueueOptions(options), key);
}

function createQueueOptions(input?: QueueOptions): Required<QueueOptions> {
	const [inputOptions, baseOptions] = createBaseOptions(input);

	return {
		...baseOptions,
		onIdle:
			typeof inputOptions.onIdle === 'function' ? (inputOptions.onIdle as GenericCallback) : noop,
	};
}

function emitIdle(state: QueueState): void {
	state.idle = true;

	void attempt(state.options.onIdle);

	// The queue's callback may have added new items, so item callbacks should wait for the next time it's idle
	if (!state.idle) {
		return;
	}

	const callbacks = state.onIdle.splice(0);
	const {length} = callbacks;

	for (let index = 0; index < length; index += 1) {
		void attempt(callbacks[index]);
	}
}

function getActiveQueues(this: InternalKeyedQueue): string[] {
	return getStatus(this[QUEUE_SYMBOL], QUEUE_STATUS_ACTIVE);
}

function getEmptyQueues(this: InternalKeyedQueue): string[] {
	return getStatus(this[QUEUE_SYMBOL], QUEUE_STATUS_EMPTY);
}

function getFullQueues(this: InternalKeyedQueue): string[] {
	return getStatus(this[QUEUE_SYMBOL], QUEUE_STATUS_FULL);
}

function getKeyedQueueItems(this: InternalKeyedQueue): Record<string, number> {
	const state = this[QUEUE_SYMBOL];

	const size: Record<string, number> = {};

	const queues = state.queues.entries();

	for (const [key, queue] of queues) {
		size[key] = queue.size;
	}

	return size;
}

function getKeyedQueueJson(this: InternalKeyedQueue): KeyedQueueJson {
	return {
		active: this.active,
		empty: this.empty,
		full: this.full,
		items: this.items,
		keys: this.keys,
		paused: this.paused,
		queues: this.queues,
	};
}

function getKeyedQueueSize(this: InternalKeyedQueue): number {
	return this[QUEUE_SYMBOL].queues.size;
}

function getPausedQueues(this: InternalKeyedQueue): string[] {
	return getStatus(this[QUEUE_SYMBOL], QUEUE_STATUS_PAUSED);
}

function getQueue(
	this: InternalKeyedQueue,
	key: string,
	add?: boolean,
): Queue<GenericCallback> | undefined {
	if (typeof key !== 'string' || key.trim().length === 0) {
		throw new TypeError(QUEUE_MESSAGE_KEY);
	}

	const state = this[QUEUE_SYMBOL];

	let queue = state.queues.get(key);

	if (queue == null && add === true) {
		const created: Queue<GenericCallback> = createQueue(
			state.callback,
			{
				autostart: state.options.autostart,
				concurrency: state.options.concurrency,
				maximum: state.options.maximum,
				onIdle: () => handleIdleQueue(state, key, created),
			},
			key,
		);

		state.queues.set(key, created);

		queue = created;
	}

	return queue;
}

function getQueueActive(this: InternalQueue): boolean {
	return this[QUEUE_SYMBOL].runners > 0;
}

function getQueueAutostart(this: InternalKeyedQueue | InternalQueue): boolean {
	return this[QUEUE_SYMBOL].options.autostart === true;
}

function getQueueConcurrency(this: InternalKeyedQueue | InternalQueue): number {
	return this[QUEUE_SYMBOL].options.concurrency;
}

function getQueueEmpty(this: InternalQueue): boolean {
	return this[QUEUE_SYMBOL].items.length === 0;
}

function getQueueFull(this: InternalQueue): boolean {
	const state = this[QUEUE_SYMBOL];

	return state.options.maximum > 0 && state.items.length >= state.options.maximum;
}

function getQueueJson(this: InternalQueue): QueueJson {
	return {
		active: this.active,
		empty: this.empty,
		full: this.full,
		paused: this.paused,
		size: this.size,
	};
}

function getQueueKeys(this: InternalKeyedQueue): string[] {
	return [...this[QUEUE_SYMBOL].queues.keys()];
}

function getQueueMaximum(this: InternalKeyedQueue | InternalQueue): number {
	return this[QUEUE_SYMBOL].options.maximum;
}

function getQueuePaused(this: InternalQueue): boolean {
	return this[QUEUE_SYMBOL].paused === true;
}

function getQueueSize(this: InternalQueue): number {
	return this[QUEUE_SYMBOL].items.length;
}

function getStatus(state: KeyedQueueState, status: QueueStatusKey): string[] {
	const queues = state.queues.entries();

	const queued: string[] = [];

	for (const [key, queue] of queues) {
		if (queue[status]) {
			queued.push(key);
		}
	}

	return queued;
}

function handleIdleQueue(state: KeyedQueueState, key: string, queue: Queue<GenericCallback>): void {
	const current = state.queues.get(key);

	// The queue may have been removed and replaced while its last items were running
	if (current != null && current !== queue) {
		return;
	}

	cleanupQueue(state, key, queue);

	state.options.onIdle(key);
}

function handleQueuedResult(item: QueuedItem, error: boolean, result: unknown): void {
	item.aborter?.cancel();

	const failure = (item.aborter?.signal?.aborted ?? false) || error;

	if (failure) {
		item.reject(error ? result : undefined);
	} else {
		item.resolve(result);
	}
}

function handleQueues(instance: InternalKeyedQueue, type: QueueHandleType, key?: string): void {
	const state = instance[QUEUE_SYMBOL];

	if (typeof key === 'string') {
		const queue = getQueue.call(instance, key);

		if (queue != null) {
			queue[type]();

			cleanupQueue(state, key, queue);
		}

		return;
	}

	const queues = state.queues.entries();

	for (const [queueKey, queue] of queues) {
		queue[type]();

		cleanupQueue(state, queueKey, queue);
	}
}

function hasStatus(instance: InternalKeyedQueue, status: QueueStatusKey, key?: string): boolean {
	if (key != null) {
		const queue = getQueue.call(instance, key);

		return queue == null ? status === QUEUE_STATUS_EMPTY : queue[status];
	}

	const queues = instance[QUEUE_SYMBOL].queues.values();

	for (const queue of queues) {
		if (queue[status]) {
			return true;
		}
	}

	return false;
}

function identify(state: QueueState): number {
	state.id += 1;

	return state.id;
}

function isActiveQueue(this: InternalKeyedQueue, key?: string): boolean {
	return hasStatus(this, QUEUE_STATUS_ACTIVE, key);
}

function isEmptyQueue(this: InternalKeyedQueue, key?: string): boolean {
	if (key != null) {
		return hasStatus(this, QUEUE_STATUS_EMPTY, key);
	}

	const queues = this[QUEUE_SYMBOL].queues.values();

	for (const queue of queues) {
		if (!queue.empty) {
			return false;
		}
	}

	return true;
}

function isFullQueue(this: InternalKeyedQueue, key?: string): boolean {
	return hasStatus(this, QUEUE_STATUS_FULL, key);
}

/**
 * Is the value keyed queue?
 *
 * _Available as `isKeyedQueue` and `keyedQueue.is`_
 *
 * @param value Value to check
 * @returns `true` if the value is a keyed queue, otherwise `false`
 */
export function isKeyedQueue(value: unknown): value is KeyedQueue<GenericAsyncCallback> {
	return isQueueInstance(QUEUE_NAME_KEYED, value);
}

function isPausedQueue(this: InternalKeyedQueue, key?: string): boolean {
	return hasStatus(this, QUEUE_STATUS_PAUSED, key);
}

/**
 * Is the value a queue?
 *
 * _Available as `isQueue` and `queue.is`_
 *
 * @param value Value to check
 * @returns `true` if the value is a queue, otherwise `false`
 */
export function isQueue(value: unknown): value is Queue<GenericCallback> {
	return isQueueInstance(QUEUE_NAME_QUEUE, value);
}

function isQueueInstance<Instance>(name: string, value: unknown): value is Instance {
	return (
		typeof value === 'object' &&
		value != null &&
		QUEUE_SYMBOL in value &&
		(value[QUEUE_SYMBOL] as PlainObject).type === name
	);
}

/**
 * Create a keyed _Queue_ for an asynchronous callback function, where each key has its own queue
 *
 * _Available as `keyedQueue` and `queue.keyed`_
 *
 * @param callback Callback function for queued items
 * @param options _KeyedQueue_ options
 * @returns _KeyedQueue_ instance
 */
export function keyedQueue<Callback extends (key: string, ...parameters: any[]) => Promise<void>>(
	callback: Callback,
	options?: KeyedQueueOptions,
): KeyedQueue<Callback, Parameters<Callback>>;

/**
 * Create a keyed _Queue_ for an asynchronous callback function, where each key has its own queue
 *
 * _Available as `keyedQueue` and `queue.keyed`_
 *
 * @param callback Callback function for queued items
 * @param options _KeyedQueue_ options
 * @returns _KeyedQueue_ instance
 */
export function keyedQueue<Callback extends (key: string, ...parameters: any[]) => void>(
	callback: Callback,
	options?: KeyedQueueOptions,
): KeyedQueue<Callback, Parameters<Callback>>;

export function keyedQueue<Callback extends (key: string, ...parameters: any[]) => Promise<void>>(
	callback: Callback,
	options?: KeyedQueueOptions,
): KeyedQueue<Callback, Parameters<Callback>> {
	if (typeof callback !== 'function') {
		throw new TypeError(QUEUE_MESSAGE_CALLBACK);
	}

	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new KeyedQueue(callback, createKeyedQueueOptions(options));
}

function pauseQueue(this: InternalQueue): void {
	this[QUEUE_SYMBOL].paused = true;
}

function pauseQueues(this: InternalKeyedQueue, key?: string): void {
	handleQueues(this, QUEUE_HANDLE_PAUSE, key);
}

/**
 * Create a _Queue_ for an asynchronous callback function
 *
 * @param callback Callback function for queued items
 * @param options _Queue_ options
 * @returns _Queue_ instance
 */
export function queue<Callback extends GenericAsyncCallback>(
	callback: Callback,
	options?: QueueOptions,
): Queue<Callback, Parameters<Callback>>;

/**
 * Create a _Queue_ for a synchronous callback function
 *
 * @param callback Callback function for queued items
 * @param options _Queue_ options
 * @returns _Queue_ instance
 */
export function queue<Callback extends GenericSyncCallback>(
	callback: Callback,
	options?: QueueOptions,
): Queue<Callback, Parameters<Callback>>;

export function queue<Callback extends GenericCallback>(
	callback: Callback,
	options?: QueueOptions,
): Queue<Callback, Parameters<Callback>> {
	return createQueue(callback, options);
}

function removeQueue(this: InternalKeyedQueue, key?: string, id?: number): void {
	const state = this[QUEUE_SYMBOL];

	if (key == null) {
		handleQueues(this, QUEUE_HANDLE_CLEAR);

		state.queues.clear();

		return;
	}

	const queue = getQueue.call(this, key);

	if (queue == null) {
		return;
	}

	if (typeof id === 'number') {
		queue.remove(id);

		return;
	}

	queue.clear();

	state.queues.delete(key);
}

function removeQueued(this: InternalQueue, id: number): void {
	const state = this[QUEUE_SYMBOL];

	const index = state.items.findIndex(item => item.id === id);

	if (index > -1) {
		const item = state.items.splice(index, 1)[0];

		item.aborter?.cancel();

		item.reject(new QueueError(QUEUE_MESSAGE_REMOVE));

		checkIdle(state);
	}
}

function resumeQueue(this: InternalQueue): void {
	const state = this[QUEUE_SYMBOL];

	if (state.paused) {
		const handled = state.handled.splice(0);
		const {length} = handled;

		for (let index = 0; index < length; index += 1) {
			handled[index]();
		}
	}

	state.paused = false;

	const length = Math.min(state.options.concurrency, state.items.length);

	for (let index = 0; index < length; index += 1) {
		void runQueue(state);
	}

	checkIdle(state);
}

function resumeQueues(this: InternalKeyedQueue, key?: string): void {
	handleQueues(this, QUEUE_HANDLE_RESUME, key);
}

async function runQueue(state: QueueState): Promise<void> {
	if (state.paused || state.runners >= state.options.concurrency) {
		return;
	}

	state.runners += 1;

	let item = state.items.shift();

	while (item != null) {
		const next = item;

		let error = false;

		let result: unknown;

		const attempted = await attempt(async () => {
			if (next.aborter?.signal?.aborted) {
				throw next.aborter.signal.reason;
			}

			const parameters = next.key == null ? next.parameters : [next.key, ...next.parameters];

			return state.callback(...parameters);
		});

		if (attempted.ok) {
			result = attempted.value;
		} else {
			error = true;
			result = attempted.error;
		}

		if (state.paused) {
			const paused = item;

			state.handled.push(() => handleQueuedResult(paused, error, result));

			break;
		}

		handleQueuedResult(item, error, result);

		item = state.items.shift();
	}

	state.runners -= 1;

	checkIdle(state);
}

function shouldIdle(state: QueueState): boolean {
	return (
		!state.idle && state.handled.length === 0 && state.items.length === 0 && state.runners === 0
	);
}

// #endregion

// #region Namespace

export declare namespace keyedQueue {
	export var is: typeof isKeyedQueue;
}

export declare namespace queue {
	export var is: typeof isQueue;
	export var keyed: typeof keyedQueue;
}

// #endregion

// #region Initialization

keyedQueue.is = isKeyedQueue;

queue.is = isQueue;
queue.keyed = keyedQueue;

// #endregion

// #region Exports

export type {KeyedQueue, Queue, Queued, QueueOptions};

// #endregion
