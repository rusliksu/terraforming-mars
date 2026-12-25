import {expect} from 'chai';
import {ColonyDealer} from '../../src/server/colonies/ColonyDealer';
import {SeededRandom} from '../../src/common/utils/Random';
import {DEFAULT_GAME_OPTIONS} from '../../src/server/game/GameOptions';
import {toName} from '../../src/common/utils/utils';
import {ColonyName} from '../../src/common/colonies/ColonyName';
import {DEFAULT_EXPANSIONS} from '@/common/cards/GameModule';

describe('ColonyDealer', () => {
  const options = {
    ...DEFAULT_GAME_OPTIONS,
    expansions: {
      ...DEFAULT_EXPANSIONS,
      venus: false,
      colonies: false,
      turmoil: false,
      community: false,
    }};

  it('draw', () => {
    const dealer = new ColonyDealer(new SeededRandom(1), options);
    dealer.drawColonies(2);
    expect(dealer.colonies.map(toName)).deep.eq([
      'Enceladus',
      'Luna',
      'Miranda',
      'Pluto',
      'Triton',
    ]);
    expect(dealer.discardedColonies.map(toName)).deep.eq([
      'Callisto',
      'Ceres',
      'Europa',
      'Ganymede',
      'Io',
      'Titan',
    ]);
  });

  for (const run of [
    {playerCount: 1, expected: 4},
    {playerCount: 2, expected: 5},
    {playerCount: 3, expected: 5},
    {playerCount: 4, expected: 6},
    {playerCount: 5, expected: 7},
  ] as const) {
    it('colonies dealt by player count: ' + run.playerCount, () => {
      const rng = new SeededRandom(1);
      const dealer = new ColonyDealer(rng, options);
      dealer.drawColonies(run.playerCount);
      expect(dealer.colonies).has.length(run.expected);
    });
  }

  it('custom colonies', () => {
    const rng = new SeededRandom(1);
    const dealer = new ColonyDealer(rng, {
      ...options,
      pathfindersExpansion: true,
      customColoniesList: [ColonyName.IAPETUS_II, ColonyName.CALLISTO, ColonyName.CERES, ColonyName.ENCELADUS],
    });
    dealer.drawColonies(1);
    expect(dealer.colonies.map(toName)).to.have.members([
      'Iapetus II',
      'Callisto',
      'Ceres',
      'Enceladus',
    ]);
  });

  it('banned colonies never enter the pool', () => {
    const rng = new SeededRandom(1);
    const dealer = new ColonyDealer(rng, {
      ...options,
      bannedColonies: [ColonyName.PLUTO, ColonyName.MIRANDA],
    });
    dealer.drawColonies(2);

    expect(dealer.colonies.map(toName)).not.to.include('Pluto');
    expect(dealer.colonies.map(toName)).not.to.include('Miranda');
    expect(dealer.discardedColonies.map(toName)).not.to.include('Pluto');
    expect(dealer.discardedColonies.map(toName)).not.to.include('Miranda');
    expect(dealer.colonies).has.length(5);
  });

  it('banned colonies are removed from a custom colonies list', () => {
    const rng = new SeededRandom(1);
    const dealer = new ColonyDealer(rng, {
      ...options,
      customColoniesList: [ColonyName.CALLISTO, ColonyName.CERES, ColonyName.ENCELADUS, ColonyName.LUNA, ColonyName.TITAN],
      bannedColonies: [ColonyName.LUNA],
    });
    dealer.drawColonies(1);

    expect(dealer.colonies.map(toName)).to.have.members(['Callisto', 'Ceres', 'Enceladus', 'Titan']);
    expect(dealer.discardedColonies.map(toName)).not.to.include('Luna');
  });

  it('includes explicitly requested pathfinders colonies without the pathfinders expansion', () => {
    const rng = new SeededRandom(1);
    const dealer = new ColonyDealer(rng, {
      ...options,
      pathfindersExpansion: false,
      customColoniesList: [ColonyName.IAPETUS_II, ColonyName.CALLISTO, ColonyName.CERES, ColonyName.ENCELADUS],
    });

    dealer.drawColonies(1);

    expect(dealer.colonies.map(toName)).to.have.members([
      'Iapetus II',
      'Callisto',
      'Ceres',
      'Enceladus',
    ]);
  });

  it('filters custom colonies that need disabled expansions', () => {
    const rng = new SeededRandom(1);
    const dealer = new ColonyDealer(rng, {
      ...options,
      aresExtension: false,
      turmoilExtension: false,
      venusNextExtension: false,
      customColoniesList: [
        ColonyName.PALLAS,
        ColonyName.VENUS,
        ColonyName.DEIMOS,
        ColonyName.CALLISTO,
        ColonyName.CERES,
        ColonyName.ENCELADUS,
        ColonyName.LUNA,
        ColonyName.TITAN,
      ],
    });
    dealer.drawColonies(2);
    expect(dealer.colonies.map(toName)).to.have.members([
      'Callisto',
      'Ceres',
      'Enceladus',
      'Luna',
      'Titan',
    ]);
  });

  for (const run of [
    {community: false, customColoniesList: [ColonyName.IAPETUS_II, ColonyName.CALLISTO, ColonyName.CERES, ColonyName.ENCELADUS, ColonyName.EUROPA, ColonyName.IO]},
    {community: true, customColoniesList: []},
  ] as const) {
    it('restore keeps the unused tiles ' + JSON.stringify(run), () => {
      const gameOptions = {...options, expansions: {...options.expansions, community: run.community}, customColoniesList: run.customColoniesList};
      const dealer = new ColonyDealer(new SeededRandom(1), gameOptions);
      dealer.drawColonies(1);
      const restored = new ColonyDealer(new SeededRandom(1), gameOptions);
      restored.restore(dealer.colonies);

      expect(restored.discardedColonies.map(toName)).deep.eq(dealer.discardedColonies.map(toName));
    });
  }
});
