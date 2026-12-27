import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {ClientCard} from '@/common/cards/ClientCard';
import {Tag} from '@/common/cards/Tag';
import {Resource} from '@/common/Resource';
import {PublicPlayerModel, ViewModel} from '@/common/models/PlayerModel';
import {getCard} from '@/client/cards/ClientCardManifest';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {cardRebates} from '@/client/components/overview/discounts';
import {InterfaceTagsType} from '@/client/components/overview/playerTagDetails';

export type TagBuffKind = 'trigger' | 'discount' | 'rebate' | 'points' | 'protection' | 'substitution' | 'fleet';

// One active source of a modifier shown for a tag or counter.
export type TagBuff = {
  kind: TagBuffKind;
  source: string;
  text: string;
};

export type TagBuffMap = Partial<Record<InterfaceTagsType, ReadonlyArray<TagBuff>>>;

type TagEffect = {
  tag: Tag;
  text: string;
};

const TAG_VALUES = new Set<string>(Object.values(Tag));
const EFFECT_TAG_CACHE = new Map<CardName, ReadonlyArray<TagEffect>>();

const RESOURCE_NAMES: Partial<Record<Resource, string>> = {
  [Resource.MEGACREDITS]: 'M€',
  [Resource.STEEL]: 'steel',
  [Resource.TITANIUM]: 'titanium',
  [Resource.PLANTS]: 'plants',
  [Resource.ENERGY]: 'energy',
  [Resource.HEAT]: 'heat',
};

function isTagPlayEffect(text: string): boolean {
  return /\btags?\b/i.test(text) && /\b(when|whenever|each time|after)\b[\s\S]*\bplay(?:ed|ing|s)?\b/i.test(text);
}

function collectEffectContent(value: unknown, tags: Set<Tag>, texts: Array<string>): void {
  if (typeof value === 'string') {
    texts.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectEffectContent(item, tags, texts);
    }
    return;
  }
  if (value === null || typeof value !== 'object') {
    return;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.tag === 'string' && TAG_VALUES.has(record.tag)) {
    tags.add(record.tag as Tag);
  }
  if (typeof record.text === 'string') {
    texts.push(record.text);
  }
  for (const child of Object.values(record)) {
    if (Array.isArray(child) || (child !== null && typeof child === 'object')) {
      collectEffectContent(child, tags, texts);
    }
  }
}

/** Reads the action printed on a played card, including plain-text action rows. */
export function actionText(name: CardName): string {
  const texts: Array<string> = [];
  collectEffectContent(getCard(name)?.metadata.renderData, new Set(), texts);
  return texts.find((text) => text.startsWith('Action:')) ?? '';
}

export function availableActionBuffs(player: PublicPlayerModel) {
  const names = player.availableBlueCardActions ?? player.tableau
    .map((card) => card.name)
    .filter((name) => {
      const card = getCard(name);
      return card?.hasAction && card.type !== CardType.CEO && !player.actionsThisGeneration?.includes(name);
    });
  return names.map((source) => ({source, text: actionText(source)}));
}

function collectTagEffects(node: unknown, effects: Array<TagEffect>): void {
  if (Array.isArray(node)) {
    for (const item of node) {
      collectTagEffects(item, effects);
    }
    return;
  }
  if (node === null || typeof node !== 'object') {
    return;
  }
  const record = node as Record<string, unknown>;
  if (record.is === 'effect') {
    const tags = new Set<Tag>();
    const texts: Array<string> = [];
    collectEffectContent(record.rows, tags, texts);
    const text = texts.join(' ').replace(/\s+/g, ' ').trim();
    if (tags.size > 0 && isTagPlayEffect(text)) {
      for (const tag of tags) {
        effects.push({tag, text});
      }
    }
    return;
  }
  for (const child of Object.values(record)) {
    if (Array.isArray(child) || (child !== null && typeof child === 'object')) {
      collectTagEffects(child, effects);
    }
  }
}

function tagEffectsOf(cardName: CardName): ReadonlyArray<TagEffect> {
  const cached = EFFECT_TAG_CACHE.get(cardName);
  if (cached !== undefined) {
    return cached;
  }
  const card = getCard(cardName);
  const effects: Array<TagEffect> = [];
  if (card !== undefined) {
    collectTagEffects(card.metadata.renderData, effects);
  }
  EFFECT_TAG_CACHE.set(cardName, effects);
  return effects;
}

function cardDescription(card: ClientCard): string {
  const description = card.metadata.description;
  if (description === undefined) {
    return '';
  }
  return typeof description === 'string' ? description : description.text;
}

function grantsPermanentTradeFleet(card: ClientCard): boolean {
  if (card.type === CardType.EVENT) {
    return false;
  }
  const description = cardDescription(card);
  return /(?:gain|start with)[^.]*\btrade fleets?\b/i.test(description) &&
    !/remove that trade fleet/i.test(description);
}

function rebateText(resources: ReadonlyArray<{resource: Resource; amount: number}>, condition?: string): string {
  const parts = resources.map(({resource, amount}) => `+${amount} ${RESOURCE_NAMES[resource] ?? resource}`);
  const conditionText = condition === undefined ? '' : ` (${condition})`;
  return parts.join(' ') + conditionText;
}

function pointsText(each?: number, per?: number): string {
  const pointsPer = per ?? 1;
  const pointsEach = each ?? 1;
  return pointsPer > 1 ? `${pointsEach}/${pointsPer} VP per tag` : `${pointsEach} VP per tag`;
}

/*
 * Active card effects per tag or counter: tag-play triggers, discounts, rebates,
 * tag VP, protection, substitutions and sources of extra trade fleets.
 */
export function buildTagBuffs(player: PublicPlayerModel, view: ViewModel): TagBuffMap {
  const map: Record<string, Array<TagBuff>> = {};
  const add = (key: string, buff: TagBuff): void => {
    const list = map[key] ?? (map[key] = []);
    if (!list.some((entry) => entry.kind === buff.kind && entry.source === buff.source && entry.text === buff.text)) {
      list.push(buff);
    }
  };
  const hasTrigger = (key: string, source: string): boolean =>
    (map[key] ?? []).some((entry) => entry.kind === 'trigger' && entry.source === source);
  const addUnlessTrigger = (key: string, buff: TagBuff): void => {
    if (!hasTrigger(key, buff.source)) {
      add(key, buff);
    }
  };

  for (const card of player.tableau) {
    const definition = getCard(card.name);
    for (const effect of tagEffectsOf(card.name)) {
      add(effect.tag, {kind: 'trigger', source: card.name, text: effect.text});
    }

    for (const discount of card.discount ?? []) {
      if (discount.tag !== undefined) {
        addUnlessTrigger(discount.tag, {kind: 'discount', source: card.name, text: `-${discount.amount} M€`});
      }
    }

    const vps = definition?.victoryPoints;
    if (vps !== undefined && typeof vps !== 'number' && vps !== 'special') {
      if (vps.tag !== undefined && vps.nextToThis === undefined) {
        addUnlessTrigger(vps.tag, {kind: 'points', source: card.name, text: pointsText(vps.each, vps.per)});
      }
    }
    if (card.name === CardName.CULTIVATION_OF_VENUS || card.name === CardName.VENERA_BASE) {
      addUnlessTrigger(Tag.VENUS, {kind: 'points', source: card.name, text: '1/2 VP per tag'});
    }
    if (card.name === CardName.PROTECTED_HABITATS) {
      for (const tag of [Tag.PLANT, Tag.MICROBE, Tag.ANIMAL]) {
        addUnlessTrigger(tag, {kind: 'protection', source: card.name, text: 'Protected'});
      }
    }
    if (card.name === CardName.EARTH_EMBASSY) {
      addUnlessTrigger(Tag.EARTH, {kind: 'substitution', source: card.name, text: 'Moon tags count as Earth tags'});
    }
    if (card.name === CardName.HABITAT_MARTE) {
      addUnlessTrigger(Tag.SCIENCE, {kind: 'substitution', source: card.name, text: 'Mars tags count as Science tags'});
    }
    if (definition !== undefined && grantsPermanentTradeFleet(definition)) {
      add(SpecialTags.FLEET_COUNT, {
        kind: 'fleet',
        source: card.name,
        text: cardDescription(definition) || 'Trade Fleet',
      });
    }
  }

  for (const rebate of cardRebates(player, view)) {
    const tags = rebate.tag === undefined ? rebate.conditionTags ?? [] : [rebate.tag];
    for (const tag of tags) {
      addUnlessTrigger(tag, {
        kind: 'rebate',
        source: rebate.source,
        text: rebateText(rebate.resources, rebate.condition),
      });
    }
  }

  return map as TagBuffMap;
}
