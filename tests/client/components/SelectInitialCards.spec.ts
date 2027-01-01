import {mount, VueWrapper} from '@vue/test-utils';
import {globalConfig} from './getLocalVue';
import {expect} from 'chai';
import {CardName} from '@/common/cards/CardName';
import {CardType} from '@/common/cards/CardType';
import {Tag} from '@/common/cards/Tag';
import SelectInitialCards from '@/client/components/SelectInitialCards.vue';
import {SelectInitialCardsResponse, InputResponse} from '@/common/inputs/InputResponse';
import ConfirmDialog from '@/client/components/common/ConfirmDialog.vue';
import {Preferences, PreferencesManager} from '@/client/utils/PreferencesManager';
import * as titles from '@/common/inputs/SelectInitialCards';
import {SelectCardModel} from '@/common/models/PlayerInputModel';
import {CardModel} from '@/common/models/CardModel';
import {PlayerViewModel} from '@/common/models/PlayerModel';
import {asComplete} from './utils/models';
import russianUi from '@/locales/ru/ui.json';

let savedData: InputResponse | undefined;

describe('SelectInitialCards', () => {
  beforeEach(() => {
    savedData = undefined;
  });

  it('saves data without prelude', async () => {
    const component = createComponent([CardName.ECOLINE], [CardName.ANTS]);
    expect(component).not.is.undefined;

    const button = getButton(component);
    expect(button.attributes().disabled).not.to.be.undefined;

    const selectCards = component.findAllComponents({name: 'select-card'});
    expect(selectCards).has.length(2);
    selectCards[0].vm.$emit('cardschanged', [CardName.ECOLINE]);

    await component.vm.$nextTick();
    expect(button.attributes().disabled).is.undefined;

    selectCards[1].vm.$emit('cardschanged', [CardName.ANTS]);
    await component.vm.$nextTick();

    await button.trigger('click');

    expect(savedData).to.deep.eq({type: 'initialCards', responses: [
      {type: 'card', cards: [CardName.ECOLINE]},
      {type: 'card', cards: [CardName.ANTS]},
    ]});
  });

  it('Cannot save with only one prelude', async () => {
    const component = createComponent([CardName.ECOLINE], [CardName.ANTS], [CardName.ALLIED_BANK]);
    expect(component).not.is.undefined;

    const selectCards = component.findAllComponents({name: 'select-card'});
    expect(selectCards).has.length(3);
    selectCards[0].vm.$emit('cardschanged', [CardName.ECOLINE]);
    selectCards[1].vm.$emit('cardschanged', [CardName.ALLIED_BANK]);
    selectCards[2].vm.$emit('cardschanged', [CardName.ANTS]);
    await component.vm.$nextTick();

    const button = getButton(component);
    expect(button.attributes().disabled).not.to.be.undefined;
  });

  it('saves data with one prelude when the option requires one', async () => {
    const component = createComponent(
      [CardName.ECOLINE],
      [CardName.ANTS],
      [CardName.ALLIED_BANK, CardName.SUPPLY_DROP],
      undefined,
      1);
    expect(component).not.is.undefined;

    const selectCards = component.findAllComponents({name: 'select-card'});
    expect(selectCards).has.length(3);
    expect(selectCards[1].find('.wf-component-title').text()).eq('Select 1 Prelude card');
    selectCards[0].vm.$emit('cardschanged', [CardName.ECOLINE]);
    selectCards[1].vm.$emit('cardschanged', [CardName.ALLIED_BANK]);
    selectCards[2].vm.$emit('cardschanged', [CardName.ANTS]);
    await component.vm.$nextTick();

    const button = getButton(component);
    expect(button.attributes().disabled).is.undefined;
    await button.trigger('click');

    expect(savedData).to.deep.eq({type: 'initialCards', responses: [
      {type: 'card', cards: [CardName.ECOLINE]},
      {type: 'card', cards: [CardName.ALLIED_BANK]},
      {type: 'card', cards: [CardName.ANTS]},
    ]});
  });

  it('shows the one-prelude title and warning in Russian', async () => {
    const originalLang = PreferencesManager.INSTANCE.values().lang;
    const translations = (window as any)._translations;
    PreferencesManager.INSTANCE.set('lang', 'ru');
    (window as any)._translations = russianUi;
    try {
      const component = createComponent(
        [CardName.ECOLINE], [CardName.ANTS], [CardName.ALLIED_BANK, CardName.SUPPLY_DROP], undefined, 1);
      const selectCards = component.findAllComponents({name: 'select-card'});
      expect(selectCards[1].find('.wf-component-title').text()).eq('Выберите 1 карту пролога');

      selectCards[0].vm.$emit('cardschanged', [CardName.ECOLINE]);
      await component.vm.$nextTick();
      expect(component.find('.tm-warning').text()).eq('Выберите 1 карту пролога');
    } finally {
      PreferencesManager.INSTANCE.set('lang', originalLang);
      (window as any)._translations = translations;
    }
  });

  it('saves data with prelude', async () => {
    const component = createComponent(
      [CardName.ECOLINE],
      [CardName.ANTS],
      [CardName.ALLIED_BANK, CardName.SUPPLY_DROP]);
    expect(component).not.is.undefined;

    const button = getButton(component);
    expect(button.attributes().disabled).not.to.be.undefined;

    const selectCards = component.findAllComponents({name: 'select-card'});
    expect(selectCards).has.length(3);
    expect(selectCards[1].find('.wf-component-title').text()).eq('Select 2 Prelude cards');

    selectCards[0].vm.$emit('cardschanged', [CardName.ECOLINE]);
    await component.vm.$nextTick();
    expect(button.attributes().disabled).not.to.be.undefined;

    selectCards[1].vm.$emit('cardschanged', [CardName.ALLIED_BANK, CardName.SUPPLY_DROP]);

    await component.vm.$nextTick();
    expect(button.attributes().disabled).is.undefined;

    selectCards[2].vm.$emit('cardschanged', [CardName.ANTS]);
    await component.vm.$nextTick();

    await button.trigger('click');

    expect(savedData).to.deep.eq({type: 'initialCards', responses: [
      {type: 'card', cards: [CardName.ECOLINE]},
      {type: 'card', cards: [CardName.ALLIED_BANK, CardName.SUPPLY_DROP]},
      {type: 'card', cards: [CardName.ANTS]},
    ]});

    await component.vm.$nextTick();
    const confirmationDialog = component.vm.$refs.confirmation as InstanceType<typeof ConfirmDialog>;
    expect(confirmationDialog.$data.shown).is.false;
  });

  it('shows error when no project cards selected', async () => {
    const component = createComponent([CardName.ECOLINE], [CardName.ANTS]);
    const selectCards = component.findAllComponents({name: 'select-card'});
    selectCards[0].vm.$emit('cardschanged', [CardName.ECOLINE]);
    await component.vm.$nextTick();

    const button = getButton(component);
    await button.trigger('click');

    expect(savedData).is.undefined;

    await component.vm.$nextTick();
    const confirmationDialog = getConfirmDialog(component);
    expect(confirmationDialog.$data.shown).is.true;
  });

  it('shows error when prelude cards are selected but not project cards', async () => {
    const component = createComponent(
      [CardName.ECOLINE],
      [CardName.ANTS],
      [CardName.ALLIED_BANK, CardName.SUPPLY_DROP]);

    const selectCards = component.findAllComponents({name: 'select-card'});
    selectCards[0].vm.$emit('cardschanged', [CardName.ECOLINE]);
    selectCards[1].vm.$emit('cardschanged', [CardName.ALLIED_BANK, CardName.SUPPLY_DROP]);
    await component.vm.$nextTick();
    const button = getButton(component);
    await button.trigger('click');
    expect(savedData).is.undefined;

    await component.vm.$nextTick();
    const confirmationDialog = getConfirmDialog(component);
    expect(confirmationDialog.$data.shown).is.true;
  });

  it('Shows the Project 10 refund in both opening summaries and restores normal pricing on a switch', async () => {
    const projects = [CardName.ANTS, CardName.TARDIGRADES, CardName.BIRDS, CardName.ALGAE, CardName.ARCTIC_ALGAE,
      CardName.BIG_ASTEROID, CardName.OPTIMAL_AEROBRAKING, CardName.LAND_CLAIM, CardName.AIR_RAID, CardName.BRIBED_COMMITTEE];
    const component = createComponent([CardName.PROJECT_TEN, CardName.ECOLINE], projects);
    const [corporations, cards] = component.findAllComponents({name: 'select-card'});
    corporations.vm.$emit('cardschanged', [CardName.PROJECT_TEN]);
    cards.vm.$emit('cardschanged', projects);
    await component.vm.$nextTick();

    expect(component.find('.starting-megacredits').text()).eq('45');
    expect(component.vm.presentationBinding).to.include({starting: 45, purchase: 0, cardCost: 0, purchasedCount: 10, remaining: 45});

    corporations.vm.$emit('cardschanged', [CardName.ECOLINE]);
    await component.vm.$nextTick();
    expect(component.find('.starting-megacredits').text()).eq('6');
    expect(component.vm.presentationBinding).to.include({starting: 36, purchase: 30, cardCost: 3, remaining: 6});
  });

  it('Counts Head Start in the M€ after preludes', async () => {
    const component = createComponent(
      [CardName.ECOLINE],
      [CardName.ANTS, CardName.TARDIGRADES, CardName.BIRDS],
      [CardName.HEAD_START, CardName.LOAN]);

    const selectCards = component.findAllComponents({name: 'select-card'});
    selectCards[0].vm.$emit('cardschanged', [CardName.ECOLINE]);
    selectCards[1].vm.$emit('cardschanged', [CardName.HEAD_START, CardName.LOAN]);
    selectCards[2].vm.$emit('cardschanged', [CardName.ANTS, CardName.TARDIGRADES, CardName.BIRDS]);
    await component.vm.$nextTick();

    expect(component.vm.getAfterPreludes()).eq(6 + 30);
  });

  it('Cannot select two ceos', async () => {
    const component = createComponent([CardName.ECOLINE], [CardName.ANTS], undefined, [CardName.FLOYD, CardName.HAL9000, CardName.ENDER]);
    expect(component).not.is.undefined;

    const selectCards = component.findAllComponents({name: 'select-card'});
    expect(selectCards).has.length(3);
    selectCards[0].vm.$emit('cardschanged', [CardName.ECOLINE]);
    selectCards[1].vm.$emit('cardschanged', [CardName.FLOYD, CardName.HAL9000]);
    selectCards[2].vm.$emit('cardschanged', [CardName.ANTS]);
    await component.vm.$nextTick();

    const button = getButton(component);
    expect(button.attributes().disabled).not.to.be.undefined;
  });

  it('recalculates project costs from selected corporation and preludes', async () => {
    const component = createComponent(
      [CardName.TERACTOR],
      [CardName.EARTH_CATAPULT, CardName.RESEARCH_OUTPOST],
      [CardName.VALLEY_TRUST, CardName.ALLIED_BANK],
    );

    const selectCards = component.findAllComponents({name: 'select-card'});
    selectCards[0].vm.$emit('cardschanged', [CardName.TERACTOR]);
    selectCards[1].vm.$emit('cardschanged', [CardName.VALLEY_TRUST, CardName.ALLIED_BANK]);
    await component.vm.$nextTick();

    const projectCards = component.vm.projectCardOption.cards;
    expect(projectCards.find((card: CardModel) => card.name === CardName.EARTH_CATAPULT)?.calculatedCost).eq(20);
    expect(projectCards.find((card: CardModel) => card.name === CardName.RESEARCH_OUTPOST)?.calculatedCost).eq(16);
  });

  it('applies Teractor discounts to an assembled project and the standard project after it', async () => {
    const assembled: CardModel = {
      name: 'Assembled g123456789abc-1' as CardName,
      combinedDisplayName: 'Earth Survey',
      calculatedCost: 7,
      customCard: {
        type: CardType.AUTOMATED, cost: 7, tags: [Tag.EARTH], module: 'assembler', compatibility: [],
        metadata: {cardNumber: 'ASM', description: 'Gain 1 steel.'},
      },
    };
    const component = createComponent([CardName.TERACTOR], [assembled, CardName.EARTH_CATAPULT]);
    const costs = () => component.vm.projectCardOption.cards.map((card: CardModel) => card.calculatedCost);
    expect(costs()).deep.eq([7, 23]);

    component.findComponent({name: 'select-card'}).vm.$emit('cardschanged', [CardName.TERACTOR]);
    await component.vm.$nextTick();
    expect(costs()).deep.eq([4, 20]);
  });

  it('recalculates Mars Direct discounts from currently selected Mars tags', async () => {
    const component = createComponent(
      [CardName.MARS_DIRECT],
      [CardName.DUST_STORM],
      [CardName.DESIGN_COMPANY, CardName.ALLIED_BANK],
    );

    const selectCards = component.findAllComponents({name: 'select-card'});
    selectCards[0].vm.$emit('cardschanged', [CardName.MARS_DIRECT]);
    selectCards[1].vm.$emit('cardschanged', [CardName.DESIGN_COMPANY, CardName.ALLIED_BANK]);
    await component.vm.$nextTick();

    const dustStorm = component.vm.projectCardOption.cards.find((card: CardModel) => card.name === CardName.DUST_STORM);
    expect(dustStorm?.calculatedCost).eq(15);
  });
});

function getButton(component: VueWrapper<InstanceType<typeof SelectInitialCards>>) {
  return component.findAllComponents({name: 'AppButton'})[0];
}

function getConfirmDialog(component: VueWrapper<InstanceType<typeof SelectInitialCards>>): InstanceType<typeof ConfirmDialog> {
  return component.vm.$refs.confirmation as InstanceType<typeof ConfirmDialog>;
}

function createComponent(
  corpCards: Array<CardName>,
  projectCards: Array<CardName | CardModel>,
  preludeCards?: Array<CardName>,
  ceoCards?: Array<CardName>,
  preludeCount = 2) {
  const toObject = (cards: Array<CardName | CardModel>) => cards.map((card) => {
    return typeof card === 'string' ? {name: card} : card;
  });
  const options: Array<SelectCardModel> = [{
    type: 'card',
    title: titles.SELECT_CORPORATION_TITLE,
    buttonLabel: 'x',
    cards: toObject(corpCards),
    max: 1,
    min: 1,
    showOnlyInLearnerMode: false,
    selectBlueCardAction: false,
    showOwner: false,
    showSelectAll: false,
  }, {
    type: 'card',
    title: titles.SELECT_PROJECTS_TITLE,
    buttonLabel: 'x',
    cards: toObject(projectCards),
    max: projectCards.length,
    min: 1,
    showOnlyInLearnerMode: false,
    selectBlueCardAction: false,
    showOwner: false,
    showSelectAll: false,
  }];

  if (preludeCards) {
    options.splice(1, 0, {
      type: 'card',
      title: titles.SELECT_PRELUDE_TITLE,
      buttonLabel: 'x',
      cards: toObject(preludeCards),
      max: preludeCount,
      min: preludeCount,
      showOnlyInLearnerMode: false,
      selectBlueCardAction: false,
      showOwner: false,
      showSelectAll: false,
    });
  }
  if (ceoCards) {
    options.push({
      type: 'card',
      title: titles.SELECT_CEO_TITLE,
      buttonLabel: 'x',
      cards: toObject(ceoCards),
      max: 1,
      min: 1,
      showOnlyInLearnerMode: false,
      selectBlueCardAction: false,
      showOwner: false,
      showSelectAll: false,
    });
  }

  return mount(SelectInitialCards, {
    ...globalConfig,
    props: {
      playerView: asComplete<PlayerViewModel>({
        id: 'p1',
        dealtCorporationCards: [],
        thisPlayer: {actionsThisGeneration: []},
        game: {},
      }),
      playerinput: {
        type: 'initialCards',
        title: 'selectInitialCards',
        buttonLabel: 'save',
        options,
      },
      onsave: function(data: SelectInitialCardsResponse) {
        savedData = data;
      },
      showsave: true,
      preferences: {
        show_alerts: true,
      } as Readonly<Preferences>,
    },
  });
}
