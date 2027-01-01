// The contracts between the parts of the game, and between the game and its mods. Types only: nothing here runs, and
// nothing has to be installed to play or to write a mod. An editor that knows TypeScript reads them if a file says
//   /** @type {import('../../../contracts').Layer} */
// Checked by `node tools/types.mjs`. A contract changes in a commit of its own, with the three mods in mods/ passing.
export * from './pack';
export * from './time';
export * from './goods';
export * from './kit';
export * from './place';
export * from './words';
export * from './sheets';
export * from './game';
export * from './acts';
export * from './month';
export * as Departments from './departments';
export * from './save';
export * from './picture';
export * from './world';
export * as Play from './play';
export type { Voice, Line } from './play';
