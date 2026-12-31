// What several files here have to know.
/** Pounds to cart a tonne on from the old station to the next line, some ten miles at what carting costs here. */
export const CARTING = 2;

/** Has the railway been closed? The event leaves its name on what can't be had. */
export const closed = world => !!world.time?.short.some(s => s.by === 'no-railway:closed');

/** People in a place, counted in its houses. */
export const people = (game, place) => game.buildings(place).reduce((sum, b) => sum + b.people, 0);

/** Our own table: how many people each place had, and since when the railway has been closed. */
export const notes = world => world.mods?.['no-railway'];
