import {CustomBoardDefinition, CustomSpaceDef, customSpaceId} from './CustomBoardDefinition';
import {SpaceBonus} from './SpaceBonus';
import {SpaceType} from './SpaceType';
import {TERRA_CIMMERIA_COLONY_COST} from '../constants';

// EPIC Mars, TTS workshop 2954115978. Read each printed row west to east.
// Rulebook p. 9: white = ocean, grey/white = mixed, any black side = land.
const {PLANT: P, STEEL: S, TITANIUM: Ti, HEAT: H, DRAW_CARD: Card, DATA: Data, MICROBE: Microbe,
  SCIENCE: Science, MEGACREDITS: MC, TEMPERATURE: Temp, OCEAN: Ocean} = SpaceBonus;

function land(...bonus: Array<SpaceBonus>) {
  return {spaceType: SpaceType.LAND, bonus};
}
function sea(...bonus: Array<SpaceBonus>) {
  return {spaceType: SpaceType.OCEAN, bonus};
}
function mixed(...bonus: Array<SpaceBonus>) {
  return {spaceType: SpaceType.COVE, bonus};
}
function mountain(...bonus: Array<SpaceBonus>) {
  return {...land(...bonus), volcanic: true};
}
function mixedMountain(...bonus: Array<SpaceBonus>) {
  return {...mixed(...bonus), volcanic: true};
}
function noctis(...bonus: Array<SpaceBonus>) {
  return {...land(...bonus), reserved: true};
}

const rows = [
  [sea(Ti, Card), land(), land(S), land(S), land(Temp), land(H, Card), land(H, H), land(S), land(), sea()],
  [sea(P), sea(P), sea(P, P), sea(P), sea(P), sea(), sea(), sea(), sea(), sea(), sea(), sea(S), sea(Ti, Ti)],
  [sea(), mixed(P), land(S, S), land(P), land(P), sea(P, P), sea(), sea(P, P), mixed(P, P), mixed(P, P), mixed(P, P), sea(P, P), sea(S), sea(Card, Card), sea(Ti), sea()],
  [sea(P), mountain(S), land(S), land(Ti), land(), mixed(P, P), sea(P, P), mixed(P, P), mixed(P, P), mixed(P), land(P), land(P, P), mixed(P, P), sea(S), sea(S), mixedMountain(Ti, Ti), mixedMountain(P)],
  [sea(P, P), land(S), mountain(Card, Card, Card), mountain(Card), land(MC, MC, MC, MC, MC), land(), mixed(Microbe, Card), mixed(Data, Card, Data), mixed(P), land(), land(Card, Card), land(), land(P), sea(Ti, Card), mixed(P, P), mixed(P, P), mixedMountain(S, S), mixed(P)],
  [mixed(P, P), land(P, P), land(P), mountain(Ti, P), noctis(P, P), land(P), land(P), mixed(P, P), mixed(Science, Card), land(), land(), land(), land(), land(P), land(P), land(P), land(P, P), mixed(P, P), mixed(P, P)],
  [land(P), land(P), mountain(Ti, Card), land(P, P), land(P, P), land(P, P), mixed(P, P), land(Ti, P), land(), land(S), land(S), land(), land(P, P), land(P), land(P), land(P), land(P, P), land(P, P)],
  [land(), land(), land(), land(), land(), land(P), land(P), land(), land(S), land(S, S), land(S), sea(Card, Card, Card), mixed(P), land(P), land(), land(Card), land(Card)],
  [land(S, Ti), land(), land(S), land(S, S), land(P), mixed(P, P), sea(Card, Card), land(), land(S), land(), sea(Ti), sea(P, Card), mixed(P, P), land(), land(S), land(S, S)],
  [land(), land(Card), land(Card), land(S), land(Ti, Ti), land(H, H), land(), land(H, H), land(P), land(H, H), land(Ti), land(), land()],
  [land(), land(), land(), land(H, H), land(Ocean), land(Ti), land(H, H), land(), land(), land(Data, Ti)],
];

export function epicMarsBoard(): CustomBoardDefinition {
  const spaces: Array<CustomSpaceDef> = [];
  for (const [index, row] of rows.entries()) {
    const y = index + 4;
    const start = (19 + Math.abs(9 - y) - row.length) / 2;
    row.forEach((cell, offset) => {
      spaces.push({...cell, bonus: [...cell.bonus], id: customSpaceId(spaces.length), x: start + offset, y});
    });
  }
  return {
    version: 1, name: 'EPIC Mars · 167', rows: 19, spaces, milestones: [], awards: [],
    placementBonusCosts: {temperature: 3, ocean: 5, colony: TERRA_CIMMERIA_COLONY_COST},
  };
}

const printed = epicMarsBoard().spaces;

// Custom maps can share the outline or name. Never infer printed rules from either alone.
export function matchesEpicMars(spaces: ReadonlyArray<CustomSpaceDef>): boolean {
  return spaces.length === printed.length && spaces.every((space, i) => {
    const cell = printed[i];
    return space.id === cell.id && space.x === cell.x && space.y === cell.y && space.spaceType === cell.spaceType &&
      space.reserved === cell.reserved && space.volcanic === cell.volcanic &&
      space.bonus.length === cell.bonus.length && space.bonus.every((b, j) => b === cell.bonus[j]);
  });
}
