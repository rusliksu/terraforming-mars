import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {getCardOrThrow, getCards} from '@/client/cards/ClientCardManifest';
import {fanCardCaptions} from '@/client/cards/FanCardCaptions';
import {compactFanCard} from '@/client/cards/FanCardText';
import Card from '@/client/components/card/Card.vue';
import {SearchIndex} from '@/client/components/cardlist/SearchIndex';
import {setTranslationsForTest} from '@/client/directives/i18n';
import {PreferencesManager} from '@/client/utils/PreferencesManager';
import WrybitCard from '@/client/wrybit/visuals/card/Card.vue';
import {CardMetadata} from '@/common/cards/CardMetadata';
import {CardName} from '@/common/cards/CardName';
import {GameModule} from '@/common/cards/GameModule';
import {
  isICardRenderCorpBoxAction, isICardRenderCorpBoxEffect, isICardRenderCorpBoxEffectAction,
  isICardRenderEffect, isICardRenderItem, isICardRenderRoot, ItemType,
} from '@/common/cards/render/Types';
import captionsRu from '@/locales/ru/fan_card_captions.json';
import solaris from '@/locales/ru/solaris_cards.json';
import ides from '@/locales/ru/ides_of_mars_cards.json';
import help from '@/locales/ru/help.json';
import ui from '@/locales/ru/ui.json';
import labels from '@/locales/ru/UI_cards.json';
import {useFakeLocalStorage} from '../FakeLocalStorage';
import {globalConfig} from '../getLocalVue';

// Only inspect printed text. The popup must not satisfy the card face assertions.
function printedText(metadata: CardMetadata): string {
  const {description, renderData} = metadata;
  const text = [typeof description === 'string' ? description : description?.text];
  function collect(item: ItemType) {
    if (typeof item === 'string') {
      text.push(item);
    } else if (isICardRenderItem(item)) {
      text.push(item.text);
    } else if (isICardRenderRoot(item) || isICardRenderEffect(item) || isICardRenderCorpBoxAction(item) ||
      isICardRenderCorpBoxEffect(item) || isICardRenderCorpBoxEffectAction(item)) {
      item.rows.forEach((row) => row.forEach(collect));
    }
  }
  if (renderData) {
    collect(renderData);
  }
  return text.filter(Boolean).join(' ');
}

describe('Fan card captions', () => {
  useFakeLocalStorage();

  beforeEach(() => {
    PreferencesManager.resetForTest();
  });

  afterEach(() => {
    setTranslationsForTest(undefined);
    PreferencesManager.resetForTest();
  });

  for (const component of [Card, WrybitCard]) {
    it(`stacks the Flying Garden energy loss above the plant gain in ${component.name}`, () => {
      const wrapper = mount(component, {...globalConfig, props: {card: {name: CardName.FLYING_GARDEN}}});
      const rows = wrapper.findAll('.card-production-box-row');
      expect(rows).to.have.lengthOf(2);
      expect(rows[0].find('.card-minus').exists()).is.true;
      expect(rows[0].find('.card-resource-energy').exists()).is.true;
      expect(rows[1].find('.card-plus').exists()).is.true;
      expect(rows[1].find('.card-resource-plant').exists()).is.true;
      expect(wrapper.find('.city-tile.card-tile--touches-next').exists()).is.true;
      expect(wrapper.find('.greenery-tile').exists()).is.true;
      wrapper.unmount();
    });

    it(`shows both fighter outcomes and opens the complete Russian rules in ${component.name}`, async () => {
      PreferencesManager.INSTANCE.set('lang', 'ru');
      setTranslationsForTest({...solaris, ...ides, ...help, ...ui, ...labels, ...captionsRu});
      const wrapper = mount(component, {...globalConfig, attachTo: document.body, props: {card: {name: CardName.ACE_VETERAN_SQUAD}}});
      try {
        const rows = wrapper.findAll('.card-effect-box-row');
        expect(rows).to.have.lengthOf(2);
        expect(rows[0].find('.card-red-arrow').exists()).is.true;
        expect(rows[0].find('.tag-space').exists()).is.false;
        expect(rows[0].find('.card-res-amount').exists()).is.false;
        expect(rows[0].find('.card-resource-fighter').exists()).is.true;
        const alternative = rows[1];
        expect(alternative.get('.card-or').text()).eq('ИЛИ');
        const arrow = alternative.get('.card-red-arrow');
        const condition = alternative.get('.tag-space');
        expect(arrow.element.compareDocumentPosition(condition.element) & Node.DOCUMENT_POSITION_FOLLOWING).to.be.ok;
        expect(alternative.findAll('.card-res-amount').map((item) => item.text())).deep.eq(['5', '2']);
        expect(alternative.find('.card-colon').exists()).is.true;
        expect(alternative.find('.card-resource-fighter').exists()).is.true;
        const face = wrapper.get('.card-content');
        const explanation = face.get('.card-description');
        expect(explanation.text()).contains('Действие: добавьте сюда 1 истребитель, а при 5+ метках космоса — 2.');
        expect(face.findAll('.card-description')).to.have.lengthOf(1);
        expect(rows[1].element.compareDocumentPosition(explanation.element) & Node.DOCUMENT_POSITION_FOLLOWING).to.be.ok;
        expect(face.find('.card-production-box .card-resource-titanium').exists()).is.true;
        expect(face.text()).contains('При розыгрыше +1 к производству титана. 1 ПО за каждые 2 истребителя на карте.');
        expect(document.querySelector('.card-help-text')).eq(null);
        expect(wrapper.get('.card-points').text()).eq('1/2');
        expect(wrapper.find('.card-points .card-resource-fighter').exists()).is.true;
        const button = wrapper.get('button.card-rules-button');
        expect(button.attributes('aria-label')).contains('Эскадрилья опытных асов');
        let selected = false;
        wrapper.element.addEventListener('click', () => {
          selected = true;
        });
        await button.trigger('click');
        expect(selected).is.false;
        const text = document.querySelector('.card-help-text')?.textContent;
        expect(text).contains('5 меток космоса');
        expect(text).contains('Повысьте производство титана на 1.');
        expect(text).contains('1 ПО за каждые 2 истребителя');
        await wrapper.vm.$nextTick();
        expect(document.activeElement).eq(document.querySelector('[role="dialog"] h2'));
        window.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
        await wrapper.vm.$nextTick();
        expect(document.querySelector('.card-help-text')).eq(null);
        expect(document.activeElement).eq(button.element);
      } finally {
        wrapper.unmount();
      }
    });
  }

  it('retains the original action and scoring text in catalog search', () => {
    const card = getCardOrThrow(CardName.ACE_VETERAN_SQUAD);
    const original = JSON.stringify(card.metadata);
    compactFanCard(card);
    expect(JSON.stringify(card.metadata)).eq(original);
    const index = SearchIndex.create();
    expect(index.matches('5 or more Space tags', 'card', card.name)).is.true;
    expect(index.matches('Increase your titanium production', 'card', card.name)).is.true;
    expect(index.matches('1 VP for every 2 fighters', 'card', card.name)).is.true;
  });

  it('leaves official cards, promos, Extras, Pathfinders and replacement editions intact', () => {
    const excluded: ReadonlyArray<GameModule> = [
      'base', 'corpera', 'prelude', 'prelude2', 'venus', 'colonies', 'turmoil', 'promo', 'extras', 'pathfinders', 'betterMars', 'rebalanced',
    ];
    const changed = getCards((card) => excluded.includes(card.module) && compactFanCard(card) !== undefined);
    expect(changed.map((card) => card.name)).deep.eq([]);
    const ace = getCardOrThrow(CardName.ACE_VETERAN_SQUAD);
    expect(compactFanCard({...ace, module: 'pathfinders'})).is.undefined;
  });

  it('keeps short, self-contained rules in their native format', () => {
    const card = getCardOrThrow(CardName.RESEARCH_GRANT);
    expect(compactFanCard(card)).is.undefined;
    expect(printedText(card.metadata)).contains('Gain 8 M€.');
  });

  it('uses the original card text outside the caption locales', () => {
    PreferencesManager.INSTANCE.set('lang', 'untranslated');
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: CardName.ACE_VETERAN_SQUAD}}});
    expect(wrapper.get('.card-content').text()).contains('If you have 5 or more Space tags');
    expect(wrapper.find('button.card-rules-button').exists()).is.false;
    wrapper.unmount();
  });

  it('keeps the explanations, scoring text and badge on every compact card', () => {
    for (const [module, captions] of Object.entries(fanCardCaptions)) {
      for (const name of Object.keys(captions) as Array<CardName>) {
        const card = getCardOrThrow(name);
        expect(card.module, name).eq(module);
        const face = compactFanCard(card);
        if (!face) {
          throw new Error(`Missing compact face for ${name}`);
        }
        expect(face.helpText?.trim(), name).to.be.a('string').and.not.empty;
        expect(face.victoryPoints, name).deep.eq(card.metadata.victoryPoints);
        const original = printedText(card.metadata);
        const printed = printedText(face);
        expect(printed, name).to.match(/[a-z]{2,}.*[a-z]{2,}/i);
        for (const kind of [/\bAction:/i, /\bEffect:/i, /\bVPs?\b/i]) {
          if (kind.test(original)) {
            expect(printed, name).to.match(kind);
          }
        }
      }
    }
  });

  it('distinguishes cards in hand from cards drawn and keeps the action limit in help', () => {
    const card = getCardOrThrow(CardName.BUDGET_MANAGEMENT);
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: card.name}}});
    expect(wrapper.get('.card-content').text()).contains('Cards in Hand');
    const rows = wrapper.findAll('.card-effect-box-row');
    expect(rows.map((row) => row.get('.card-text-size--M').text())).deep.eq(['1–3', '0']);
    expect(rows.map((row) => row.get('.card-res-amount').text())).deep.eq(['1', '2']);
    expect(wrapper.get('.card-content').text()).contains('With 1–3 cards in hand');
    expect(wrapper.get('.card-content').text()).contains('1 VP per 2 budget resources here.');
    const helpText = compactFanCard(card)?.helpText;
    expect(helpText).contains('more than 3 cards in hand');
    expect(helpText).contains('1 VP for every 2 Budget resources');
    wrapper.unmount();
  });

  it('uses the same threshold for both Development Manager effects', () => {
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: CardName.DEVELOPMENT_MANAGER}}});
    const rows = wrapper.findAll('.card-effect-box-row');
    expect(rows).to.have.length(1);
    expect(rows[0].get('.card-text-size--M').text()).eq('2+');
    expect(wrapper.get('.card-content').text()).contains('raise one production by 2+ steps');
    expect(wrapper.get('.card-content').text()).contains('advance 2+ steps');
    const rules = compactFanCard(getCardOrThrow(CardName.DEVELOPMENT_MANAGER))?.helpText;
    expect(rules).contains('increase one type of production by at least two steps');
    expect(rules).contains('advance at least two steps on the Delta Project track');
    wrapper.unmount();
  });

  it('prints timing, hand size and data scoring next to the badge', () => {
    const card = getCardOrThrow(CardName.RESEARCH_DEVELOPMENT_HUB);
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: card.name}}});
    const body = wrapper.get('.card-content').text();
    expect(body).contains('end of production');
    expect(body).contains('per opponent with at least 7 cards in hand');
    expect(body).contains('1 VP per 3 data on this card.');
    expect(wrapper.get('.card-points').text()).eq('1/3');
    expect(compactFanCard(card)?.helpText).contains('1 VP for every 3 data resources on this card.');
    wrapper.unmount();
  });

  it('distinguishes resources on a hosted card from a card draw', () => {
    const card = getCardOrThrow(CardName.ORGANIC_WASTE_RECYCLING);
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: card.name}}});
    const body = wrapper.get('.card-content');
    expect(body.findAll('.card-resource-cube')).to.have.lengthOf(2);
    expect(body.find('.tag-microbe').exists()).is.true;
    expect(body.find('.tag-plant').exists()).is.true;
    expect(body.text()).contains('as if from hand');
    const rules = compactFanCard(card)?.helpText;
    expect(rules).contains('equal to the number of cities you own');
    expect(rules).contains('COST REDUCED BY THE NUMBER OF RESOURCES ON IT');
    expect(rules).contains('1 VP per 2 Microbe tags you have.');
    wrapper.unmount();
  });

  it('shows a city next to greenery without increasing oxygen', () => {
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: CardName.GREENERY_EMBELLISHMENT}}});
    const body = wrapper.get('.card-content');
    expect(body.find('.card-item-container--touches-next .city-tile').exists()).is.true;
    expect(body.find('.greenery-tile').exists()).is.true;
    expect(body.find('.greenery-tile-oxygen').exists()).is.false;
    wrapper.unmount();
  });

  it('shows both the score ratio and the tile it counts', () => {
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: CardName.TEMPLE_OF_GAIA_AT_ELYSIUM}}});
    expect(wrapper.get('.card-points').text()).eq('1/3');
    expect(wrapper.find('.card-points .greenery-tile').exists()).is.true;
    expect(wrapper.get('.card-content').text()).contains('1 VP per 3 greeneries you own.');
    wrapper.unmount();
  });

  it('keeps multiple effects, special cases and solo restrictions in the rules', () => {
    const rules = (name: CardName) => compactFanCard(getCardOrThrow(name))?.helpText;
    expect(rules(CardName.ARCHITECTURAL_CONTRACTS)).contains('Cards with a city tag');
    expect(rules(CardName.ARCHITECTURAL_CONTRACTS)).contains('City standard project');
    expect(rules(CardName.CORPORATE_THEFT)).contains('DOES NOT WORK IN SOLO GAMES');
    expect(rules(CardName.COMPANY_NATIONALIZATION)).contains('discard your corporation card');
    expect(rules(CardName.TRADE_AGREEMENTS)?.match(/Action:/g)).to.have.lengthOf(1);
  });

  it('links the loot to the borrowed action and prints the scoring penalty on Patent Theft', () => {
    const card = getCardOrThrow(CardName.PATENT_THEFT);
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: card.name}}});
    const text = wrapper.get('.card-content').text();
    expect(text).contains('Use an action on an opponent’s active card and add 1 loot here.');
    expect(text).contains('−1 VP per 2 loot here.');
    expect(text).not.contains('Adds a Loot resource to this card.');
    expect(compactFanCard(card)?.helpText).contains('Adds a Loot resource to this card.');
    wrapper.unmount();
  });

  it('distinguishes the steel for new neighbors from the points for adjacent roads', () => {
    const card = getCardOrThrow(CardName.LUNA_TRAIN_STATION);
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: card.name}}});
    const text = wrapper.get('.card-content').text();
    expect(text).contains('Anyone placing a tile next to it gains 1 steel.');
    expect(text).contains('2 VP per adjacent road.');
    expect(wrapper.findAll('.card-tile .board-space-bonus--steel')).to.have.lengthOf(1);
    expect(compactFanCard(card)?.helpText).contains('Anyone placing a tile next to the station gains 1 steel.');
    wrapper.unmount();
  });

  it('keeps exceptions to normal placement and scoring on the face', () => {
    const trees = mount(Card, {...globalConfig, props: {card: {name: CardName.SYNTHETIC_GARGANTUA_TREES}}});
    expect(trees.get('.card-content').text()).contains('raise oxygen 1 step.');
    const hub = mount(Card, {...globalConfig, props: {card: {name: CardName.LUNA_MINING_HUB}}});
    expect(hub.get('.card-content').text()).contains('2 VP per adjacent mine.');
    expect(hub.findAll('.card-tile .board-space-bonus--steel')).to.have.lengthOf(1);
    expect(hub.find('.card-requirements').exists()).is.true;
    expect(hub.get('.card-content').text()).not.contains('Requires a mining rate');
    expect(compactFanCard(getCardOrThrow(CardName.LUNA_MINING_HUB))?.helpText).contains('Requires a mining rate');
    trees.unmount();
    hub.unmount();
  });
});
