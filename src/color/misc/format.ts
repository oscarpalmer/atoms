import {COLOR_SYMBOL, COLOR_TYPE} from '../constants';
import type {ColorState, InternalColor} from '../../models/color.model';
import {getColorFromState} from './state';
import {round} from '../../internal/math/misc';

// #region Functions

export function formatHexColor(this: InternalColor, alpha?: boolean): string {
	return `#${alpha === true ? this.hexa : this.hex}`;
}

export function formatHslColor(this: InternalColor, alpha?: boolean): string {
	const {values} = this[COLOR_SYMBOL];

	const {hue, lightness, saturation} = getColorFromState(values, COLOR_TYPE.hsl);

	const roundedHue = round(hue, 2);
	const roundedLightness = round(lightness, 2);
	const roundedSaturation = round(saturation, 2);

	return `hsl(${roundedHue}deg ${roundedSaturation}% ${roundedLightness}%${getSuffix(values, alpha)})`;
}

export function formatHwbColor(this: InternalColor, alpha?: boolean): string {
	const {values} = this[COLOR_SYMBOL];

	const {blackness, hue, whiteness} = getColorFromState(values, COLOR_TYPE.hwb);

	const roundedBlackness = round(blackness, 2);
	const roundedHue = round(hue, 2);
	const roundedWhiteness = round(whiteness, 2);

	return `hwb(${roundedHue}deg ${roundedWhiteness}% ${roundedBlackness}%${getSuffix(values, alpha)})`;
}

export function formatRgbColor(this: InternalColor, alpha?: boolean): string {
	const {values} = this[COLOR_SYMBOL];

	const {blue, green, red} = getColorFromState(values, COLOR_TYPE.rgb);

	return `rgb(${red} ${green} ${blue}${getSuffix(values, alpha)})`;
}

function getSuffix(state: ColorState, alpha?: boolean): string {
	return alpha === true ? ` / ${state.alpha.value}%` : '';
}

// #endregion
