import {mount} from '@vue/test-utils';
import {expect} from 'chai';
import PlayersTable from '@/client/wrybit/visuals/overview/PlayersTable.vue';
import PlayerIdentity from '@/client/wrybit/visuals/overview/PlayerIdentity.vue';
import EscapeVelocityClock from '@/client/wrybit/visuals/overview/EscapeVelocityClock.vue';
import PlayersTableGoods from '@/client/wrybit/visuals/overview/PlayersTableGoods.vue';
import {fakePublicPlayerModel, fakeViewModel} from '@tests/client/components/testHelpers';
import {globalConfig} from '@tests/client/components/getLocalVue';
import {Tag} from '@/common/cards/Tag';
import {CardName} from '@/common/cards/CardName';

describe('Wrybit player table with our public data', () => {
  it('keeps one shield per protected tag when columns collapse into the tag strip', async () => {
    const player = fakePublicPlayerModel({tableau: [
      {name: CardName.PROTECTED_HABITATS},
      {name: CardName.GMO_CONTRACT},
      {name: CardName.MICROBIOTIC_OCEANIC_FAUNA, discount: [{tag: Tag.MICROBE, amount: 3}]},
    ]});
    const playerView = fakeViewModel({players: [player]});
    const row = {player, playerIndex: 0, actionLabel: 'active' as const, firstForGen: true};
    const wrapper = mount(PlayersTable, {...globalConfig, props: {playerView, rows: [row], readOnly: true}});
    try {
      expect(wrapper.findAll('.players-table-cell--tag .shield-icon')).to.have.length(3);
      expect(wrapper.get('[data-test="tag-microbe"]').classes()).contains('players-table-cell--tag-empty');
      await wrapper.setData({availableWidth: 480});
      const strip = wrapper.get('[data-test="tags-strip"]');
      expect(strip.findAll('.shield-icon')).to.have.length(3);
      expect(strip.get('[data-test="discount-microbe"]').text()).eq('-3');
      expect(strip.get('[data-test="rebate-microbe"]').text()).eq('+2');
      const microbe = strip.get('.players-table-tag-strip-item:has(.tag-microbe)');
      expect(microbe.classes()).contains('players-table-cell--tag-empty');
      expect(microbe.get('.players-table-tag-strip-count').text()).eq('·');
      expect(strip.find('.synergy-hint').exists()).is.false;
      for (const tag of [Tag.PLANT, Tag.MICROBE, Tag.ANIMAL]) {
        expect(strip.find(`[data-test="protection-${tag}"]`).exists()).is.true;
      }
    } finally {
      wrapper.unmount();
    }
  });

  it('renders seven Conglomerates goods, Galactic, server discounts and hidden VP, then updates rows', async () => {
    const player = fakePublicPlayerModel({name: 'Synthetic public player', color: 'turquoise', isBotControlled: true,
      conglomeratesData: {coordination: 5}, tags: {[Tag.GALACTIC]: 2}, victoryPointsBreakdown: {total: 42},
      protectedResources: {steel: 'half'}, steel: 12, steelProduction: 4,
      conditionalDiscounts: [{source: CardName.CUTTING_EDGE_TECHNOLOGY_REBALANCED, amount: 2, condition: 'requirements'}],
      tableau: [{name: CardName.MEDIA_GROUP}, {name: CardName.HELION, discount: [{tag: Tag.POWER, amount: 3}]}]});
    const playerView = fakeViewModel({thisPlayer: undefined, players: [player], game: {tags: [Tag.GALACTIC],
      gameOptions: {showOtherPlayersVP: false, expansions: {conglomerates: true}}}});
    const row = {player, playerIndex: 0, actionLabel: 'active' as const, firstForGen: true};
    const wrapper = mount(PlayersTable, {...globalConfig, props: {playerView, rows: [row], readOnly: true},
      global: {...globalConfig.global, mocks: {getVisibilityState: () => false, setVisibilityState: () => {}}}});
    try {
      expect(wrapper.findAll('.players-table-goods')).has.length(7);
      expect(wrapper.get('.players-table-goods--coordination [data-test="stock"]').text()).eq('5');
      expect(wrapper.get('.players-table-goods--steel [data-test="protection"]').classes()).contains('shield-icon-half');
      expect(wrapper.get('[data-test="tag-galactic"]').text()).contains('2');
      // An unplayed tag stays visible with an empty counter, matching the classic player bar.
      expect(wrapper.get('[data-test="tag-animal"]').text()).contains('·');
      // The row carries the tag icon itself; an unplayed tag keeps it in place, dimmed
      expect(wrapper.get('[data-test="tag-galactic"] .tag-count').classes()).contains('tag-galactic');
      expect(wrapper.get('[data-test="tag-animal"]').classes()).contains('players-table-cell--tag-empty');
      expect(wrapper.get('[data-test="tag-galactic"]').classes()).not.contains('players-table-cell--tag-empty');
      // Main tags and the event group are separated by a divider
      expect(wrapper.findAll('.players-table-row--player .players-table-tag-separator')).has.length(1);
      // No header row and no section toggles: the table shows everything, the menu stays above it
      expect(wrapper.find('.players-table-head').exists()).is.false;
      expect(wrapper.find('[data-test="toggle-tags"]').exists()).is.false;
      expect(wrapper.find('[data-test="game-menu-button"]').exists()).eq(true);
      expect(wrapper.find('.players-table-cell--score .tag-vp').exists()).eq(true);
      expect(wrapper.find('.players-table-cell--score .tag-tr').exists()).eq(true);
      expect(wrapper.find('.players-table-cell--score .tag-cards').exists()).eq(true);
      expect(wrapper.find('.players-table-cell--score .tag-action-card').exists()).eq(true);
      // Classic order: cards in hand, actions, VP, TR, played cards, then the tags
      const cells = wrapper.findAll('.players-table-row--player .players-table-cell');
      const cellIndex = (selector: string) => cells.findIndex((cell) => cell.find(selector).exists());
      expect(cellIndex('[data-test="hand"]')).greaterThan(-1);
      expect(cellIndex('[data-test="hand"]')).lessThan(cellIndex('[data-test="actions"]'));
      expect(cellIndex('[data-test="actions"]')).lessThan(cellIndex('[data-test="vp"]'));
      expect(cellIndex('[data-test="vp"]')).lessThan(cellIndex('[data-test="tr"]'));
      expect(cellIndex('[data-test="tr"]')).lessThan(cellIndex('[data-test="played-cards"]'));
      expect(cellIndex('[data-test="played-cards"]')).lessThan(cells.findIndex((cell) => cell.classes().includes('players-table-cell--tag')));
      expect(wrapper.findAll('.played-card-tile').map((tile) => tile.text())).deep.eq(['1', '0', '0']);
      expect(wrapper.get('[data-test="played-cards"]').text()).eq('2');
      expect(wrapper.find('.played-cards-count').exists()).is.false;
      expect(wrapper.get('[data-test="tag-power"] .players-table-discount').text()).eq('-3');
      expect(wrapper.get('[data-test="tag-power"]').classes()).contains('players-table-cell--tag-empty');
      expect(wrapper.get('[data-test="discount-all"]').text()).eq('*');
      expect(wrapper.find('.hand-discount .synergy-hint').exists()).is.false;
      expect(wrapper.find('[data-test="tag-power"] .synergy-hint').exists()).is.false;
      expect(wrapper.get('[data-test="rebate-event"]').text()).eq('+3');
      const eventTag = wrapper.get('[data-test="tag-event"]');
      expect(eventTag.find('.synergy-hint').exists()).is.false;
      await eventTag.trigger('pointerenter', {pointerType: 'mouse'});
      expect(document.querySelector('.tag-buffs-popup .card-resource-money')?.textContent).eq('3');
      expect(document.querySelector('.tag-buffs-popup .card-container')).eq(null);
      await eventTag.trigger('pointerleave', {pointerType: 'mouse'});
      await wrapper.get('.hand-discount').trigger('pointerenter', {pointerType: 'mouse'});
      expect(document.querySelector('.hand-discount-tooltip')?.textContent).contains('Media Group');
      await wrapper.get('.hand-discount').trigger('pointerleave', {pointerType: 'mouse'});
      expect(wrapper.get('[data-test="vp"]').text()).eq('?');
      expect(wrapper.get('.players-table-name-marker').text()).eq('BOT');
      // The classic translucent class supplies the persona surface and the matching text tone for
      // reserved identities; the table switches only the text colour for the light personas.
      const rowClasses = wrapper.get('.players-table-row--player').classes();
      expect(rowClasses).contains('players-table-row--turquoise');
      expect(rowClasses).contains('player-translucent-bg-color-turquoise');
      const refreshed = {...player, conglomeratesData: {...player.conglomeratesData, coordination: 8},
        conditionalDiscounts: [], tags: {...player.tags, [Tag.GALACTIC]: 3}};
      await wrapper.setProps({rows: [{...row, player: refreshed}], playerView: {...playerView, players: [refreshed]}});
      expect(wrapper.get('.players-table-goods--coordination [data-test="stock"]').text()).eq('8');
      expect(wrapper.get('[data-test="tag-galactic"]').text()).contains('3');
      expect(wrapper.find('[data-test="discount-all"]').exists()).is.false;
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps a recorded Escape Velocity clock still and renders only the supplied public penalty', () => {
    const player = fakePublicPlayerModel({timer: {sumElapsed: 10000, running: true, startedAt: 1}, victoryPointsBreakdown: {escapeVelocity: 0}});
    const playerView = fakeViewModel({thisPlayer: undefined, players: [player], game: {gameOptions: {escapeVelocity: {
      thresholdMinutes: 1, bonusSectionsPerAction: 0, penaltyPeriodMinutes: 1, penaltyVPPerPeriod: 7}}}});
    const wrapper = mount(PlayerIdentity, {...globalConfig, props: {player, playerView, actionLabel: 'active', readOnly: true}});
    try {
      const clock = wrapper.getComponent(EscapeVelocityClock);
      expect(clock.props('live')).is.false;
      expect(clock.props('penalty')).eq(0);
      expect(wrapper.get('.escape-velocity-clock__text').text()).eq('00:10 / 01:00');
      expect(wrapper.find('.escape-velocity-clock__penalty').exists()).is.false;
    } finally {
      wrapper.unmount();
    }
  });

  it('keeps partial stock protection distinct from production protection', async () => {
    const good = {type: 'steel' as const, count: 12, production: 4, value: 2, resourceProtection: 'half' as const, productionProtection: 'on' as const};
    const wrapper = mount(PlayersTableGoods, {...globalConfig, props: {good, color: 'red'}});
    try {
      expect(wrapper.get('[data-test="protection"]').classes()).contains('shield-icon-half');
      expect(wrapper.find('[data-test="production-protection"]').exists()).is.true;
      await wrapper.setProps({good: {...good, resourceProtection: 'off'}});
      expect(wrapper.find('[data-test="protection"]').exists()).is.false;
      expect(wrapper.find('[data-test="production-protection"]').exists()).is.true;
    } finally {
      wrapper.unmount();
    }
  });
});
