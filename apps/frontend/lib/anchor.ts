/**
 * Whether the browser can place a popover against its anchor itself (CSS
 * anchor positioning). Shared by the dropdown menu and the tooltip, which both
 * fall back to measuring with `getBoundingClientRect` when it cannot.
 *
 * Cannot change at runtime, so it is read once rather than on every open. On
 * the server it is `false`, which is harmless: it is only read from event
 * handlers, in the browser.
 */
export const ANCHOR_SUPPORTED = typeof CSS !== "undefined" && CSS.supports("position-anchor: --a");
