import { todayIn } from './engine/dates.js';

// "Today" for the records team, in their time zone. Tests pin it so dates in assertions never drift.
let pinned = null;
export const __pinTodayForTests = (d) => (pinned = d);
export const today = (timeZone) => pinned ?? todayIn(timeZone);
