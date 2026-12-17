// The one place that says what time it is, so the tests can jump ahead instead of waiting.
let ahead = 0;
export const now = () => new Date(Date.now() + ahead);
export const jump = (ms: number) => { ahead += ms; };
export const SECOND = 1000, MINUTE = 60 * SECOND, HOUR = 60 * MINUTE, DAY = 24 * HOUR;
