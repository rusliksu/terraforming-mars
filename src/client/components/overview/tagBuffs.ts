import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {ICardRenderItem, isICardRenderItem, isICardRenderEffect, isICardRenderRoot, isICardRenderSymbol,
  isICardRenderCorpBoxAction, isICardRenderCorpBoxEffect, isICardRenderCorpBoxEffectAction,
  isICardRenderProductionBox, isICardRenderTile, ItemType} from '@/common/cards/render/Types';
import {RebateResource, rebateRules} from '@/common/cards/CardRebates';
import {Tag} from '@/common/cards/Tag';
import {Resource} from '@/common/Resource';
import {PublicPlayerModel, ViewModel} from '@/common/models/PlayerModel';
import {getCard} from '@/client/cards/ClientCardManifest';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {cardDiscounts, cardRebates, hasActiveEffects} from '@/client/components/overview/discounts';
import {InterfaceTagsType} from '@/client/components/overview/playerTagDetails';
import {sharedTagEffects, SharedTagEffect} from './sharedTagEffects';

export type TagBuffKind = 'trigger' | 'discount' | 'rebate' | 'protection' | 'substitution';

type IconRow = {condition: Array<ItemType>; result: Array<ItemType>};

export type Synergy = {
  source: string;
  text?: string;
  duration?: string;
  kind?: TagBuffKind | 'action';
  shared?: SharedTagEffect;
  hasAmountBadge?: boolean;
  icons: IconRow;
  minimum?: boolean;
  explainAction?: boolean;
};

export type TagBuff = Synergy & {
  kind: TagBuffKind;
  text: string;
};

export type TagBuffMap = Partial<Record<InterfaceTagsType, ReadonlyArray<TagBuff>>>;

export function needsTagHint(buff: Synergy): boolean {
  return !buff.shared && buff.kind !== 'protection' && buff.kind !== 'discount' && !buff.hasAmountBadge;
}

type PrintedRule = IconRow & {action: boolean; text: string; hasFormula?: boolean};
const printedRules = new Map<CardName, Array<PrintedRule>>();

const RESOURCE_NAMES: Record<Resource, string> = {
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

function collectEffectContent(value: unknown, texts: Array<string>): void {
  if (typeof value === 'string') {
    texts.push(value);
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      collectEffectContent(item, texts);
    }
    return;
  }
  if (value === null || typeof value !== 'object') {
    return;
  }
  const record = value as Record<string, unknown>;
  if (typeof record.text === 'string') {
    texts.push(record.text);
  }
  for (const child of Object.values(record)) {
    if (Array.isArray(child) || (child !== null && typeof child === 'object')) {
      collectEffectContent(child, texts);
    }
  }
}

/** Reads the action printed on a played card, including plain-text action rows. */
export function actionText(name: CardName): string {
  const texts: Array<string> = [];
  collectEffectContent(getCard(name)?.metadata.renderData, texts);
  return texts.find((text) => text.startsWith('Action:')) ?? '';
}

// Some actions print a variable exchange rate as separate text items, e.g. "-X cards → 2x 1 M€".
// Show the price of one item and keep the full action to explain how many can be spent.
function actionIcons(rule: PrintedRule | undefined): Pick<Synergy, 'icons' | 'explainAction'> {
  if (!rule) {
    return {icons: {condition: [], result: []}, explainAction: true};
  }
  const {condition, result} = rule;
  const [quantity, unit] = condition;
  const [multiple, reward] = result;
  if (condition.length === 2 && result.length === 2 &&
      isICardRenderItem(quantity) && /^-?x$/i.test(quantity.text ?? '') &&
      isICardRenderItem(unit) && unit.amount === 1 &&
      isICardRenderItem(multiple) && isICardRenderItem(reward) && reward.type === 'megacredits' && reward.amount === 1) {
    const rate = /^(\d+)x$/i.exec(multiple.text ?? '');
    if (rate) {
      const payout: ICardRenderItem = {...reward, amount: Number(rate[1])};
      return {icons: {condition: [unit], result: [payout]}, explainAction: true};
    }
  }
  return {icons: rule, explainAction: rule.hasFormula};
}

export function availableActionBuffs(player: PublicPlayerModel) {
  const names = player.availableBlueCardActions ?? player.tableau
    .filter((card) => !card.isDisabled)
    .map((card) => card.name)
    .filter((name) => {
      const card = getCard(name);
      return card?.hasAction && card.type !== CardType.CEO && !player.actionsThisGeneration?.includes(name);
    });
  return names.map((source): Synergy => ({
    source, kind: 'action', text: actionText(source),
    ...actionIcons(rulesOf(source).find((rule) => rule.action)),
  }));
}

// Keep the pictograms on each side of the separator, without captions or the rest of the card.
function pictograms(items: Array<ItemType>, action = false) {
  return items.filter((item) => {
    if (isICardRenderSymbol(item)) {
      return item.type !== ' ' && item.type !== 'vspace' && item.type !== 'nbsp';
    }
    if (isICardRenderItem(item) && item.type === 'text') {
      return action && /^[+±\-−×x\d][+±\-−–×x\d]*$/i.test(item.text?.trim() ?? '');
    }
    return (isICardRenderItem(item) && item.type !== 'nbsp') ||
      isICardRenderProductionBox(item) || isICardRenderTile(item);
  });
}

function hasFormula(row: Array<ItemType>): boolean {
  return row.some((item) => isICardRenderItem(item) && item.type === 'text' && /\d|\bx\b/i.test(item.text ?? ''));
}

function collectRules(node: ItemType, rules: Array<PrintedRule>, previousRow: Array<ItemType> = []) {
  if (isICardRenderEffect(node)) {
    const [condition, separator, result] = node.rows;
    const texts: Array<string> = [];
    collectEffectContent(result, texts);
    const action = isICardRenderSymbol(separator[0]) && separator[0].type === '->';
    const rule = {condition: pictograms(condition, action), result: pictograms(result, action),
      action, hasFormula: action && (hasFormula(condition) || hasFormula(result)), text: texts.join(' ').trim()};
    // Viral Enhancers prints the alternative tags on a separate line above an empty condition.
    if (!rule.action && !rule.condition.length && isTagPlayEffect(rule.text) && previousRow.length > 0 &&
      previousRow.every((item) => (isICardRenderItem(item) && item.tag) || (isICardRenderSymbol(item) && item.type === '/'))) {
      for (const item of previousRow) {
        if (isICardRenderItem(item) && item.tag) {
          rules.push({...rule, condition: [item]});
        }
      }
    } else {
      rules.push(rule);
    }
  } else if (isICardRenderRoot(node) || isICardRenderCorpBoxAction(node) || isICardRenderCorpBoxEffect(node) || isICardRenderCorpBoxEffectAction(node)) {
    for (const [index, row] of node.rows.entries()) {
      // Some older cards print their action inline instead of using an effect box.
      const arrow = row.findIndex((item) => isICardRenderSymbol(item) && item.type === '->');
      if (arrow >= 0) {
        rules.push({condition: pictograms(row.slice(0, arrow), true), result: pictograms(row.slice(arrow + 1), true),
          action: true, hasFormula: hasFormula(row), text: ''});
      }
      for (const item of row) {
        collectRules(item, rules, node.rows[index - 1]);
      }
    }
  }
}

function rulesOf(name: CardName): Array<PrintedRule> {
  const cached = printedRules.get(name);
  if (cached) {
    return cached;
  }
  const rules: Array<PrintedRule> = [];
  collectRules(getCard(name)?.metadata.renderData, rules);
  printedRules.set(name, rules);
  return rules;
}

function tagIcon(tag: Tag | typeof SpecialTags.NONE): ICardRenderItem {
  return tag === SpecialTags.NONE ? {is: 'item', type: 'no_tags'} : {is: 'item', type: 'tag', tag};
}

function stockIcon({resource, amount}: RebateResource): ICardRenderItem {
  const icon: ICardRenderItem = {is: 'item', type: resource, amount};
  if (resource === Resource.MEGACREDITS) {
    icon.amountInside = true;
  } else if (amount > 3) {
    icon.showDigit = true;
  }
  return icon;
}

/** Shows the actual amount for the hovered resource, even when the printed payout varies. */
export function paymentSynergy(source: string, amount: number, resource: Resource = Resource.MEGACREDITS): Synergy {
  const matches = rulesOf(source as CardName).filter((rule) => !rule.action && rule.result.some((item) =>
    isICardRenderItem(item) && item.type === resource && Math.sign(item.amount ?? 1) === Math.sign(amount)));
  const rule = matches.find((entry) => entry.result.some((item) =>
    isICardRenderItem(item) && item.type === resource && item.amount === amount)) ?? matches[0];
  // The printed minus beside 20 M€ is the minimum base price, not another discount.
  const minimum = rebateRules(source as CardName).some((entry) => entry.trigger === 'base20');
  const condition = minimum ? [stockIcon({resource: Resource.MEGACREDITS, amount: 20})] : rule?.condition ?? [];
  return {source, minimum, text: `${amount} ${RESOURCE_NAMES[resource]}`, icons: {condition, result: [stockIcon({resource, amount})]}};
}

function rebateText(resources: ReadonlyArray<{resource: Resource; amount: number}>, condition?: string): string {
  const parts = resources.map(({resource, amount}) => `+${amount} ${RESOURCE_NAMES[resource] ?? resource}`);
  const conditionText = condition === undefined ? '' : ` (${condition})`;
  return parts.join(' ') + conditionText;
}

/*
 * Active card effects per tag or counter: tag-play triggers, discounts, rebates,
 * protection, substitutions and sources of extra trade fleets.
 */
export function buildTagBuffs(player: PublicPlayerModel, view: ViewModel): TagBuffMap {
  const map: Record<string, Array<TagBuff>> = {};
  const add = (key: string, buff: TagBuff): void => {
    const list = map[key] ?? (map[key] = []);
    if (!list.some((entry) => entry.kind === buff.kind && entry.source === buff.source && entry.text === buff.text)) {
      list.push(buff);
    }
  };
  const addUnlessTrigger = (key: string, buff: TagBuff): void => {
    const printed = map[key]?.find((entry) => entry.kind === 'trigger' && entry.source === buff.source);
    if (!printed) {
      add(key, buff);
    } else if (buff.kind === 'discount' || buff.hasAmountBadge) {
      // Keep the printed icons when the same payment is already shown on the tag.
      printed.hasAmountBadge = true;
    }
  };
  const protect = (source: string, ...tags: Array<Tag>) => {
    const duration = source === CardName.ANTI_FRAUD_INVESTIGATION ? 'Until the end of this generation' : undefined;
    for (const tag of tags) {
      add(tag, {kind: 'protection', source, text: 'protected', duration, icons: {condition: [tagIcon(tag)], result: []}});
    }
  };

  for (const card of player.tableau) {
    if (!hasActiveEffects(card)) {
      continue;
    }
    const shared = sharedTagEffects[card.name];
    if (shared) {
      const condition = shared.tags.map((tag) => ({...tagIcon(tag), anyPlayer: true}));
      for (const tag of shared.tags) {
        add(tag, {kind: 'trigger', source: card.name, text: shared.reward, shared, icons: {condition, result: []}});
      }
    }
    for (const rule of rulesOf(card.name)) {
      if (!rule.action && isTagPlayEffect(rule.text)) {
        for (const item of rule.condition) {
          if (isICardRenderItem(item) && item.tag && !shared?.tags.includes(item.tag)) {
            add(item.tag, {kind: 'trigger', source: card.name, text: rule.text, icons: rule});
          }
        }
      }
    }

    if (card.name === CardName.PROTECTED_HABITATS || card.name === CardName.PROTECTED_HABITATS_BETTER_MARS) {
      protect(card.name, Tag.PLANT, Tag.MICROBE, Tag.ANIMAL);
    } else if (card.name === CardName.ASTEROID_DEFLECTION_SYSTEM) {
      protect(card.name, Tag.PLANT);
    } else if (card.name === CardName.MARTIAN_RANGERS) {
      protect(card.name, Tag.ANIMAL);
    }
    if (card.name === CardName.EARTH_EMBASSY) {
      for (const tag of [Tag.MOON, Tag.EARTH]) {
        addUnlessTrigger(tag, {kind: 'substitution', source: card.name, text: 'Moon tags count as Earth tags',
          icons: {condition: [tagIcon(Tag.MOON)], result: [tagIcon(Tag.EARTH)]}});
      }
    }
    if (card.name === CardName.HABITAT_MARTE) {
      addUnlessTrigger(Tag.SCIENCE, {kind: 'substitution', source: card.name, text: 'Mars tags count as Science tags',
        icons: {condition: [tagIcon(Tag.MARS)], result: [tagIcon(Tag.SCIENCE)]}});
    }
  }

  // Hollandia can protect a player's plants without a protection card.
  if (player.protectedResources?.plants === 'on' && !map[Tag.PLANT]?.some((buff) => buff.kind === 'protection')) {
    protect('Deflection zone', Tag.PLANT);
  }
  if (view.game.resourceRemovalBlockedThisGeneration) {
    protect(CardName.ANTI_FRAUD_INVESTIGATION, Tag.MICROBE, Tag.ANIMAL);
  }

  for (const {tag, source, amount} of cardDiscounts(player, view)) {
    if (tag !== undefined) {
      addUnlessTrigger(tag, {
        kind: 'discount', source, text: `-${amount} M€`,
        icons: {condition: [tagIcon(tag)], result: [stockIcon({resource: Resource.MEGACREDITS, amount: -amount})]},
      });
    }
  }
  for (const rebate of cardRebates(player, view)) {
    const tags = rebate.tag === undefined ? rebate.conditionTags ?? [] : [rebate.tag];
    for (const tag of tags) {
      addUnlessTrigger(tag, {
        kind: 'rebate',
        hasAmountBadge: rebate.tag !== undefined && rebate.resources.every((entry) => entry.resource === Resource.MEGACREDITS),
        icons: {condition: tags.map(tagIcon), result: rebate.resources.map(stockIcon)},
        source: rebate.source,
        text: rebateText(rebate.resources, rebate.condition),
      });
    }
  }

  return map as TagBuffMap;
}
