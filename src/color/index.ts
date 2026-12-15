import type {Color} from '../models/color.model';
import {color} from './instance';
import {isColor} from './misc/is';

// #region Functions

/**
 * Get a _Color_ from any kind of value
 *
 * - Can parse hex(a) color strings, and _HSL(A)_, _HWB(A)_, and _RGB(A)_ color objects
 * - If the value cannot be parsed, a black _Color_ is returned
 *
 * @param value Original value
 * @returns _Color_ instance
 */
export function getColor(value: unknown): Color {
	return isColor(value) ? value : color(value);
}

// #endregion

// #region Exports

export {
	type ColorType,
	type ColorTypeExtended,
	type ColorValue,
	type ColorValueExtended,
	type HSLAColor,
	type HSLColor,
	type HWBAColor,
	type HWBColor,
	type RGBAColor,
	type RGBColor,
} from '../models/color.model';
export {
	getForegroundColor,
	getHexaColor,
	getHexColor,
	getHslaColor,
	getHslColor,
	getHwbaColor,
	getHwbColor,
	getRgbaColor,
	getRgbColor,
} from './misc/get';
export {
	isColor,
	isHexColor,
	isHslaColor,
	isHslColor,
	isHwbaColor,
	isHwbColor,
	isRgbaColor,
	isRgbColor,
} from './misc/is';
export {
	getNormalizedHex,
	hexToHsl,
	hexToHsla,
	hexToHwb,
	hexToHwba,
	hexToRgb,
	hexToRgba,
} from './space/hex';
export {hslToHex, hslToHwb, hslToHwba, hslToRgb, hslToRgba} from './space/hsl';
export {hwbToHex, hwbToHsl, hwbToHsla, hwbToRgb, hwbToRgba} from './space/hwb';
export {rgbToHex, rgbToHsl, rgbToHsla, rgbToHwb, rgbToHwba} from './space/rgb';
export type {Color};

// #endregion
