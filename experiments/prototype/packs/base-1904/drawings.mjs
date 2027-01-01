// The drawings are today's make(...), as they are. They bring their own tools instead of taking those they are handed.
import { ADD as homes } from '../../kits/homes.mjs';
import { ADD as works } from '../../kits/works.mjs';

/** @type {import('../../contracts').Table<import('../../contracts').Drawing>} */
export default Object.fromEntries(Object.entries({ ...homes, ...works }).map(([id, k]) => [id, k.make]));
