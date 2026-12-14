import {expect, test} from 'vite-plus/test';
import {
	getColor,
	isHexColor,
	isHslaColor,
	isHslColor,
	isHwbaColor,
	isHwbColor,
	isRgbaColor,
	isRgbColor,
	isSubscription,
	type Color,
} from '../../src';

test('color, subscription', () => {
	function onHex(hex: string) {
		values.hexes.push(hex);
	}

	const color = getColor('#f00');

	const values = {
		instance: undefined as unknown as Color,
		hexes: [] as string[],
		signaled: [] as string[],
	};

	expect(values.instance).toBeUndefined();
	expect(values.hexes).toEqual([]);

	color.subscribe(instance => {
		values.instance = instance;
	});

	const hexOne = color.changes.hex(onHex);
	const hexTwo = color.changes.hex(onHex);

	expect(hexOne).toBe(hexTwo);

	expect(isSubscription(hexOne)).toBe(true);
	expect(isSubscription(hexTwo)).toBe(true);
	expect(isSubscription(color)).toBe(false);

	const controller = new AbortController();

	color.changes.hex(hex => {
		values.signaled.push(hex);
	}, controller.signal);

	expect(() => {
		color.changes.hex(() => {}, AbortSignal.abort());
	}).toThrow();

	color.changes.hex(hex => {
		expect(isHexColor(hex)).toBe(true);
	});

	color.changes.hexa(hexa => {
		expect(isHexColor(hexa, true)).toBe(true);
	});

	color.changes.hsl(hsl => {
		expect(isHslColor(hsl)).toBe(true);
	});

	color.changes.hsla(hsla => {
		expect(isHslaColor(hsla)).toBe(true);
	});

	color.changes.hwb(hwb => {
		expect(isHwbColor(hwb)).toBe(true);
	});

	color.changes.hwba(hwba => {
		expect(isHwbaColor(hwba)).toBe(true);
	});

	color.changes.rgb(rgb => {
		expect(isRgbColor(rgb)).toBe(true);
	});

	color.changes.rgba(rgba => {
		expect(isRgbaColor(rgba)).toBe(true);
	});

	expect(values.instance).toBe(color);
	expect(values.hexes).toEqual(['ff0000']);
	expect(values.signaled).toEqual(['ff0000']);

	controller.abort();

	color.hex = '#0f0';

	expect(values.instance).toBe(color);
	expect(values.hexes).toEqual(['ff0000', '00ff00']);
	expect(values.signaled).toEqual(['ff0000']);

	color.unsubscribe();

	color.hex = '#00f';

	expect(values.instance).toBe(color);
	expect(values.hexes).toEqual(['ff0000', '00ff00']);
	expect(values.signaled).toEqual(['ff0000']);
});

test('color, subscription: failing first value', () => {
	const color = getColor('#f00');
	const error = new Error('test');

	const counts = {
		hex: 0,
		wildcard: 0,
	};

	expect(() =>
		color.subscribe(() => {
			counts.wildcard += 1;

			throw error;
		}),
	).toThrow(error);

	expect(() =>
		color.changes.hex(() => {
			counts.hex += 1;

			throw error;
		}),
	).toThrow(error);

	expect(counts).toEqual({hex: 1, wildcard: 1});

	// Removed when subscribing failed, so they should not be called again
	color.hex = '#0f0';

	expect(counts).toEqual({hex: 1, wildcard: 1});
});
