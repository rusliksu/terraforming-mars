import {expect} from 'chai';
import {CardName} from '@/common/cards/CardName';
import {Tag} from '@/common/cards/Tag';
import {SpecialTags} from '@/client/cards/SpecialTags';
import {PlayerViewModel, PublicPlayerModel} from '@/common/models/PlayerModel';
import {RecursivePartial} from '@/common/utils/utils';
import {buildTagBuffs} from '@/client/components/overview/tagBuffs';
import {asComplete} from '../utils/models';

function model(tableau: PublicPlayerModel['tableau']): {player: PublicPlayerModel; view: PlayerViewModel} {
  const player = asComplete<PublicPlayerModel>({
    color: 'blue',
    tableau,
    tags: {},
    victoryPointsBreakdown: {total: 0},
    underworldData: {tokens: []},
    conglomeratesData: {coordination: 0},
    fleetSize: 2,
  } as RecursivePartial<PublicPlayerModel>);
  const view = asComplete<PlayerViewModel>({
    thisPlayer: player,
    players: [player],
    game: {gameOptions: {expansions: {}}, tags: []},
  } as RecursivePartial<PlayerViewModel>);
  return {player, view};
}

describe('tagBuffs', () => {
  it('removes the Pharmacy Union effect after the corporation is turned face down', () => {
    const active = model([{name: CardName.PHARMACY_UNION}]);
    expect(buildTagBuffs(active.player, active.view)[Tag.SCIENCE]?.map((buff) => buff.source)).deep.eq([CardName.PHARMACY_UNION]);

    const inactive = model([{name: CardName.PHARMACY_UNION, isDisabled: true}, {name: CardName.VENUSIAN_ANIMALS}]);
    expect(buildTagBuffs(inactive.player, inactive.view)[Tag.SCIENCE]?.map((buff) => buff.source)).deep.eq([CardName.VENUSIAN_ANIMALS]);
  });

  it('attaches a tag-play trigger to the tag it reacts to', () => {
    const {player, view} = model([{name: CardName.VENUSIAN_ANIMALS}]);
    const science = buildTagBuffs(player, view)[Tag.SCIENCE] ?? [];
    const buff = science.find((entry) => entry.source === CardName.VENUSIAN_ANIMALS);
    expect(buff?.kind).eq('trigger');
    expect(buff?.text).contains('When you play a science tag');
  });

  for (const name of [CardName.VIRAL_ENHANCERS, CardName.VIRAL_ENHANCERS_REBALANCED]) {
    it(`shows ${name} once on each of its three trigger tags`, () => {
      const {player, view} = model([{name}]);
      const buffs = buildTagBuffs(player, view);
      expect(Object.keys(buffs)).to.have.members([Tag.PLANT, Tag.MICROBE, Tag.ANIMAL]);
      for (const tag of [Tag.PLANT, Tag.MICROBE, Tag.ANIMAL]) {
        const rows = buffs[tag]!;
        expect(rows).to.have.length(1);
        expect(rows[0]).to.include({source: name, kind: 'trigger'});
        expect(rows[0].icons.condition[0]).to.include({tag});
        expect(rows[0].text).to.contain('gain 1 plant');
      }
    });
  }

  it('collects permanent trade fleet sources under the fleet counter', () => {
    const {player, view} = model([{name: CardName.SKY_DOCKS}, {name: CardName.SPACE_PORT}, {name: CardName.SPACE_PIRATES}]);
    const fleet = buildTagBuffs(player, view)[SpecialTags.FLEET_COUNT] ?? [];
    expect(fleet.map((entry) => entry.source)).deep.equal([CardName.SKY_DOCKS, CardName.SPACE_PORT]);
    expect(fleet.every((entry) => entry.kind === 'fleet')).eq(true);
  });

  it('shows protection on the nature tags', () => {
    const {player, view} = model([{name: CardName.PROTECTED_HABITATS}]);
    const buffs = buildTagBuffs(player, view);
    for (const tag of [Tag.PLANT, Tag.MICROBE, Tag.ANIMAL]) {
      const protection = (buffs[tag] ?? []).find((entry) => entry.source === CardName.PROTECTED_HABITATS);
      expect(protection?.kind).eq('protection');
    }
  });
});
