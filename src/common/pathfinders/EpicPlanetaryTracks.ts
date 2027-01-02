import {Tag} from '../cards/Tag';
import {Reward} from './Reward';

export const EPIC_PLANETS = [Tag.MOON, Tag.VENUS, Tag.MARS, Tag.JOVIAN] as const;
export type EpicPlanet = typeof EPIC_PLANETS[number];
export const EPIC_TRACK_LIMIT = 23;
export const EPIC_PLANET_NAMES = {moon: 'Moon', venus: 'Venus', mars: 'Mars', jovian: 'Jovian'} as const;

export type EpicReward = Exclude<Reward, '1vp' | '2vp' | '6mc' | 'any_resource'> |
  '5mc' | 'trade' | 'colony' | 'fleet' | 'science' | 'data' | 'card_resource' | 'floater_array' | 'gas_mine';

type Spot = {top?: Array<EpicReward>, bottom?: Array<EpicReward>};

// EPIC 2.3, planetary board. Top goes to the mover, bottom to each current leader.
export const EPIC_REWARDS: Record<EpicPlanet, Partial<Record<number, Spot>>> = {
  moon: {
    4: {top: ['titanium'], bottom: ['steel']},
    7: {top: ['resource', 'resource'], bottom: ['3mc']},
    10: {top: ['steel_production'], bottom: ['resource']},
    12: {top: ['delegate']},
    14: {top: ['card_resource'], bottom: ['card_resource']},
    18: {top: ['moon_road'], bottom: ['titanium_production']},
    20: {top: ['delegate']},
    22: {top: ['moon_mine']},
  },
  venus: {
    3: {top: ['floater', 'heat'], bottom: ['heat']},
    6: {top: ['heat_production'], bottom: ['energy']},
    9: {top: ['venus_scale'], bottom: ['floater']},
    11: {top: ['delegate']},
    13: {top: ['energy_production'], bottom: ['energy']},
    16: {top: ['floater_array']},
    19: {top: ['card', 'card'], bottom: ['5mc']},
    22: {top: ['gas_mine']},
  },
  mars: {
    2: {bottom: ['steel']},
    6: {top: ['steel_production'], bottom: ['steel']},
    9: {top: ['plant_production'], bottom: ['plant']},
    12: {top: ['tr'], bottom: ['card']},
    14: {top: ['delegate']},
    16: {top: ['data', 'data'], bottom: ['steel']},
    18: {top: ['greenery'], bottom: ['plant']},
    22: {top: ['city'], bottom: ['tr']},
  },
  jovian: {
    3: {bottom: ['titanium']},
    6: {top: ['trade'], bottom: ['card']},
    9: {top: ['titanium_production'], bottom: ['titanium']},
    11: {top: ['delegate']},
    14: {top: ['ocean'], bottom: ['5mc']},
    17: {top: ['fleet']},
    19: {top: ['titanium_production'], bottom: ['titanium']},
    20: {top: ['science']},
    22: {top: ['colony']},
  },
};
