export function returnsAny(): any {
	return 1;
}

export function returnsBoolean(): boolean {
	return true;
}

export function returnsMixed(): number | Promise<number> {
	return 1;
}

export function returnsNever(): never {
	throw new Error('never');
}

export async function returnsNeverAsync(): Promise<never> {
	throw new Error('never');
}
