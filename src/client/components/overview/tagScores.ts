import {getCard} from '@/client/cards/ClientCardManifest';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {hasActiveEffects} from '@/client/components/overview/discounts';
import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {PublicPlayerModel, ViewModel} from '@/common/models/PlayerModel';
import {CITY_TILES} from '@/common/TileType';
import {sum} from '@/common/utils/utils';

const CITIES = SpecialTags.CITY_COUNT;
const COLONIES = SpecialTags.COLONY_COUNT;
type Counter = Tag | typeof CITIES | typeof COLONIES;

const titles: Record<Counter, string> = {
  [Tag.BUILDING]: 'For building tags',
  [Tag.SPACE]: 'For space tags',
  [Tag.SCIENCE]: 'For science tags',
  [Tag.POWER]: 'For power tags',
  [Tag.EARTH]: 'For Earth tags',
  [Tag.JOVIAN]: 'For Jovian tags',
  [Tag.VENUS]: 'For Venus tags',
  [Tag.PLANT]: 'For plant tags',
  [Tag.MICROBE]: 'For microbe tags',
  [Tag.ANIMAL]: 'For animal tags',
  [Tag.CITY]: 'For city tags',
  [Tag.MOON]: 'For Moon tags',
  [Tag.MARS]: 'For Mars tags',
  [Tag.CRIME]: 'For crime tags',
  [Tag.GALACTIC]: 'For Galactic tags',
  [Tag.INFRASTRUCTURE]: 'For infrastructure tags',
  [Tag.WILD]: 'For wild tags',
  [Tag.CLONE]: 'For clone tags',
  [Tag.EVENT]: 'For played events',
  [CITIES]: 'For cities',
  [COLONIES]: 'For colonies',
};

type ScoreSource = {
  name: CardName;
  current?: number;
  each: number;
  per: number;
  scope?: string;
  count?: number;
  remaining?: number;
};

export type TagScore = {
  title: string;
  nextLabel: string;
  sources: Array<ScoreSource>;
  total?: number;
  next?: number;
  adjacent: number;
  points: number;
  halfPoints: number;
  asterisk: boolean;
};

function nextLabel(counter: Counter): string {
  switch (counter) {
  case CITIES: return 'With one more city';
  case COLONIES: return 'With one more colony of yours';
  case Tag.EVENT: return 'With one more event';
  default: return 'With one more tag';
  }
}

function agricolaPoints(count: number): number {
  if (count === 0) {
    return -2;
  }
  return count < 3 ? 0 : count < 5 ? 1 : 2;
}

function paysVerminPenalty(player: PublicPlayerModel, view: ViewModel, points: number): boolean {
  if (player.citiesCount > 0) {
    return points < 0;
  }
  // With no cities the score is still zero, even when the next city would cost a point.
  const owner = view.players.find((p) => p.tableau.some((card) => card.name === CardName.VERMIN && (card.resources ?? 0) >= 10));
  return owner !== undefined && (owner.color !== player.color || !player.tableau.some((card) => card.name === CardName.PUBLIC_RELATIONS));
}

/** Groups scoring cards by the counter they reward, independently of the tags printed on the cards. */
export function buildTagScores(player: PublicPlayerModel, view: ViewModel, hidden: boolean) {
  const scores = new Map<string, TagScore>();
  const {game} = view;
  const values = new Map(player.victoryPointsBreakdown.detailsCards?.map((row) => [row.cardName, row.victoryPoint]));
  const add = (counter: Counter, source: ScoreSource, delta: number, conditional = false) => {
    let score = scores.get(counter);
    if (!score) {
      score = {
        title: titles[counter], nextLabel: nextLabel(counter), sources: [],
        points: 0, halfPoints: 0, asterisk: false, adjacent: 0,
        total: hidden ? undefined : 0, next: hidden ? undefined : 0,
      };
      scores.set(counter, score);
    }
    if (conditional) {
      score.asterisk = true;
    } else if (source.per === 2 && source.each === 1) {
      score.halfPoints++;
    } else {
      score.points += source.each / source.per;
    }
    if (hidden) {
      score.sources.push({name: source.name, each: source.each, per: source.per, scope: source.scope});
    } else {
      score.sources.push(source);
      if (score.total !== undefined && source.current !== undefined) {
        score.total += source.current;
        score.next = (score.next ?? 0) + delta;
      } else {
        score.total = score.next = undefined;
      }
    }
    return score;
  };

  for (const card of player.tableau) {
    if (!hasActiveEffects(card)) {
      continue;
    }
    const name = card.name;
    const definition = getCard(name);
    const vp = definition?.victoryPoints;
    const current = card.currentVictoryPoints ?? values.get(name);
    if (name === CardName.ROOFTOP_GARDENS_OF_NOCTIS) {
      const score = add(CITIES, {name, current, each: 1, per: 1, scope: 'Your cities on Mars'}, 1, true);
      score.nextLabel = 'With one more city of yours on Mars';
      continue;
    }
    if (name === CardName.AGRICOLA_INC) {
      for (const tag of game.tags) {
        if (tag === Tag.EVENT || tag === Tag.WILD || tag === Tag.CLONE) {
          continue;
        }
        // Each tag contributes only its own tier, never the corporation's score for the entire tableau.
        const count = player.tags[tag] ?? 0;
        const remaining = [1, 3, 5].find((threshold) => threshold > count);
        const points = agricolaPoints(count);
        add(tag, {name, current: points, each: 0, per: 1, scope: 'Tag thresholds', remaining: remaining && remaining - count},
          agricolaPoints(count + 1) - points, true);
      }
      continue;
    }

    // Some special rules (e.g. the archive) print a counter in the card metadata.
    const printed = definition?.metadata.victoryPoints ?? card.customCard?.metadata.victoryPoints;
    const rule: typeof vp = typeof vp !== 'object' && typeof printed === 'object' && printed.item?.type === 'tag' ?
      {tag: printed.item.tag, each: printed.points, per: printed.target} : vp;
    if (typeof rule !== 'object') {
      continue;
    }
    const each = rule.each ?? 1;
    const per = rule.per ?? 1;
    let counter: Counter;
    let count: number;
    let scope: string | undefined;
    if (rule.tag !== undefined) {
      const tag = rule.tag;
      counter = tag;
      count = rule.all ? sum(view.players.map((p) => p.tags[tag] ?? 0)) : player.tags[tag] ?? 0;
    } else if (rule.cities !== undefined) {
      counter = CITIES;
      if (rule.nextToThis) {
        const score = add(counter, {name, current, each, per, scope: 'Adjacent cities'}, 0, true);
        score.adjacent += each;
        continue;
      }
      const cityCount = (spaces: typeof game.spaces) => spaces.filter((space) => space.tileType !== undefined && CITY_TILES.has(space.tileType)).length;
      count = rule.all === false ? player.citiesCount : cityCount(game.spaces) + cityCount(game.venusPhase2?.spaces ?? []);
      scope = rule.all === false ? 'Your cities' : 'All cities in play';
    } else if (rule.colonies !== undefined) {
      counter = COLONIES;
      count = rule.all ? sum(game.colonies.map((tile) => tile.colonies.length)) : player.coloniesCount;
      scope = rule.all ? 'All colonies in play' : 'Your colonies';
    } else {
      continue;
    }
    // A card pays only on its own complete groups. Combining the fractions before rounding changes the result.
    const remaining = per - count % per;
    add(counter, {name, current, each, per, scope, count, remaining: per > 1 ? remaining : undefined}, remaining === 1 ? each : 0);
  }

  // Vermin is scored against every city owner, including players who did not play the card.
  const vermin = values.get(CardName.VERMIN);
  if (vermin !== undefined && paysVerminPenalty(player, view, vermin)) {
    const score = add(CITIES, {name: CardName.VERMIN, current: vermin, each: -1, per: 1, scope: 'Your cities'}, -1, true);
    if (score.nextLabel === 'With one more city') {
      score.nextLabel = 'With one more city of yours';
    }
  }
  return scores;
}
