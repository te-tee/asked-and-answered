export { formatDate } from '@engine/dates.js';

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
