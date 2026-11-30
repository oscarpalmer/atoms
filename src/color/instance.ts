import {herald} from '../internal/herald';
import type {Color, ColorChanges, ColorType, InternalColor} from '../models/color.model';
import type {Herald} from '../models/herald.model';
import type {GenericCallback} from '../models/misc.model';
import {type Subscription} from '../models/subscription.model';
import {COLOR_SYMBOL, COLOR_TYPE} from './constants';
import {getColorAlpha, setColorAlpha} from './misc/alpha';
import {formatHexColor, formatHslColor, formatHwbColor, formatRgbColor} from './misc/format';
import {getColorState} from './misc/state';
import {getHexaColor, getHexColor, setHexaValue, setHexValue} from './space/hex';
import {getHslaValue, getHslValue, setHslaValue, setHslValue} from './space/hsl';
import {getHwbaValue, getHwbValue, setHwbaValue, setHwbValue} from './space/hwb';
import {getRgbaColor, getRgbColor, setRgbaValue, setRgbValue} from './space/rgb';

// #region Instances

function Color(this: InternalColor, value: unknown): void {
	this[COLOR_SYMBOL] = {
		values: getColorState(value),
	};
}

Color.prototype.subscribe = subscribeToColor;
Color.prototype.toHexString = formatHexColor;
Color.prototype.toHslString = formatHslColor;
Color.prototype.toHwbString = formatHwbColor;
Color.prototype.toJSON = toJsonColor;
Color.prototype.toRgbString = formatRgbColor;
Color.prototype.toString = formatHexColor;
Color.prototype.unsubscribe = unsubscribeFromColor;

Object.defineProperties(Color.prototype, {
	alpha: {
		enumerable: true,
		get: getColorAlpha,
		set: setColorAlpha,
	},
	changes: {
		enumerable: true,
		get: getColorChanges,
	},
	hex: {
		enumerable: true,
		get: getHexColor,
		set: setHexValue,
	},
	hexa: {
		enumerable: true,
		get: getHexaColor,
		set: setHexaValue,
	},
	hsl: {
		enumerable: true,
		get: getHslValue,
		set: setHslValue,
	},
	hsla: {
		enumerable: true,
		get: getHslaValue,
		set: setHslaValue,
	},
	hwb: {
		enumerable: true,
		get: getHwbValue,
		set: setHwbValue,
	},
	hwba: {
		enumerable: true,
		get: getHwbaValue,
		set: setHwbaValue,
	},
	origin: {
		enumerable: true,
		get: getColorOrigin,
	},
	rgb: {
		enumerable: true,
		get: getRgbColor,
		set: setRgbValue,
	},
	rgba: {
		enumerable: true,
		get: getRgbaColor,
		set: setRgbaValue,
	},
});

// #endregion

// #region Functions

export function color(value: unknown): Color {
	// @ts-expect-error Using old school function constructor, so all good, no worries :-)
	return new Color(value);
}

function getColorChanges(this: InternalColor): Record<string, GenericCallback> {
	return getColorHerald(this).events;
}

function getColorHerald(instance: InternalColor): Herald<ColorChanges> {
	const state = instance[COLOR_SYMBOL];

	state.changes ??= herald<ColorChanges>({
		names: [COLOR_TYPE.wildcard, ...COLOR_TYPE.all],
		onCreate: (event, callback) => onCreateSubscription(instance, event, callback),
	});

	return state.changes;
}

function getColorOrigin(this: InternalColor): ColorType {
	return this[COLOR_SYMBOL].values.origin;
}

function onCreateSubscription(
	instance: Color,
	event: '*' | keyof Color,
	callback: GenericCallback,
): void {
	let value: unknown;

	if (event === COLOR_TYPE.wildcard) {
		value = instance;
	} else {
		value = instance[event];
	}

	callback(value);
}

function subscribeToColor(
	this: InternalColor,
	callback: GenericCallback,
	signal?: AbortSignal,
): Subscription {
	return getColorHerald(this).subscribe(COLOR_TYPE.wildcard, callback, signal);
}

function toJsonColor(this: InternalColor): string {
	return formatHexColor.call(this, this[COLOR_SYMBOL].values.alpha.value < 100);
}

function unsubscribeFromColor(this: InternalColor): void {
	this[COLOR_SYMBOL].changes?.clear();
}

// #endregion
