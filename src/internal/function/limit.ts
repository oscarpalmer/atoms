import {
	LIMITER_MESSAGE_PROMISE,
	LIMITER_NAME_ASYNC,
	LIMITER_NAME_SYNC,
	LIMITER_SYMBOL,
	LIMITER_THROTTLE,
	LimiterError,
	type AsyncLimiter,
	type AsyncLimiterItem,
	type AsyncLimiterState,
	type InternalAsyncLimiter,
	type InternalLimiter,
	type Limiter,
	type LimiterState,
	type LimiterType,
} from '../../models/function/limiter.model';
import type {GenericAsyncCallback, GenericCallback} from '../../models/misc.model';
import {getNumberOrDefault} from '../defaults';
import {isThenable} from '../is';
import {swallowThenable} from '../promise/misc';
import {attempt} from '../result/attempt';
import {noop} from './misc';

// #region Instances

function AsyncLimiter(
	this: InternalAsyncLimiter,
	type: LimiterType,
	callback: GenericAsyncCallback,
	time?: number,
): void {
	this[LIMITER_SYMBOL] = {
		callback,
		type,
		interval: getNumberOrDefault(time, 0),
		name: LIMITER_NAME_ASYNC,
		parameters: [],
		throttle: type === LIMITER_THROTTLE,
	};
}

AsyncLimiter.prototype.cancel = cancelAsyncLimiter;
AsyncLimiter.prototype.run = runAsyncLimiter;

function Limiter(
	this: InternalLimiter,
	type: LimiterType,
	callback: GenericCallback,
	time?: number,
): void {
	this[LIMITER_SYMBOL] = {
		callback,
		type,
		interval: getNumberOrDefault(time, 0),
		name: LIMITER_NAME_SYNC,
		parameters: [],
		throttle: type === LIMITER_THROTTLE,
	};
}

Limiter.prototype.cancel = cancelLimiter;
Limiter.prototype.run = runLimiter;

// #endregion

// #region Functions

function cancelAsyncLimiter(this: InternalAsyncLimiter): void {
	const state = this[LIMITER_SYMBOL];

	if (state.last != null && !state.last.running) {
		state.last.reject(new LimiterError());
		state.last = undefined;
	}

	clearLimiterTimer(state);
}

function cancelLimiter(this: InternalLimiter): void {
	clearLimiterTimer(this[LIMITER_SYMBOL]);
}

function clearLimiterTimer(state: LimiterState<unknown>): void {
	if (state.timer != null) {
		clearTimeout(state.timer);

		state.timer = undefined;
	}
}

async function executeAsyncLimiter(
	state: AsyncLimiterState,
	item: AsyncLimiterItem,
): Promise<void> {
	state.timer = undefined;
	state.start = state.throttle ? performance.now() : undefined;

	item.running = true;

	(await attempt(async () => await state.callback(...item.parameters))).match({
		error(reason) {
			item.reject(reason);
		},
		ok(value) {
			item.resolve(value);
		},
	});

	item.running = false;

	if (state.last === item) {
		state.last = undefined;
	}
}

function executeLimiter(state: LimiterState): void {
	state.timer = undefined;
	state.start = state.throttle ? performance.now() : undefined;

	const result = state.callback(...state.parameters);

	if (isThenable(result)) {
		console.error(LIMITER_MESSAGE_PROMISE);

		swallowThenable(result);
	}
}

export function getAsyncLimiter<Callback extends GenericAsyncCallback | GenericCallback>(
	type: LimiterType,
	callback: Callback,
	time?: number,
): AsyncLimiter<Callback> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new AsyncLimiter(type, callback, time);
}

export function getLimiter<Callback extends GenericCallback>(
	type: LimiterType,
	callback: Callback,
	time?: number,
): Limiter<Callback> {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Limiter(type, callback, time);
}

function getRemaining(state: LimiterState<unknown>): number {
	if (!state.throttle) {
		return state.interval;
	}

	const now = performance.now();

	state.start ??= now;

	return Math.max(state.interval - (now - state.start), 0);
}

function runAsyncLimiter(this: InternalAsyncLimiter, ...parameters: unknown[]): Promise<unknown> {
	const state = this[LIMITER_SYMBOL];

	cancelAsyncLimiter.call(this);

	const item = {
		parameters,
		running: false,
	} as AsyncLimiterItem;

	item.promise = new Promise<unknown>((resolve, reject) => {
		item.reject = reject;
		item.resolve = resolve;
	});

	void item.promise.catch(noop);

	state.last = item;

	const remaining = getRemaining(state);

	if (state.throttle && remaining === 0) {
		void executeAsyncLimiter(state, item);
	} else {
		state.timer = setTimeout(() => void executeAsyncLimiter(state, item), remaining);
	}

	return item.promise;
}

function runLimiter(this: InternalLimiter, ...parameters: unknown[]): void {
	const state = this[LIMITER_SYMBOL];

	state.parameters = parameters;

	const remaining = getRemaining(state);

	if (state.throttle && remaining === 0) {
		clearLimiterTimer(state);
		executeLimiter(state);
	} else if (!state.throttle || state.timer == null) {
		clearLimiterTimer(state);

		state.timer = setTimeout(() => executeLimiter(state), remaining);
	}
}

// #endregion
