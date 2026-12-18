export { formatDate } from '@engine/dates.js';

/** 10744 -> "10,744" */
export const num = (n) => Number(n).toLocaleString('en-GB');
export const plural = (n, one, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
