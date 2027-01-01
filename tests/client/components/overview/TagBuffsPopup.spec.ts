import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import {nextTick} from 'vue';
import {vi} from 'vitest';
import {globalConfig} from '../getLocalVue';
import TagBuffs from '@/client/components/overview/TagBuffs.vue';
import {availableActionBuffs, buildTagBuffs} from '@/client/components/overview/tagBuffs';
import {fakePlayerViewModel, fakePublicPlayerModel} from '../testHelpers';
import {Tag} from '@/common/cards/Tag';
import {CardName} from '@/common/cards/CardName';

describe('TagBuffs', () => {
  function forTag(tag: Tag, names: Array<CardName>) {
    const player = fakePublicPlayerModel({tableau: names.map((name) => ({name}))});
    return buildTagBuffs(player, fakePlayerViewModel({players: [player]}))[tag] ?? [];
  }

  const buffs = forTag(Tag.SCIENCE, [CardName.VENUSIAN_ANIMALS]);

  it('keeps the unit payout and the printed action for variable exchanges', async () => {
    const availableBlueCardActions = [CardName.CERES_TECH_MARKET, CardName.PLANT_EATER, CardName.TOSCHE_STATION, CardName.SATURN_SURFING];
    const actions = availableActionBuffs(fakePublicPlayerModel({availableBlueCardActions}));
    expect(actions[0].icons.condition).has.length(1);
    expect(actions[0].icons.condition[0]).deep.include({type: 'cards', amount: 1});
    expect(actions[0].icons.result[0]).deep.include({type: 'megacredits', amount: 2});
    expect(actions[1].icons.result[0]).deep.include({type: 'megacredits', amount: 3});
    expect(actions[2].icons.result[0]).deep.include({type: 'text', text: 'x-1'});
    const wrapper = mount(TagBuffs, {...globalConfig, props: {label: 'Available card actions', buffs: actions}});
    try {
      await wrapper.trigger('focus');
      const rows = document.querySelectorAll('.tag-buffs-row');
      expect(rows[0].querySelector('.tag-action-text')?.textContent).contains('2 M€ for each discarded card');
      expect(rows[2].querySelector('.tag-action-text')?.textContent).contains('max 4');
      expect(rows[3].querySelector('.tag-action-text')?.textContent).contains('Max 5');
    } finally {
      wrapper.unmount();
    }
  });

  it('links Solar Logistics to both tags with one badge and a separate Earth discount', async () => {
    const cards = [CardName.SOLAR_LOGISTICS];
    const wrapper = mount(TagBuffs, {...globalConfig, props: {label: Tag.EVENT, buffs: forTag(Tag.EVENT, cards)}});
    try {
      expect(wrapper.findAll('.space-event-card')).to.have.length(1);
      expect(wrapper.find('.synergy-hint').exists()).is.false;
      await wrapper.trigger('focus');
      const rule = document.querySelector('.space-event-rule');
      expect(rule?.textContent).contains('Any player');
      expect(rule?.textContent).contains('Card owner');
      expect(rule?.querySelector('.space-event-draw')?.textContent).contains('+1');
      const space = forTag(Tag.SPACE, cards);
      expect(space).deep.equal(forTag(Tag.EVENT, cards));
      expect(rule?.querySelector('.space-event-draw img')?.getAttribute('src')).eq('/assets/resources/card.png');
      await wrapper.setProps({label: Tag.SPACE, buffs: space});
      expect(wrapper.find('.space-event-card').exists()).is.false;
      expect(wrapper.find('.synergy-hint').exists()).is.false;
      await wrapper.setProps({label: Tag.EARTH, buffs: forTag(Tag.EARTH, cards)});
      expect(wrapper.find('.space-event').exists()).is.false;
      expect(document.querySelector('.space-event-rule')).to.equal(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps all event sources once and limits the space tag to space events', async () => {
    const cards = [CardName.SOLAR_LOGISTICS, CardName.SPACE_TELESCOPE, CardName.SPACEWAYS,
      CardName.COMMUNICATION_CENTER, CardName.MARTIAN_STOCK_EXCHANGE];
    const wrapper = mount(TagBuffs, {...globalConfig, props: {label: Tag.EVENT, buffs: forTag(Tag.EVENT, cards)}});
    try {
      await wrapper.trigger('focus');
      const sources = () => Array.from(document.querySelectorAll('.tag-buffs-source'), (el) => el.textContent?.trim());
      expect(sources()).deep.eq(cards);
      expect(wrapper.findAll('.space-event-card')).to.have.length(1);
      expect(wrapper.find('.synergy-hint').exists()).is.false;
      expect(document.querySelector('.tag-buffs-list')?.textContent).contains('3 data');
      await wrapper.setProps({label: Tag.SPACE, buffs: forTag(Tag.SPACE, cards)});
      expect(sources()).deep.eq([CardName.SOLAR_LOGISTICS, CardName.SPACE_TELESCOPE, CardName.SPACEWAYS]);
      expect(wrapper.find('.space-event-card').exists()).is.false;
      expect(document.querySelector('.tag-buffs-list')?.textContent).contains('your own space event');
    } finally {
      wrapper.unmount();
    }
  });

  it('distinguishes the Splice owner from the player adding a microbe', async () => {
    const wrapper = mount(TagBuffs, {...globalConfig, props: {label: Tag.MICROBE, buffs: forTag(Tag.MICROBE, [CardName.SPLICE])}});
    try {
      await wrapper.trigger('focus');
      const row = document.querySelector('.tag-buffs-row');
      expect(row?.textContent).contains('Card owner');
      expect(row?.textContent).contains('Player who played the card');
      expect(row?.textContent).contains('if it can hold microbes');
    } finally {
      wrapper.unmount();
    }
  });

  const examples: Array<[CardName, Tag, string]> = [
    [CardName.SATURN_SYSTEMS, Tag.JOVIAN, '+1 M€ production per tag'],
    [CardName.MARTIAN_SAFARI, Tag.ANIMAL, '+1 M€ production per tag'],
    [CardName.RINGCOM, Tag.JOVIAN, '+1 titanium per card'],
    [CardName.URANUS_SEA_CREATURES, Tag.JOVIAN, '+1 animal per tag'],
    [CardName.INTRAGEN_SANCTUARY_HEADQUARTERS, Tag.ANIMAL, '+1 animal per tag'],
    [CardName.NECROTIC_BLOOM, Tag.PLANT, 'Only once, even with both tags'],
    [CardName.NECROTIC_BLOOM, Tag.MICROBE, '+1 microbe per card'],
    [CardName.NEIL, Tag.MOON, '+1 M€ per tag'],
    [CardName.DETECTIVE_TV_SERIES, Tag.CRIME, '+2 M€ per tag'],
    [CardName.PHARMACY_ON_LUNA, Tag.MICROBE, 'spend 2 M€ to draw 1 card'],
    [CardName.PHARMACY_UNION, Tag.MICROBE, 'Lose up to 4 M€'],
    [CardName.SPLICE_REBALANCED, Tag.MICROBE, 'if it can hold microbes'],
    [CardName.COPYLEFT, Tag.SCIENCE, 'First option to buy for 3 M€'],
    [CardName.MARTIAN_STOCK_EXCHANGE, Tag.EVENT, 'may move one active colony track'],
    [CardName.SPACE_TELESCOPE, Tag.EVENT, '2 data = 1 VP'],
  ];
  for (const [name, tag, reward] of examples) {
    it(`shows the public ${tag} effect of ${name} exactly once`, async () => {
      const wrapper = mount(TagBuffs, {...globalConfig, props: {label: tag, buffs: forTag(tag, [name])}});
      try {
        expect(wrapper.findAll('.space-event-card')).to.have.length(1);
        expect(wrapper.find('.synergy-hint').exists()).is.false;
        await wrapper.trigger('focus');
        const rows = document.querySelectorAll('.tag-buffs-row');
        expect(rows).to.have.length(1);
        expect(rows[0].textContent).contains('Any player');
        expect(rows[0].textContent).contains('Card owner');
        expect(rows[0].textContent).contains(reward);
      } finally {
        wrapper.unmount();
      }
    });
  }

  it('uses a single shield for protection and keeps other triggers discoverable', async () => {
    const sources = [CardName.PROTECTED_HABITATS, CardName.MARTIAN_RANGERS];
    const wrapper = mount(TagBuffs, {...globalConfig, props: {label: Tag.ANIMAL, buffs: forTag(Tag.ANIMAL, sources)}});
    try {
      expect(wrapper.findAll('[data-test="protection-animal"]')).to.have.length(1);
      expect(wrapper.find('.synergy-hint').exists()).is.false;
      await wrapper.trigger('click', {pointerType: 'touch'});
      const popup = document.querySelector('.tag-buffs-popup');
      expect(popup?.textContent).contains(CardName.PROTECTED_HABITATS);
      expect(popup?.textContent).contains(CardName.MARTIAN_RANGERS);
      await wrapper.setProps({buffs: forTag(Tag.ANIMAL, [...sources, CardName.VIRAL_ENHANCERS])});
      expect(wrapper.find('.synergy-hint').exists()).is.true;
      expect(popup?.textContent).contains(CardName.VIRAL_ENHANCERS);
      await wrapper.setProps({buffs: []});
      expect(wrapper.find('[data-test="protection-animal"]').exists()).is.false;
    } finally {
      wrapper.unmount();
    }
  });

  it('uses the whole icon as the trigger without an extra count', async () => {
    const wrapper = mount(TagBuffs, {
      ...globalConfig,
      attachTo: document.body,
      slots: {default: '<span>Science</span>'},
      props: {buffs, label: 'Tag effects'},
    });
    try {
      const toggle = wrapper.get('.tag-buffs-toggle');
      expect(toggle.text()).eq('Science');
      expect(toggle.find('.synergy-hint').exists()).eq(true);
      await toggle.trigger('pointerenter', {pointerType: 'mouse'});
      await nextTick();
      const popup = document.querySelector('[data-test="tag-buffs-popup"]');
      expect(popup?.id).eq(toggle.attributes('aria-describedby'));
      expect((popup as HTMLElement).style.left).eq('10px');
      expect(popup?.querySelector('.card-container, .card-description')).eq(null);
      expect(popup?.querySelector('.tag-science')).not.eq(null);
      expect(popup?.querySelector('.card-resource-animal')).not.eq(null);
      expect(popup?.querySelector('.tag-buffs-row .tag-buffs-source')?.textContent).eq('Venusian Animals');
      expect(popup?.textContent).contains('Venusian Animals');
      expect(popup?.textContent).contains('When you play a science tag');
      await toggle.trigger('pointerleave', {pointerType: 'mouse'});
      await nextTick();
      expect(document.querySelector('[data-test="tag-buffs-popup"]')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps just the tapped preview when the cursor returns to another tag', async () => {
    const options = {...globalConfig, attachTo: document.body, props: {buffs, label: 'Science'}};
    const parked = mount(TagBuffs, options);
    const tapped = mount(TagBuffs, options);
    try {
      await parked.trigger('pointerenter', {pointerType: 'mouse'});
      await tapped.trigger('pointerenter', {pointerType: 'touch'});
      expect(tapped.attributes('aria-describedby')).eq(undefined);
      await tapped.trigger('pointerdown', {pointerType: 'touch'});
      await tapped.trigger('pointerleave', {pointerType: 'touch'});
      await tapped.trigger('mouseenter');
      await tapped.trigger('focus');
      await tapped.trigger('click', {pointerType: 'touch'});
      await tapped.trigger('mouseleave', {relatedTarget: parked.element});
      await parked.trigger('mouseenter', {relatedTarget: tapped.element});
      expect(document.querySelectorAll('.tag-buffs-popup')).has.length(1);
      expect(parked.attributes('aria-describedby')).eq(undefined);
      expect(document.querySelector('.tag-buffs-popup')?.id).eq(tapped.attributes('aria-describedby'));

      document.body.dispatchEvent(new Event('pointerdown', {bubbles: true}));
      await nextTick();
      expect(document.querySelector('.tag-buffs-popup')).eq(null);

      await parked.trigger('pointerenter', {pointerType: 'mouse'});
      expect(document.querySelector('.tag-buffs-popup')).not.eq(null);
      await parked.trigger('pointerleave', {pointerType: 'mouse'});
      expect(document.querySelector('.tag-buffs-popup')).eq(null);
    } finally {
      parked.unmount();
      tapped.unmount();
    }
  });

  it('keeps a WebKit tap on the hint from opening the player row', async () => {
    const wrapper = mount(TagBuffs, {
      ...globalConfig,
      props: {buffs: forTag(Tag.SCIENCE, [CardName.VENUSIAN_ANIMALS]), label: Tag.SCIENCE},
    });
    try {
      const parent = document.createElement('div');
      parent.appendChild(wrapper.element);
      let rowClicks = 0;
      parent.addEventListener('click', () => rowClicks++);
      await wrapper.trigger('pointerdown', {pointerType: 'touch'});
      await wrapper.trigger('click', {pointerType: 'mouse'});
      expect(document.querySelector('.tag-buffs-source')?.textContent).eq('Venusian Animals');
      expect(rowClicks).eq(0);
    } finally {
      wrapper.unmount();
    }
  });

  it('dismisses a tapped preview when the mouse moves outside', async () => {
    const wrapper = mount(TagBuffs, {...globalConfig, attachTo: document.body, props: {buffs, label: 'Science'}});
    try {
      await wrapper.trigger('click', {pointerType: 'touch'});
      await wrapper.trigger('pointermove', {pointerType: 'mouse'});
      expect(document.querySelector('.tag-buffs-popup')).not.eq(null);
      document.body.dispatchEvent(new PointerEvent('pointermove', {bubbles: true, pointerType: 'mouse'}));
      await nextTick();
      expect(document.querySelector('.tag-buffs-popup')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('shows only the space synergy of a corporation with a separate action', async () => {
    const wrapper = mount(TagBuffs, {
      ...globalConfig,
      props: {buffs: forTag(Tag.SPACE, [CardName.PALLADIN_SHIPPING, CardName.OPTIMAL_AEROBRAKING]), label: Tag.SPACE},
    });
    try {
      await wrapper.trigger('pointerenter', {pointerType: 'mouse'});
      const list = document.querySelector('.tag-buffs-list');
      expect(list?.querySelectorAll('.tag-buffs-row')).has.length(2);
      expect(list?.querySelectorAll('.tag-space')).has.length(2);
      expect(list?.querySelectorAll('.tag-event')).has.length(2);
      expect(list?.querySelectorAll('.card-resource-titanium')).has.length(1);
      expect(list?.querySelectorAll('.card-resource-heat')).has.length(3);
      expect(list?.querySelector('.card-red-arrow, .card-title, .card-description, .card-container')).eq(null);
      expect(Array.from(list!.querySelectorAll('.tag-buffs-source'), (source) => source.textContent))
        .to.have.members(['Palladin Shipping', 'Optimal Aerobraking']);
    } finally {
      wrapper.unmount();
    }
  });

  it('opens above a low tag even when a short popup would fit over the mobile navigation', async () => {
    const wrapper = mount(TagBuffs, {...globalConfig, props: {buffs, label: 'Science'}});
    try {
      const top = window.innerHeight - 180;
      Object.defineProperty(wrapper.element, 'getBoundingClientRect', {
        value: () => ({top, bottom: top + 40, left: 30, width: 40}),
      });
      await wrapper.trigger('pointerenter', {pointerType: 'mouse'});
      await nextTick();
      const popup = document.querySelector<HTMLElement>('.tag-buffs-popup');
      expect(parseFloat(popup!.style.top)).lessThan(top);
    } finally {
      wrapper.unmount();
    }
  });

  it('fits a tapped tooltip inside the visible part of a zoomed board', async () => {
    const viewport = Object.assign(new EventTarget(), {offsetLeft: 800, offsetTop: 1200, width: 195, height: 422});
    vi.stubGlobal('visualViewport', viewport);
    const wrapper = mount(TagBuffs, {...globalConfig, props: {buffs, label: 'Science'}});
    try {
      Object.defineProperty(wrapper.element, 'getBoundingClientRect', {
        value: () => ({top: 1250, bottom: 1290, left: 960, width: 40}),
      });
      await wrapper.trigger('click', {pointerType: 'touch'});
      await nextTick();
      const popup = document.querySelector<HTMLElement>('.tag-buffs-popup')!;
      expect(popup.style.maxWidth).eq('175px');
      expect(popup.style.top).eq('1290px');
      expect(popup.style.maxHeight).eq('322px');
      viewport.dispatchEvent(new Event('resize'));
      await nextTick();
      expect(document.querySelector('.tag-buffs-popup')).eq(null);
    } finally {
      wrapper.unmount();
      vi.unstubAllGlobals();
    }
  });

  it('shows a repeated effect once and closes on Escape', async () => {
    const wrapper = mount(TagBuffs, {
      ...globalConfig,
      attachTo: document.body,
      props: {buffs: [...buffs, ...buffs], label: 'Science'},
    });
    try {
      await wrapper.trigger('focus');
      expect(document.querySelectorAll('.tag-buffs-popup .tag-buffs-row')).has.length(1);
      await wrapper.trigger('keydown', {key: 'Escape'});
      expect(document.querySelector('.tag-buffs-popup')).eq(null);
    } finally {
      wrapper.unmount();
    }
  });

  it('renders nothing without buffs', () => {
    const wrapper = mount(TagBuffs, {...globalConfig, props: {buffs: [], label: 'Tag effects'}});
    expect(wrapper.find('.tag-buffs-toggle').exists()).eq(false);
    expect(wrapper.find('.synergy-hint').exists()).eq(false);
  });
});
