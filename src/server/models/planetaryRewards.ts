import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {TRSource} from '@/common/cards/TRSource';
import {CardResource} from '@/common/CardResource';
import {PLANETARY_TRACKS} from '@/common/pathfinders/PlanetaryTracks';
import {Reward} from '@/common/pathfinders/Reward';
import {ALL_RESOURCES} from '@/common/Resource';
import type {PlanetPr} from '@/server/cards/pathfinders/PlanetPr';
import type {PlanetPrII} from '@/server/cards/pathfinders/PlanetPrII';
import {isPlanetaryTag, PlanetaryTag} from '@/server/pathfinders/PathfindersData';
import {ProjectEffects} from './ProjectEffects';
import {tokenGain} from './projectTokens';

const TRACK_NAME = {
  [Tag.EARTH]: 'Earth track', [Tag.MARS]: 'Mars track', [Tag.JOVIAN]: 'Jovian track',
  [Tag.VENUS]: 'Venus track', [Tag.MOON]: 'Moon track',
};

function floater(effects: ProjectEffects) {
  if (effects.player.getResourceCards(CardResource.FLOATER).length || effects.card.resourceType === CardResource.FLOATER) {
    tokenGain(effects, CardResource.FLOATER, 1);
  }
}

/** Walk a private copy of the track positions. Multiple tags on a card can cross different rewards. */
export function planetaryRewards(effects: ProjectEffects, source: TRSource) {
  const {player, card} = effects;
  const {game} = player;
  const data = game.pathfindersData;
  if (!data || !game.gameOptions.expansions.pathfinders || game.gameOptions.epicOptions?.planetaryTracks) {
    return;
  }
  const positions = {...data};
  const planet = player.tableau.get(CardName.PLANET_PR) as PlanetPr | undefined;
  const planetII = player.tableau.get(CardName.PLANET_PR_II) as PlanetPrII | undefined;
  let last = (planet ?? planetII)?.lastPlanetaryTag;

  function grant(reward: Reward, name: string) {
    switch (reward) {
    case 'card': effects.record({kind: 'hand', amount: 1, before: player.cardsInHand.length}); break;
    case '3mc': effects.add('megacredits', 3, name); break;
    case '6mc': effects.add('megacredits', 6, name); break;
    case 'plant': effects.add('plants', 1, name); break;
    case 'steel':
    case 'titanium':
    case 'heat':
    case 'energy': effects.add(reward, 1, name); break;
    case 'energy_production': effects.production('energy', 1); break;
    case 'heat_production': effects.production('heat', 1); break;
    case 'plant_production': effects.production('plants', 1); break;
    case 'titanium_production': effects.production('titanium', 1); break;
    case 'steel_production': effects.production('steel', 1); break;
    case 'delegate':
      if (!game.turmoil) {
        effects.add('megacredits', 3, name);
      } else if (game.turmoil.delegateReserve.has(player)) {
        effects.reward(CardName.NEPOTISM, 'megacredits', 1);
      }
      break;
    case 'resource':
    case 'any_resource':
      effects.choose(name, ALL_RESOURCES.map((resource) => ({amounts: [{resource, amount: 1}]})));
      break;
    case 'floater': floater(effects); break;
    case 'tr': source.tr = (source.tr ?? 0) + 1; break;
    case 'ocean': source.oceans = (source.oceans ?? 0) + 1; break;
    case 'venus_scale': source.venus = (source.venus ?? 0) + 1; break;
    case 'greenery': source.oxygen = (source.oxygen ?? 0) + 1; effects.bonusGreenery = true; break;
    case 'city': effects.bonusCity = true; break;
    case 'moon_mine': source.moonMining = (source.moonMining ?? 0) + 1; break;
    case 'moon_road': source.moonLogistic = (source.moonLogistic ?? 0) + 1; break;
    }
  }

  function raise(tag: PlanetaryTag, steps: number) {
    if (positions[tag] < 0) {
      return;
    }
    const track = PLANETARY_TRACKS[tag].spaces;
    const end = Math.min(positions[tag] + steps, track.length - 1);
    while (positions[tag] < end) {
      const space = track[++positions[tag]];
      const bonuses = [...space.risingPlayer, ...space.everyone];
      for (const reward of bonuses) {
        grant(reward, TRACK_NAME[tag]);
      }
      if (planet && bonuses.length) {
        switch (tag) {
        case Tag.EARTH: effects.add('megacredits', 2, planet.name); break;
        case Tag.VENUS: floater(effects); break;
        case Tag.JOVIAN: effects.add('titanium', 1, planet.name); break;
        case Tag.MARS:
        case Tag.MOON: effects.add('steel', 1, planet.name); break;
        }
      }
    }
  }

  if (card.name === CardName.ECONOMIC_HELP) {
    const active = game.tags.filter(isPlanetaryTag).filter((tag) => positions[tag] >= 0 && positions[tag] < PLANETARY_TRACKS[tag].spaces.length - 1);
    const lowest = Math.min(...active.map((tag) => positions[tag]));
    const targets = active.filter((tag) => positions[tag] === lowest);
    for (const tag of targets) {
      raise(tag, targets.length === 1 ? 3 : 2);
    }
  }
  if (effects.action === 'double-down') {
    return;
  }
  for (const tag of card.tags) {
    if (!isPlanetaryTag(tag)) {
      continue;
    }
    const repeat = (planet || planetII) && last === tag;
    raise(tag, repeat ? 2 : 1);
    if (repeat && planetII) {
      effects.add('megacredits', 2, planetII.name);
    }
    last = tag;
  }
}
