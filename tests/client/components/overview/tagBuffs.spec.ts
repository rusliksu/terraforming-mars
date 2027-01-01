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

    expect(buildTagBuffs(active.player, active.view)[Tag.MICROBE]?.map((buff) => buff.source)).deep.eq([CardName.PHARMACY_UNION]);
    const inactive = model([{name: CardName.PHARMACY_UNION, isDisabled: true}, {name: CardName.VENUSIAN_ANIMALS}]);
    expect(buildTagBuffs(inactive.player, inactive.view)[Tag.MICROBE]).is.undefined;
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

  it('leaves permanent and temporary fleet grants out of trade effects', () => {
    const {player, view} = model([{name: CardName.SKY_DOCKS}, {name: CardName.SPACE_PORT}, {name: CardName.SPACE_PIRATES}]);
    expect(buildTagBuffs(player, view)[SpecialTags.FLEET_COUNT]).eq(undefined);
  });

  function shields(player: PublicPlayerModel, view: PlayerViewModel) {
    return Object.entries(buildTagBuffs(player, view))
      .filter(([, buffs]) => buffs.some((buff) => buff.kind === 'protection'))
      .map(([tag]) => tag);
  }

  for (const [name, tags] of [
    [CardName.PROTECTED_HABITATS, [Tag.PLANT, Tag.MICROBE, Tag.ANIMAL]],
    [CardName.PROTECTED_HABITATS_BETTER_MARS, [Tag.PLANT, Tag.MICROBE, Tag.ANIMAL]],
    [CardName.ASTEROID_DEFLECTION_SYSTEM, [Tag.PLANT]],
    [CardName.MARTIAN_RANGERS, [Tag.ANIMAL]],
  ] as const) {
    it(`marks only the resources protected by ${name}`, () => {
      const {player, view} = model([{name}]);
      expect(shields(player, view)).to.have.members([...tags]);
    });
  }

  it('distinguishes full plant protection from partial, production and card-specific protection', () => {
    const {player, view} = model([{name: CardName.BOTANICAL_EXPERIENCE}, {name: CardName.PRIVATE_SECURITY},
      {name: CardName.PETS}, {name: CardName.BIOENGINEERING_ENCLOSURE}, {name: CardName.PROTECTED_HABITATS, isDisabled: true}]);
    player.protectedResources = {...player.protectedResources, plants: 'half'};
    player.protectedProduction = {...player.protectedProduction, plants: 'on'};
    expect(shields(player, view)).deep.eq([]);
    player.protectedResources.plants = 'on';
    expect(shields(player, view)).deep.eq([Tag.PLANT]);
  });

  it('protects card resources only while removal is blocked for the generation', () => {
    const {player, view} = model([]);
    view.game.resourceRemovalBlockedThisGeneration = true;
    expect(shields(player, view)).to.have.members([Tag.MICROBE, Tag.ANIMAL]);
    view.game.resourceRemovalBlockedThisGeneration = false;
    expect(shields(player, view)).deep.eq([]);
  });
});
