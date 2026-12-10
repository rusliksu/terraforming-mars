import {expect} from 'chai';
import {COMMUNITY_CARD_MANIFEST} from '../src/server/cards/community/CommunityCardManifest';
import {newPrelude} from '../src/server/createCard';
import {GameCards} from '../src/server/GameCards';
import {CardName} from '../src/common/cards/CardName';
import {CardManifest} from '../src/server/cards/ModuleManifest';
import {DEFAULT_GAME_OPTIONS, GameOptions} from '../src/server/game/GameOptions';
import {toName} from '../src/common/utils/utils';
import {refreshCustomCardRegistry} from '../src/server/cards/CustomCardRegistry';
import {blankCustomCard, CustomCardDefinition} from '../src/common/cards/CustomCardDefinition';
import {InMemoryDatabase} from './testing/InMemoryDatabase';
import {restoreTestDatabase, setTestDatabase} from './testing/setup';

describe('GameCards', () => {
  it('requires both Colonies and Turmoil for Galaxy Express', () => {
    const options = {...DEFAULT_GAME_OPTIONS, idesOfMarsExpansion: true, coloniesExtension: true};
    expect(new GameCards(options).getProjectCards().map(toName)).not.to.contain(CardName.GALAXY_EXPRESS);
    options.turmoilExtension = true;
    expect(new GameCards(options).getProjectCards().map(toName)).to.contain(CardName.GALAXY_EXPRESS);
    options.coloniesExtension = false;
    expect(new GameCards(options).getProjectCards().map(toName)).not.to.contain(CardName.GALAXY_EXPRESS);
  });

  it('correctly removes projectCardsToRemove', () => {
    // include corporate era
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, ares: true},
    };
    const names = new GameCards(gameOptions).getProjectCards().map(toName);
    expect(names).to.contain(CardName.SOLAR_FARM);
    expect(names).to.not.contain(CardName.CAPITAL);
  });

  it('correctly separates 71 corporate era cards', () => {
    // include corporate era
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
    };
    expect(new GameCards(gameOptions).getProjectCards().length)
      .to.eq(208);

    // exclude corporate era
    gameOptions.expansions.corpera = false;
    expect(new GameCards(gameOptions).getProjectCards().length)
      .to.eq(137);
  });

  it('excludes expansion-specific preludes if those expansions are not selected ', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true, community: true, ares: false},
    };

    const preludeDeck = new GameCards(gameOptions).getPreludeCards();

    const communityPreludes = CardManifest.keys(COMMUNITY_CARD_MANIFEST.preludeCards);
    communityPreludes.forEach((preludeName) => {
      const preludeCard = newPrelude(preludeName)!;
      expect(preludeDeck.includes(preludeCard)).is.not.true;
    });
  });

  it('correctly removes the Merger prelude card if twoCorpsVariant is being used ', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true, prelude: true},
      twoCorpsVariant: true,
    };

    const preludeDeck = new GameCards(gameOptions).getPreludeCards();
    expect(preludeDeck).to.not.contain(CardName.MERGER);
  });

  it('CEOs: Includes/Excludes specific CEOs if those expansions are/are not selected ', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, ceo: true, corpera: true, prelude: true, moon: false},
    };
    const ceoNames = new GameCards(gameOptions).getCeoCards().map(toName);
    expect(ceoNames).to.contain(CardName.FLOYD); // Yes generic CEO
    expect(ceoNames).to.contain(CardName.KAREN); // Yes Prelude
    expect(ceoNames).not.to.contain(CardName.NEIL); // No Moon
  });

  it('correctly removes banned cards', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      bannedCards: [CardName.SOLAR_WIND_POWER],
    };
    const names = new GameCards(gameOptions).getProjectCards().map(toName);
    expect(names).to.not.contain(CardName.SOLAR_WIND_POWER);
  });

  it('correctly includes the included cards', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      includedCards: [CardName.VENUSIAN_INSECTS],
    };
    const names = new GameCards(gameOptions).getProjectCards().map(toName);
    expect(names).to.contain(CardName.VENUSIAN_INSECTS);
  });

  it('replaces Mineral Deposit only when its test variant is included', () => {
    const normal = new GameCards(DEFAULT_GAME_OPTIONS).getProjectCards();
    expect(normal.find((card) => card.name === CardName.MINERAL_DEPOSIT)?.cost).to.eq(5);
    expect(normal.some((card) => card.name === CardName.MINERAL_DEPOSIT_REBALANCED)).to.be.false;

    const variant = new GameCards({
      ...DEFAULT_GAME_OPTIONS,
      includedCards: [CardName.MINERAL_DEPOSIT_REBALANCED],
    }).getProjectCards();
    expect(variant.some((card) => card.name === CardName.MINERAL_DEPOSIT)).to.be.false;
    expect(variant.find((card) => card.name === CardName.MINERAL_DEPOSIT_REBALANCED)?.cost).to.eq(6);

    const anotherNormal = new GameCards(DEFAULT_GAME_OPTIONS).getProjectCards();
    expect(anotherNormal.find((card) => card.name === CardName.MINERAL_DEPOSIT)?.cost).to.eq(5);
  });

  it('does not add custom corporations from disabled modules except allowed Turmoil corps', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      turmoilExtension: false,
      customCorporationsList: [
        CardName.LAKEFRONT_RESORTS,
        CardName.PRISTAR,
        CardName.TERRALABS_RESEARCH,
        CardName.UTOPIA_INVEST,
        CardName.SEPTUM_TRIBUS,
      ],
    };

    const names = new GameCards(gameOptions).getCorporationCards().map(toName);
    expect(names).to.contain(CardName.LAKEFRONT_RESORTS);
    expect(names).to.contain(CardName.UTOPIA_INVEST);
    expect(names).to.not.contain(CardName.PRISTAR);
    expect(names).to.not.contain(CardName.TERRALABS_RESEARCH);
    expect(names).to.not.contain(CardName.SEPTUM_TRIBUS);
  });

  it('does not add custom preludes from disabled modules or disabled dependencies', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      preludeExtension: true,
      prelude2Expansion: false,
      promoCardsOption: false,
      pathfindersExpansion: false,
      coloniesExtension: false,
      turmoilExtension: false,
      customPreludes: [
        CardName.ALLIED_BANK,
        CardName.HIGH_CIRCLES,
        CardName.STRATEGIC_BASE_PLANNING,
        CardName.VITAL_COLONY,
        CardName.CORPORATE_ARCHIVES,
        CardName.SURVEY_MISSION,
      ],
    };

    const names = new GameCards(gameOptions).getPreludeCards().map(toName);
    expect(names).to.contain(CardName.ALLIED_BANK);
    expect(names).to.not.contain(CardName.HIGH_CIRCLES);
    expect(names).to.not.contain(CardName.STRATEGIC_BASE_PLANNING);
    expect(names).to.not.contain(CardName.VITAL_COLONY);
    expect(names).to.not.contain(CardName.CORPORATE_ARCHIVES);
    expect(names).to.not.contain(CardName.SURVEY_MISSION);
  });

  it('should not include the included cards in the standard projects', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      includedCards: [CardName.VENUSIAN_INSECTS],
    };
    const names = new GameCards(gameOptions).getStandardProjects().map(toName);
    expect(names).to.not.contain(CardName.VENUSIAN_INSECTS);
  });

  it('should not include the included cards in the preludes', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      includedCards: [CardName.VENUSIAN_INSECTS],
    };
    const names = new GameCards(gameOptions).getPreludeCards().map(toName);
    expect(names).to.not.contain(CardName.VENUSIAN_INSECTS);
  });

  it('should not include the included cards in the corporation cards', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      includedCards: [CardName.VENUSIAN_INSECTS],
    };
    const names = new GameCards(gameOptions).getCorporationCards().map(toName);
    expect(names).to.not.contain(CardName.VENUSIAN_INSECTS);
  });

  it('should not include corporation cards in the included cards', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      includedCards: [CardName.POINT_LUNA],
    };
    const names = new GameCards(gameOptions).getProjectCards().map(toName);
    expect(names).to.not.contain(CardName.POINT_LUNA);
  });

  it('should not include prelude cards in the included cards', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      includedCards: [CardName.DONATION],
    };
    const names = new GameCards(gameOptions).getProjectCards().map(toName);
    expect(names).to.not.contain(CardName.DONATION);
  });

  it('should not include standard projects in the included cards', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      includedCards: [CardName.GREENERY_STANDARD_PROJECT],
    };
    expect(() => new GameCards(gameOptions).getProjectCards()).to.throw('Card [Greenery] not found');
  });

  it('does not duplicate corporations when customCorporationsList mixes old and new card names', () => {
    // 'Thorgate' is the old name; CardName.THORGATE ('ThorGate') is canonical. Both are in base manifest.
    // 'EcoLine' is the old name; CardName.ECOLINE ('Ecoline') is canonical.
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      customCorporationsList: ['Thorgate' as CardName, CardName.THORGATE, 'EcoLine' as CardName, CardName.ECOLINE],
    };
    const corps = new GameCards(gameOptions).getCorporationCards();
    const thorgates = corps.filter((c) => c.name === CardName.THORGATE);
    const ecolines = corps.filter((c) => c.name === CardName.ECOLINE);
    expect(thorgates).to.have.length(1);
    expect(ecolines).to.have.length(1);
  });

  describe('custom card library injection', () => {
    afterEach(async () => {
      restoreTestDatabase();
      await refreshCustomCardRegistry();
    });

    async function registerCustomCard(def: CustomCardDefinition): Promise<void> {
      const db = new InMemoryDatabase();
      setTestDatabase(db);
      await db.insertCustomCardLibraryEntry({
        id: 'c1', definition: def, shareCode: 'x', submittedBy: '', status: 'approved', createdAt: 1,
      });
      await refreshCustomCardRegistry();
    }

    it('does not include custom cards when the toggle is off', async () => {
      await registerCustomCard(blankCustomCard('Off Card'));
      const gameOptions: GameOptions = {...DEFAULT_GAME_OPTIONS, corporateEra: true, customCardsExpansion: false};
      const names = new GameCards(gameOptions).getProjectCards().map(toName);
      expect(names).to.not.contain('Off Card');
    });

    it('includes approved custom cards when the toggle is on', async () => {
      await registerCustomCard(blankCustomCard('On Card'));
      const gameOptions: GameOptions = {...DEFAULT_GAME_OPTIONS, corporateEra: true, customCardsExpansion: true};
      const names = new GameCards(gameOptions).getProjectCards().map(toName);
      expect(names).to.contain('On Card');
    });

    it('excludes a custom card whose expansion-compatibility is not enabled for this game', async () => {
      const def = blankCustomCard('Venus Card');
      def.compatibility = ['venus'];
      await registerCustomCard(def);
      const gameOptions: GameOptions = {...DEFAULT_GAME_OPTIONS, corporateEra: true, customCardsExpansion: true};
      const names = new GameCards(gameOptions).getProjectCards().map(toName);
      expect(names).to.not.contain('Venus Card');
    });

    it('includes a custom card once its required expansion is enabled', async () => {
      const def = blankCustomCard('Venus Card 2');
      def.compatibility = ['venus'];
      await registerCustomCard(def);
      const gameOptions: GameOptions = {
        ...DEFAULT_GAME_OPTIONS,
        corporateEra: true,
        customCardsExpansion: true,
        expansions: {...DEFAULT_GAME_OPTIONS.expansions, venus: true},
      };
      const names = new GameCards(gameOptions).getProjectCards().map(toName);
      expect(names).to.contain('Venus Card 2');
    });

    it('bannedCards suppresses an individual custom card', async () => {
      await registerCustomCard(blankCustomCard('Banned Card'));
      const gameOptions: GameOptions = {
        ...DEFAULT_GAME_OPTIONS,
        corporateEra: true,
        customCardsExpansion: true,
        bannedCards: ['Banned Card' as CardName],
      };
      const names = new GameCards(gameOptions).getProjectCards().map(toName);
      expect(names).to.not.contain('Banned Card');
    });
  });

  it('customCorporationsList restricts the corporation deck to only those corps', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      customCorporationsList: [CardName.INVENTRIX, CardName.HELION, CardName.THARSIS_REPUBLIC],
    };
    const names = new GameCards(gameOptions).getCorporationCards().map(toName);
    expect(names).to.have.members([CardName.INVENTRIX, CardName.HELION, CardName.THARSIS_REPUBLIC]);
    expect(names).to.have.length(3);
  });

  it('customCorporationsList accepts an old card name on its own', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true},
      customCorporationsList: ['Thorgate' as CardName, CardName.HELION],
    };
    const names = new GameCards(gameOptions).getCorporationCards().map(toName);
    expect(names).to.have.members([CardName.THORGATE, CardName.HELION]);
    expect(names).to.have.length(2);
  });

  it('customCorporationsList excludes corps from disabled expansions', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true, moon: false},
      customCorporationsList: [CardName.INVENTRIX, CardName.LUNA_TRADE_FEDERATION],
    };
    const names = new GameCards(gameOptions).getCorporationCards().map(toName);
    expect(names).to.have.members([CardName.INVENTRIX]);
    expect(names).to.have.length(1);
  });

  it('customPreludes restricts the prelude deck to only those preludes', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, prelude: true},
      customPreludes: [CardName.ALLIED_BANK, CardName.AQUIFER_TURBINES],
    };
    const names = new GameCards(gameOptions).getPreludeCards().map(toName);
    expect(names).to.have.members([CardName.ALLIED_BANK, CardName.AQUIFER_TURBINES]);
    expect(names).to.have.length(2);
  });

  it('customCeos restricts the CEO deck to only those CEOs', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, ceo: true},
      customCeos: [CardName.FLOYD, CardName.HAL9000],
    };
    const names = new GameCards(gameOptions).getCeoCards().map(toName);
    expect(names).to.have.members([CardName.FLOYD, CardName.HAL9000]);
    expect(names).to.have.length(2);
  });

  it('keeps Delta Project out of the prelude deck', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, prelude: true, deltaProject: true},
    };
    const names = new GameCards(gameOptions).getPreludeCards().map(toName);
    expect(names).to.not.contain(CardName.DELTA_PROJECT);
  });

  it('bannedCards suppresses a corporation named in the custom corporations list', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, corpera: true, prelude: true},
      customCorporationsList: [CardName.INVENTRIX, CardName.POINT_LUNA, CardName.VITOR],
      bannedCards: [CardName.POINT_LUNA, CardName.VITOR],
    };
    const names = new GameCards(gameOptions).getCorporationCards().map(toName);
    expect(names).to.have.members([CardName.INVENTRIX]);
    expect(names).to.have.length(1);
  });

  it('bannedCards suppresses a prelude named in the custom preludes list', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, prelude: true},
      customPreludes: [CardName.ALLIED_BANK, CardName.AQUIFER_TURBINES],
      bannedCards: [CardName.ALLIED_BANK],
    };
    const names = new GameCards(gameOptions).getPreludeCards().map(toName);
    expect(names).to.have.members([CardName.AQUIFER_TURBINES]);
    expect(names).to.have.length(1);
  });

  it('bannedCards suppresses a CEO named in the custom CEOs list', () => {
    const gameOptions: GameOptions = {
      ...DEFAULT_GAME_OPTIONS,
      expansions: {...DEFAULT_GAME_OPTIONS.expansions, ceo: true},
      customCeos: [CardName.FLOYD, CardName.HAL9000],
      bannedCards: [CardName.FLOYD],
    };
    const names = new GameCards(gameOptions).getCeoCards().map(toName);
    expect(names).to.have.members([CardName.HAL9000]);
    expect(names).to.have.length(1);
  });
});
