// The 2D engine owns the dice and geometry. Use the selected Army weapon modes.
import army from './army-data.json' with {type:'json'}
export {dist,pointRect,segmentRect,resolveDice,critical} from './rules2d/engine.js'
export const WEAPONS=army.weapons
export function rangeMod(w,d){return WEAPONS[w].bands.find(([max])=>d<=max+1e-8)?.[1]??null}
