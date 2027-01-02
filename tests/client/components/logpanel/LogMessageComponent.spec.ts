import {mount, shallowMount} from '@vue/test-utils';
import {expect} from 'chai';
import {globalConfig} from '../getLocalVue';
import LogMessageComponent from '@/client/components/logpanel/LogMessageComponent.vue';
import {fakeViewModel} from '../testHelpers';
import {LogMessage} from '@/common/logs/LogMessage';
import {LogMessageType} from '@/common/logs/LogMessageType';
import {LogMessageDataType} from '@/common/logs/LogMessageDataType';
import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {PreferencesManager} from '@/client/utils/PreferencesManager';
import {Resource} from '@/common/Resource';
import {CardResource} from '@/common/CardResource';
import {PartyName} from '@/common/turmoil/PartyName';

/** The HTML of a log card: its type color, its name, and its tags. */
function cardHtml(className: string, name: string, tags: ReadonlyArray<string>): string {
  return `<span class="log-card ${className}">${name}&nbsp;` +
    tags.map((tag) => `<div class="log-tag tag-${tag}"></div>`).join(' ') +
    '</span>';
}

describe('LogMessageComponent', () => {
  it('mounts without errors', () => {
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message: new LogMessage(LogMessageType.DEFAULT, 'Test message', []),
        viewModel: fakeViewModel(),
      },
    });
    expect(wrapper.exists()).to.be.true;
  });

  it('does not put a clock in front of a public line', () => {
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message: new LogMessage(LogMessageType.DEFAULT, 'Test message', []),
        viewModel: fakeViewModel(),
      },
    });

    expect(wrapper.find('li > span[title]').exists()).is.false;
  });

  it('keeps the marker on a private line', () => {
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message: new LogMessage(LogMessageType.DEFAULT, 'Test message', [], 'player-id'),
        viewModel: fakeViewModel(),
      },
    });

    expect(wrapper.find('li > span[title]').text()).is.eq('💬');
  });

  it('calls the parent click listener once per click', async () => {
    let clicks = 0;
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message: new LogMessage(LogMessageType.DEFAULT, 'Test message', []),
        viewModel: fakeViewModel(),
      },
      attrs: {onClick: () => clicks++},
    });

    await wrapper.find('li').trigger('click');

    expect(clicks).to.eq(1);
  });

  it('renders CARD type as a single card span with its tags', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0}', [
      {type: LogMessageDataType.CARD, value: CardName.ANTS},
    ]);
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message,
        viewModel: fakeViewModel(),
      },
    });

    const cardContainer = wrapper.find('.log-card').element.parentElement!;
    expect(cardContainer.innerHTML).to.equal(
      '<span class="log-card background-color-active">Ants&nbsp;<div class="log-tag tag-microbe"></div></span>',
    );
  });

  it('renders the event tag after printed tags and respects hidden tags in saved logs', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} ${1} ${2}', [
      {type: LogMessageDataType.CARD, value: CardName.MARTIAN_SURVEY},
      {type: LogMessageDataType.CARDS, value: [CardName.FLOODING, CardName.ANTS]},
      {type: LogMessageDataType.CARD, value: CardName.MARTIAN_SURVEY, attrs: {tags: false}},
    ]);
    const wrapper = shallowMount(LogMessageComponent, {...globalConfig, props: {message, viewModel: fakeViewModel()}});
    const [survey, flooding, ants, hidden] = wrapper.findAll('.log-card');
    expect(survey.find('.tag-science + .tag-event').exists()).is.true;
    expect(flooding.findAll('.tag-event')).has.length(1);
    expect(ants.find('.tag-event').exists()).is.false;
    expect(hidden.find('.log-tag').exists()).is.false;
  });

  it('marks canceled log messages', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, 'Test message', []);
    message.canceled = true;
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message,
        viewModel: fakeViewModel(),
      },
    });

    expect(wrapper.find('li').classes()).contains('log-message--canceled');
  });

  it('shows paid resources inside the played card message', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} played ${1} [ ${2} ]', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
      {type: LogMessageDataType.CARD, value: CardName.ANTS},
      {type: LogMessageDataType.STRING, value: '-2:r:steel: -14:r:mc:'},
    ]);
    const wrapper = mount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message,
        viewModel: fakeViewModel(),
      },
    });

    expect(wrapper.find('.markdown-resource.resource-icon--steel').exists()).is.true;
    expect(wrapper.find('.markdown-resource.resource-icon--megacredits').exists()).is.true;
    expect(wrapper.text()).contains('[ -2 -14 ]');
  });
  it('renders negative plant loss as -2 with a plant resource icon', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} lost ${1}${2}', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
      {type: LogMessageDataType.RAW_STRING, value: '-2'},
      {type: LogMessageDataType.RESOURCE, value: Resource.PLANTS},
    ]);
    const wrapper = mount(LogMessageComponent, {
      ...globalConfig,
      props: {message, viewModel: fakeViewModel()},
    });

    const icon = wrapper.find('.markdown-resource.resource-icon--plants');
    expect(icon.exists()).is.true;
    expect(wrapper.text()).contains('-2');
    expect(wrapper.find('li').html()).to.match(/-2[\s\S]*resource-icon--plants/);
  });

  it('shows both Electro Catapult exchanges with icons while preserving the original log', () => {
    for (const [spent, icon] of [['plant', 'plants'], ['steel', 'steel']]) {
      const message = new LogMessage(LogMessageType.DEFAULT, '${0} spent 1 ${1} to gain 7 M€', [
        {type: LogMessageDataType.PLAYER, value: 'blue'},
        {type: LogMessageDataType.STRING, value: spent},
      ]);
      const wrapper = mount(LogMessageComponent, {...globalConfig, props: {message, viewModel: fakeViewModel()}});
      expect(wrapper.text()).contains('−1 → +7');
      expect(wrapper.find('.resource-icon--' + icon).exists()).is.true;
      expect(wrapper.find('.resource-icon--megacredits').exists()).is.true;
      expect(message.message).eq('${0} spent 1 ${1} to gain 7 M€');
      expect(message.data[1]).deep.eq({type: LogMessageDataType.STRING, value: spent});
    }
  });

  it('shows the megacredits icon for a saved Suitable Infrastructure reward', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} gained ${1} ${2} from ${3}', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
      {type: LogMessageDataType.RAW_STRING, value: '2'},
      {type: LogMessageDataType.STRING, value: 'M€'},
      {type: LogMessageDataType.CARD, value: CardName.SUITABLE_INFRASTRUCTURE},
    ]);
    const wrapper = mount(LogMessageComponent, {...globalConfig, props: {message, viewModel: fakeViewModel()}});

    expect(wrapper.find('.markdown-resource.resource-icon--megacredits').exists()).is.true;
    expect(wrapper.text()).contains('gained 2');
    expect(wrapper.text()).contains('Suitable Infrastructure');
    expect(wrapper.text()).not.to.contain('M€');
    expect(message.message).eq('${0} gained ${1} ${2} from ${3}');
    expect(message.data[2]).deep.eq({type: LogMessageDataType.STRING, value: 'M€'});
  });

  it('names a tile icon for assistive technology', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} placed a :i:greenery: at ${1}', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
      {type: LogMessageDataType.SPACE, value: '03'},
    ]);
    const wrapper = mount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message,
        viewModel: fakeViewModel(),
      },
    });

    const icon = wrapper.find('.markdown-icon.markdown-icon-greenery');
    expect(icon.exists()).is.true;
    expect(icon.attributes('role')).is.eq('img');
    expect(icon.attributes('aria-label')).is.eq('greenery');
  });

  it('shows the victory point badge for a Titania reward without changing the saved log', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} gained ${1} VP', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
      {type: LogMessageDataType.RAW_STRING, value: '2'},
    ]);
    const wrapper = mount(LogMessageComponent, {...globalConfig, props: {message, viewModel: fakeViewModel()}});

    expect(wrapper.get('.markdown-icon-vp').attributes('aria-label')).eq('victory point');
    expect(wrapper.text()).contains('gained 2');
    expect(wrapper.text()).not.to.contain('VP');
    expect(message.message).eq('${0} gained ${1} VP');
  });

  for (const [card, tag] of [
    [CardName.ARIDOR, Tag.ANIMAL],
    [CardName.ARIDOR_REBALANCED, Tag.SCIENCE],
  ] as const) {
    it(`shows the ${tag} icon for ${card} without rewriting the saved log`, () => {
      const message = new LogMessage(LogMessageType.DEFAULT, '${0} gained 1:p:mc: from ${1} for the ${2} tag', [
        {type: LogMessageDataType.PLAYER, value: 'blue'},
        {type: LogMessageDataType.CARD, value: card},
        {type: LogMessageDataType.STRING, value: tag},
      ]);
      const wrapper = mount(LogMessageComponent, {...globalConfig, props: {message, viewModel: fakeViewModel()}});

      const icon = wrapper.get(`.markdown-tag.tag-${tag}`);
      expect(icon.attributes('role')).eq('img');
      expect(icon.attributes('aria-label')).eq(tag);
      expect(icon.attributes('title')).eq(tag);
      expect(wrapper.text()).not.to.contain(`the ${tag} tag`);
      expect(wrapper.find('.markdown-production .resource-icon--megacredits').exists()).is.true;
      expect(message.message).eq('${0} gained 1:p:mc: from ${1} for the ${2} tag');
      expect(message.data[2]).deep.eq({type: LogMessageDataType.STRING, value: tag});
    });
  }

  it('keeps an unknown Aridor tag readable', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} gained 1:p:mc: from ${1} for the ${2} tag', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
      {type: LogMessageDataType.CARD, value: CardName.ARIDOR},
      {type: LogMessageDataType.STRING, value: 'unknown'},
    ]);
    const wrapper = mount(LogMessageComponent, {...globalConfig, props: {message, viewModel: fakeViewModel()}});
    expect(wrapper.text()).contains('for the unknown tag');
  });

  it('renders global-parameter icons in a message', () => {
    const message = new LogMessage(
      LogMessageType.DEFAULT,
      '${0} raised the :i:temperature:, the :i:oxygen: level, an :i:ocean:, and the :i:venus: scale',
      [{type: LogMessageDataType.PLAYER, value: 'blue'}],
    );
    const wrapper = mount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message,
        viewModel: fakeViewModel(),
      },
    });

    expect(wrapper.find('.markdown-icon.markdown-icon-temperature').exists()).is.true;
    expect(wrapper.find('.markdown-icon.markdown-icon-oxygen').exists()).is.true;
    expect(wrapper.find('.markdown-icon.markdown-icon-ocean').exists()).is.true;
    expect(wrapper.find('.markdown-icon.markdown-icon-venus').exists()).is.true;
  });

  it('marks irreversible undo messages', () => {
    const message = new LogMessage(LogMessageType.IRREVERSIBLE_UNDO, 'Test message', []);
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message,
        viewModel: fakeViewModel(),
      },
    });

    expect(wrapper.find('li').classes()).contains('log-message--irreversible-undo');
  });

  it('marks bot takeover log messages', () => {
    const message = new LogMessage(LogMessageType.BOT_TAKEOVER, 'A player left the game; a bot is now playing', []);
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {message, viewModel: fakeViewModel()},
    });

    expect(wrapper.find('li').classes()).contains('log-message--bot-takeover');
  });

  it('renders CARDS type as multiple card spans with locale-correct separator in English', () => {
    const message = new LogMessage(
      LogMessageType.DEFAULT,
      '${0}',
      [{type: LogMessageDataType.CARDS, value: [CardName.ALGAE, CardName.BIRDS, CardName.CELESTIC]}]);

    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {message, viewModel: fakeViewModel()},
    });

    const cardsContainer = wrapper.find('.log-card').element.parentElement!;
    expect(cardsContainer.innerHTML).to.equal(
      cardHtml('background-color-automated', 'Algae', ['plant']) +
      ', ' +
      cardHtml('background-color-active', 'Birds', ['animal']) +
      ', and ' +
      cardHtml('background-color-corporation', 'Celestic', ['venus']),
    );
  });

  it('renders CARDS type as multiple card spans', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0}', [
      {type: LogMessageDataType.CARDS, value: [CardName.ANTS, CardName.ECOLINE, CardName.BIRDS]},
    ]);
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {
        message,
        viewModel: fakeViewModel(),
      },
    });

    const cardsContainer = wrapper.find('.log-card').element.parentElement!;
    expect(cardsContainer.innerHTML).to.equal(
      cardHtml('background-color-active', 'Ants', ['microbe']) +
      ', ' +
      cardHtml('background-color-corporation', 'Ecoline', ['plant']) +
      ', and ' +
      cardHtml('background-color-active', 'Birds', ['animal']),
    );
  });

  it('renders CARDS with locale-correct separator for French (fr)', () => {
    PreferencesManager.INSTANCE.set('lang', 'fr');
    try {
      const message = new LogMessage(
        LogMessageType.DEFAULT,
        '${0}',
        [{type: LogMessageDataType.CARDS, value: [CardName.ALGAE, CardName.BIRDS, CardName.CELESTIC]}]);
      const wrapper = shallowMount(LogMessageComponent, {
        ...globalConfig,
        props: {message, viewModel: fakeViewModel()},
      });
      // French conjunction list format: "A, B et C" (no Oxford comma)
      const cardsContainer = wrapper.find('.log-card').element.parentElement!;
      expect(cardsContainer.innerHTML).to.equal(
        cardHtml('background-color-automated', 'Algae', ['plant']) +
        ', ' +
        cardHtml('background-color-active', 'Birds', ['animal']) +
        ' et ' +
        cardHtml('background-color-corporation', 'Celestic', ['venus']),
      );
    } finally {
      PreferencesManager.resetForTest();
    }
  });

  it('renders CARDS with locale-correct separator for Japanese (jp)', () => {
    PreferencesManager.INSTANCE.set('lang', 'jp');
    try {
      const message = new LogMessage(
        LogMessageType.DEFAULT,
        '${0}',
        [{type: LogMessageDataType.CARDS, value: [CardName.ALGAE, CardName.BIRDS, CardName.CELESTIC]}]);
      const wrapper = shallowMount(LogMessageComponent, {
        ...globalConfig,
        props: {message, viewModel: fakeViewModel()},
      });
      // Japanese conjunction list format: "A、B、C" (Japanese comma separator)
      const cardsContainer = wrapper.find('.log-card').element.parentElement!;
      expect(cardsContainer.innerHTML).to.equal(
        cardHtml('background-color-automated', 'Algae', ['plant']) +
        '、' +
        cardHtml('background-color-active', 'Birds', ['animal']) +
        '、' +
        cardHtml('background-color-corporation', 'Celestic', ['venus']),
      );
    } finally {
      PreferencesManager.resetForTest();
    }
  });

  it('shows card counts and the Asteroid Rights reward as named icons in saved logs', async () => {
    const player = {type: LogMessageDataType.STRING, value: 'Player'} as const;
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} ${1} ${2} card(s)', [
      player, {type: LogMessageDataType.STRING, value: 'drew'}, {type: LogMessageDataType.RAW_STRING, value: '2'},
    ]);
    const wrapper = shallowMount(LogMessageComponent, {...globalConfig, props: {message, viewModel: fakeViewModel()}});
    expect(wrapper.text()).eq('Player drew 2');
    expect(wrapper.get('.markdown-icon-card').attributes('aria-label')).eq('card');
    await wrapper.setProps({message: new LogMessage(LogMessageType.DEFAULT, '${0} removed ${1}${2} from ${3} to ${4}', [
      player, {type: LogMessageDataType.RAW_STRING, value: '1'}, {type: LogMessageDataType.CARD_RESOURCE, value: CardResource.ASTEROID},
      {type: LogMessageDataType.CARD, value: CardName.ASTEROID_RIGHTS}, {type: LogMessageDataType.STRING, value: 'gain 2 titanium'},
    ])});
    expect(wrapper.text()).contains('to gain 2');
    expect(wrapper.get('.resource-icon--titanium').attributes('aria-label')).eq('titanium');
    const original = wrapper.props('message');
    expect(original.data[4].value).eq('gain 2 titanium');
    await wrapper.setProps({message: new LogMessage(LogMessageType.DEFAULT, original.message, [
      ...original.data.slice(0, 4), {type: LogMessageDataType.STRING, value: 'gain 3 titanium'},
    ])});
    expect(wrapper.text()).contains('to gain 3');
    expect(wrapper.find('.resource-icon--titanium').exists()).is.true;
  });

  it('renders icons in plain text and STRING data', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, 'spent :r:energy: for ${0}', [
      {type: LogMessageDataType.STRING, value: ':p:mc:'},
    ]);
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {message, viewModel: fakeViewModel()},
    });

    const html = wrapper.html();
    expect(html).includes('<span class="markdown-resource resource-icon--energy"></span>');
    expect(html).includes(
      '<span class="markdown-production"><span class="markdown-resource resource-icon--megacredits"></span></span>');
  });

  it('renders RESOURCE, PRODUCTION, and CARD_RESOURCE data as icons', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} ${1} ${2}', [
      {type: LogMessageDataType.RESOURCE, value: Resource.STEEL},
      {type: LogMessageDataType.PRODUCTION, value: Resource.HEAT},
      {type: LogMessageDataType.CARD_RESOURCE, value: CardResource.SYNDICATE_FLEET},
    ]);
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {message, viewModel: fakeViewModel()},
    });

    const html = wrapper.html();
    expect(html).includes('<span class="markdown-resource resource-icon--steel"></span>');
    expect(html).includes(
      '<span class="markdown-production"><span class="markdown-resource resource-icon--heat"></span></span>');
    expect(html).includes('<span class="markdown-resource card-resource-syndicate-fleet"></span>');
  });

  it('keeps the purchase price and its icon together after the private card list', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '${0} bought ${1} for ${2}', [
      {type: LogMessageDataType.PLAYER, value: 'blue'},
      {type: LogMessageDataType.CARDS, value: [CardName.ANTS, CardName.BIRDS]},
      {type: LogMessageDataType.MARKDOWN, value: '4:r:mc:'},
    ], 'p-blue-id');
    const wrapper = mount(LogMessageComponent, {...globalConfig, props: {message, viewModel: fakeViewModel()}});

    expect(wrapper.findAll('.log-card')).has.length(2);
    expect(wrapper.get('.nowrap').text()).eq('4');
    expect(wrapper.find('.nowrap > .resource-icon--megacredits').exists()).is.true;
  });

  it('renders MARKDOWN data as icons only', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, '[ ${0} ]', [
      {type: LogMessageDataType.MARKDOWN, value: '-3:r:mc: *x*'},
    ]);
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {message, viewModel: fakeViewModel()},
    });

    const html = wrapper.html();
    expect(html).includes('-3<span class="markdown-resource resource-icon--megacredits"></span> *x*');
  });

  it('renders PARTY data with the party emblem and identity color', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, 'Turmoil ${0} policy', [
      {type: LogMessageDataType.PARTY, value: PartyName.REDS},
    ]);
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {message, viewModel: fakeViewModel()},
    });

    expect(wrapper.find('.log-party').exists()).is.true;
    expect(wrapper.find('.log-party-logo--reds').exists()).is.true;
    expect(wrapper.find('.log-party-name--reds').exists()).is.true;
    expect(wrapper.text()).contains('Reds');
  });

  it('uses a hyphen for the party logo class and an underscore for its palette class', () => {
    const message = new LogMessage(LogMessageType.DEFAULT, 'Turmoil ${0} policy', [
      {type: LogMessageDataType.PARTY, value: PartyName.MARS},
    ]);
    const wrapper = shallowMount(LogMessageComponent, {
      ...globalConfig,
      props: {message, viewModel: fakeViewModel()},
    });

    expect(wrapper.find('.log-party-logo--mars-first').exists()).is.true;
    expect(wrapper.find('.log-party-name--mars_first').exists()).is.true;
  });
});
