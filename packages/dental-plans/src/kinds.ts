// What the contracts and the database need of the rules: names and limits, without the arithmetic, so
// a page that only reads a contract loads no decimal library.
export * from './limits.ts';
export { READY_GROUPS, type ReadyGroup } from './ready-kinds.ts';
export * from './states.ts';
export * from './treatments.ts';
