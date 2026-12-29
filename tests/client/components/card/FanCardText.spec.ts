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
import {CardName} from '@/common/cards/CardName';
import {GameModule} from '@/common/cards/GameModule';
import solaris from '@/locales/ru/solaris_cards.json';
import ides from '@/locales/ru/ides_of_mars_cards.json';
import help from '@/locales/ru/help.json';
import ui from '@/locales/ru/ui.json';
import {useFakeLocalStorage} from '../FakeLocalStorage';
import {globalConfig} from '../getLocalVue';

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
    it(`shows both fighter thresholds and opens the complete Russian rules in ${component.name}`, async () => {
      PreferencesManager.INSTANCE.set('lang', 'ru');
      setTranslationsForTest({...solaris, ...ides, ...help, ...ui});
      const wrapper = mount(component, {...globalConfig, attachTo: document.body, props: {card: {name: CardName.ACE_VETERAN_SQUAD}}});
      try {
        const rows = wrapper.findAll('.card-effect-box-row');
        expect(rows.map((row) => row.get('.card-text-size--M').text())).deep.eq(['0–4', '5+']);
        expect(rows.map((row) => row.get('.card-res-amount').text())).deep.eq(['1', '2']);
        for (const row of rows) {
          expect(row.find('.tag-space').exists()).is.true;
          expect(row.find('.card-resource-fighter').exists()).is.true;
        }
        expect(wrapper.find('.card-description').exists()).is.false;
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
        expect(text).contains('1 ПО за каждых 2 истребителей');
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

  it('keeps the scoring badge and readable rules for every compact card', () => {
    for (const [module, captions] of Object.entries(fanCardCaptions)) {
      for (const name of Object.keys(captions) as Array<CardName>) {
        const card = getCardOrThrow(name);
        expect(card.module, name).eq(module);
        const face = compactFanCard(card);
        expect(face?.helpText?.trim(), name).to.be.a('string').and.not.empty;
        expect(face?.victoryPoints, name).deep.eq(card.metadata.victoryPoints);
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
    const helpText = compactFanCard(card)?.helpText;
    expect(helpText).contains('more than 3 cards in hand');
    expect(helpText).contains('1 VP for every 2 Budget resources');
    wrapper.unmount();
  });

  it('uses the same threshold for both Development Manager effects', () => {
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: CardName.DEVELOPMENT_MANAGER}}});
    const rows = wrapper.findAll('.card-effect-box-row');
    expect(rows.map((row) => row.get('.card-text-size--M').text())).deep.eq(['2+', '2+']);
    const rules = compactFanCard(getCardOrThrow(CardName.DEVELOPMENT_MANAGER))?.helpText;
    expect(rules).contains('increase a production 2 or more steps');
    expect(rules).contains('advance 2 or more steps on the Delta Project track');
    wrapper.unmount();
  });

  it('keeps timing and hand size on the face while showing data scoring only once', () => {
    const card = getCardOrThrow(CardName.RESEARCH_DEVELOPMENT_HUB);
    const wrapper = mount(Card, {...globalConfig, props: {card: {name: card.name}}});
    const body = wrapper.get('.card-content').text();
    expect(body).contains('end of production');
    expect(body).contains('per opponent with 7+ cards in hand');
    expect(body).not.contains('1 VP for every 3');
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
    expect(wrapper.get('.card-content').text()).contains('Count your own greeneries.');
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

  it('keeps exceptions to normal placement and scoring on the face', () => {
    const trees = mount(Card, {...globalConfig, props: {card: {name: CardName.SYNTHETIC_GARGANTUA_TREES}}});
    expect(trees.get('.card-content').text()).contains('Do not raise oxygen.');
    const hub = mount(Card, {...globalConfig, props: {card: {name: CardName.LUNA_MINING_HUB}}});
    expect(hub.get('.card-content').text()).contains('ADJACENT TO THIS TILE');
    trees.unmount();
    hub.unmount();
  });
});
