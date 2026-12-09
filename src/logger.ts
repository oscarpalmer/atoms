import {noop} from './internal/function/misc';
import {getString} from './internal/string/misc';
import {
	type InternalLumberjack,
	type InternalTimeLogger,
	type Lumberjack,
	type TimeLogger,
	type TimeLoggerState,
	LOGGER_NAME,
	LOGGER_NAME_TIMED,
	LOGGER_SYMBOL,
} from './models/logger.model';
import type {GenericCallback, PlainObject} from './models/misc.model';

// #region Instances

function Lumberjack(this: InternalLumberjack): void {
	this[LOGGER_SYMBOL] = {
		name: LOGGER_NAME,
	};
}

Lumberjack.prototype.time = getTimeLogger;

Object.defineProperties(Lumberjack.prototype, {
	debug: {
		get: getLoggerCallback.bind('debug'),
	},
	dir: {
		get: getLoggerCallback.bind('dir'),
	},
	error: {
		get: getLoggerCallback.bind('error'),
	},
	enabled: {
		enumerable: true,
		get: getLoggerEnabled,
		set: setLoggerEnabled,
	},
	info: {
		get: getLoggerCallback.bind('info'),
	},
	log: {
		get: getLoggerCallback.bind('log'),
	},
	table: {
		get: getLoggerCallback.bind('table'),
	},
	trace: {
		get: getLoggerCallback.bind('trace'),
	},
	warn: {
		get: getLoggerCallback.bind('warn'),
	},
});

function TimeLogger(this: InternalTimeLogger, label: string): void {
	const state: TimeLoggerState = {
		label,
		name: LOGGER_NAME_TIMED,
		started: enabled,
		stopped: false,
	};

	if (state.started) {
		console.time(label);
	}

	this[LOGGER_SYMBOL] = state;
}

Object.defineProperties(TimeLogger.prototype, {
	active: {
		enumerable: true,
		get: getTimeLoggerActive,
	},
	log: {
		get: getTimeLoggerLog,
	},
	stop: {
		get: getTimeLoggerStop,
	},
});

// #endregion

// #region Functions

function getLoggerCallback(this: keyof typeof console): GenericCallback {
	return enabled ? console[this].bind(console) : noop;
}

function getLoggerEnabled(): boolean {
	return enabled;
}

function getTimeLogger(label: unknown): TimeLogger {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new TimeLogger(getString(label));
}

function getTimeLoggerActive(this: InternalTimeLogger): boolean {
	return isTimeLoggerActive(this[LOGGER_SYMBOL]);
}

function getTimeLoggerLog(this: InternalTimeLogger): GenericCallback {
	const state = this[LOGGER_SYMBOL];

	return isTimeLoggerActive(state) ? console.timeLog.bind(console, state.label) : noop;
}

function getTimeLoggerStop(this: InternalTimeLogger): GenericCallback {
	const state = this[LOGGER_SYMBOL];

	if (isTimeLoggerActive(state)) {
		state.stopped = true;

		return console.timeEnd.bind(console, state.label);
	}

	return noop;
}

/**
 * Is the value a _Logger_?
 *
 * @param value Value to check
 * @returns `true` if the value is a _Logger_, otherwise `false`
 */
function isLogger(value: unknown): value is Lumberjack {
	return isLoggerInstance<Lumberjack>(LOGGER_NAME, value);
}

function isLoggerInstance<Instance>(name: string, value: unknown): value is Instance {
	return (
		typeof value === 'object' &&
		value !== null &&
		LOGGER_SYMBOL in value &&
		(value[LOGGER_SYMBOL] as PlainObject).name === name
	);
}

/**
 * Is the value a _TimeLogger_?
 *
 * @param value Value to check
 * @returns `true` if the value is a _TimeLogger_, otherwise `false`
 */
function isTimeLogger(value: unknown): value is TimeLogger {
	return isLoggerInstance<TimeLogger>(LOGGER_NAME_TIMED, value);
}

function isTimeLoggerActive(state: TimeLoggerState): boolean {
	return enabled && state.started && !state.stopped;
}

function setLoggerEnabled(value: unknown): void {
	enabled = typeof value === 'boolean' ? value : enabled;
}

// #endregion

// #region Variables

/**
 * A logger that can be used to log messages to the console
 *
 * _(Logging can be enabled or disabled by setting the `enabled` property)_
 */
// @ts-expect-error Using old school function constructor, so all good, no worries :-)
const Logger = new Lumberjack() as Lumberjack;

let enabled = true;

// #endregion

// #region Exports

export {isLogger, isTimeLogger, Logger, type TimeLogger};

// #endregion
