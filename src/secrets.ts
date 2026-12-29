/**
 * Only messages every player could read reach the page.
 * Foundry's own `visible` is true for whispered rolls, so it cannot be trusted here.
 */
export function isPublic(message: { whisper?: unknown[]; blind?: boolean }): boolean {
  return !message.whisper?.length && !message.blind;
}
