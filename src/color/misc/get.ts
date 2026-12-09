import {round} from '../../internal/math/misc';
import {clamp} from '../../internal/number';
import type {
	Color,
	HSLAColor,
	HSLColor,
	HWBAColor,
	HWBColor,
	RGBAColor,
	RGBColor,
} from '../../models/color.model';
import {COLOR_DEFAULTS, COLOR_MAX, COLOR_SRGB, COLOR_TYPE} from '../constants';
import {color} from '../instance';
import {getColorFromState, getColorState} from './state';

// #region Functions

function getChannelLuminance(value: number): number {
	const channel = value / COLOR_MAX.hex;

	return channel <= COLOR_SRGB.luminanceMinimum
		? channel / COLOR_SRGB.luminanceMultiplier
		: ((channel + COLOR_SRGB.luminanceOffset) / COLOR_SRGB.luminanceModifier) **
				COLOR_SRGB.luminanceExponent;
}

function getClampedValue(
	value: unknown,
	minimum: number,
	maximum: number,
	rounding?: boolean,
): number {
	if (typeof value !== 'number' || !Number.isFinite(value)) {
		return minimum;
	}

	const actual = (rounding ?? false) ? round(value) : value;

	return clamp(actual, minimum, maximum);
}

export function getDegrees(value: unknown): number {
	return Number.isFinite(value)
		? (((value as number) % COLOR_MAX.degree) + COLOR_MAX.degree) % COLOR_MAX.degree
		: 0;
}

/**
 * Get a foreground color _(usually text)_ based on a background color's luminance as an unprefixed hex color string
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a white foreground color will be returned
 *
 * @param value Original value
 * @param hex Get the foreground color as a hex string
 * @returns Foreground color
 */
export function getForegroundColor(value: unknown, hex: true): string;

/**
 * Get a foreground color _(usually text)_ based on a background color's luminance
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a white foreground color will be returned
 *
 * @param value Original value
 * @returns Foreground color
 */
export function getForegroundColor(value: unknown): Color;

export function getForegroundColor(value: unknown, hex?: unknown): string | Color {
	const luminance = getLuminance(getColorFromState(getColorState(value), COLOR_TYPE.rgb));

	const foreground =
		getRatio(luminance, 0) > getRatio(1, luminance)
			? COLOR_DEFAULTS.hexBlack
			: COLOR_DEFAULTS.hexWhite;

	return hex === true ? foreground : color(foreground);
}

/**
 * Get the hex color _(with alpha channel, i.e., opacity)_ from any kind of value
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a black hex color will be returned
 *
 * @param value Original value
 * @returns Hex color string
 */
export function getHexaColor(value: unknown): string {
	const {alpha, hex} = getColorState(value);

	return `${hex}${alpha.hex}`;
}

/**
 * Get the hex color from any kind of value
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a black hex color will be returned
 *
 * @param value Original value
 * @returns Hex color string
 */
export function getHexColor(value: unknown): string {
	return getColorFromState(getColorState(value), COLOR_TYPE.hex);
}

export function getHexValue(value: unknown): number {
	return getClampedValue(value, 0, COLOR_MAX.hex, true);
}

/**
 * Get the _HSLA_ color from any kind of value
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a black _HSLA_ color will be returned
 *
 * @param value Original value
 * @returns _HSLA_ color
 */
export function getHslaColor(value: unknown): HSLAColor {
	const state = getColorState(value);
	const hsl = getColorFromState(state, COLOR_TYPE.hsl);

	return {
		...hsl,
		alpha: state.alpha.value,
	};
}

/**
 * Get the _HWB_ color from any kind of value
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a black _HWB_ color will be returned
 *
 * @param value Original value
 * @returns _HWB_ color
 */
export function getHwbColor(value: unknown): HWBColor {
	return getColorFromState(getColorState(value), COLOR_TYPE.hwb);
}

/**
 * Get the _HWBA_ color from any kind of value
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a black _HWBA_ color will be returned
 *
 * @param value Original value
 * @returns _HWBA_ color
 */
export function getHwbaColor(value: unknown): HWBAColor {
	const state = getColorState(value);
	const hwb = getColorFromState(state, COLOR_TYPE.hwb);

	return {
		...hwb,
		alpha: state.alpha.value,
	};
}

/**
 * Get the _HSL_ color from any kind of value
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a black _HSL_ color will be returned
 *
 * @param value Original value
 * @returns _HSL_ color
 */
export function getHslColor(value: unknown): HSLColor {
	return getColorFromState(getColorState(value), COLOR_TYPE.hsl);
}

function getLuminance(rgb: RGBColor): number {
	return (
		COLOR_SRGB.luminanceRed * getChannelLuminance(rgb.red) +
		COLOR_SRGB.luminanceGreen * getChannelLuminance(rgb.green) +
		COLOR_SRGB.luminanceBlue * getChannelLuminance(rgb.blue)
	);
}

export function getPercentage(value: unknown): number {
	return getClampedValue(value, 0, COLOR_MAX.percent);
}

function getRatio(lighter: number, darker: number): number {
	return (lighter + COLOR_SRGB.contrastOffset) / (darker + COLOR_SRGB.contrastOffset);
}

/**
 * Get the _RGBA_ color from any kind of value
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a black _RGBA_ color will be returned
 *
 * @param value Original value
 * @returns _RGBA_ color
 */
export function getRgbaColor(value: unknown): RGBAColor {
	const state = getColorState(value);
	const rgb = getColorFromState(state, COLOR_TYPE.rgb);

	return {
		...rgb,
		alpha: state.alpha.value,
	};
}

/**
 * Get the _RGB_ color from any kind of value
 *
 * - Values that can be parsed are: hex(a) color strings, as well as _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a black _RGB_ color will be returned
 *
 * @param value Original value
 * @returns _RGB_ color
 */
export function getRgbColor(value: unknown): RGBColor {
	return getColorFromState(getColorState(value), COLOR_TYPE.rgb);
}

// #endregion
