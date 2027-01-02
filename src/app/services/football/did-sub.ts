/** The feed says whether a player was substituted with true or false, or before kick-off with { didSub: false }. */
export function didSub(value: any): boolean { return !!(typeof value === 'object' ? value?.didSub : value); }
