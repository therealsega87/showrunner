/** The window already open with this id. A constructor may return it, so Foundry's settings and our buttons share one. */
export const openWindow = (id: string): any => foundry.applications.instances.get(id);
