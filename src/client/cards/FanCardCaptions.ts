import {CardName} from '@/common/cards/CardName';
import {GameModule} from '@/common/cards/GameModule';

type Captions = {
  /** Omit only requirements or rules already printed elsewhere on the face. */
  description?: string;
  repeatedRequirement?: string;
  action?: string;
  effect?: string;
  points?: string;
  /** Separate captions for cards with multiple abilities or inline explanations. */
  notes?: Readonly<Record<string, string>>;
  /** The long description includes the entire ability in different words. */
  completeDescription?: true;
};

// Name and edition must both match. Unspecified text keeps the card's original wording.
export const fanCardCaptions: Partial<Record<GameModule, Partial<Record<CardName, Captions>>>> = {
  community: {
    [CardName.VALUABLE_GASES]: {description: 'Gain 6 M€. Play a Venus card from hand and put 4 floaters on it.'},
    [CardName.EXECUTIVE_ORDER]: {
      description: 'Draw 4 global events. Make 1 current and discard the rest. Place 2 delegates in any party and gain 10 M€.',
    },
    [CardName.STAKEHOLDERS]: {description: 'Gain 14 M€. Reveal until you find 2 events. Keep both and discard the rest.'},
    [CardName.ENERGY_BEAM]: {description: 'Lower M€ production 1 step and raise energy and heat production 2 steps each.'},
    [CardName.ABANDONED_STEEL_FORGE]: {description: 'Gain 9 steel. Reveal until you find 2 Building cards. Keep both and discard the rest.'},
    [CardName.THARSIS_PROTOTYPE_CITY]: {description: 'Place a city without placement bonuses. Raise M€ and energy production 1 step each.'},
    [CardName.GROUNDWATER_MOHOLE]: {description: 'Place an ocean on a steel bonus. Raise steel production 1 step and gain 3 heat.'},
    [CardName.NEW_MARS_RESEARCH_FACILITY]: {description: 'Draw 6 cards. Keep as many as you like and gain 3 M€ per card discarded.'},
    [CardName.TERRAIN_ACQUISITION]: {description: 'Draw 3 Building cards. Only you may place tiles on the marked spaces.'},
  },
  ares: {
    [CardName.BIOENGINEERING_ENCLOSURE]: {
      action: 'Action: Move 1 animal from this card to another card.',
      description: 'Add 2 animals here. Opponents cannot remove animals from here.',
    },
    [CardName.ECOLOGICAL_SURVEY]: {
      effect: 'Effect: If a placement gives you plants, animals or microbes, gain 1 more of each type received.',
      description: '',
    },
    [CardName.GEOLOGICAL_SURVEY]: {
      effect: 'Effect: If a placement on Mars gives you steel, titanium or heat, gain 1 more of each type received.',
      description: '',
    },
    [CardName.MARKETING_EXPERTS]: {effect: 'Effect: Gain 1 M€ whenever someone takes an adjacency bonus from your tile.'},
    [CardName.OCEAN_SANCTUARY]: {
      points: '1 VP per animal here.',
      description: 'Cover an ocean with this tile. Add 1 animal here. Its adjacency bonus is 1 animal.',
    },
  },
  moon: {
    [CardName.MARE_NECTARIS_MINE]: {
      description: 'Spend 1 titanium. Mine the reserved space. Raise mining rate and steel production 1 step each.',
    },
    [CardName.MARE_NUBIUM_MINE]: {
      description: 'Spend 1 titanium. Mine the reserved space. Raise mining rate and titanium production 1 step each.',
    },
    [CardName.MARE_IMBRIUM_MINE]: {
      description: 'Spend 1 titanium. Mine the reserved space. Raise mining rate, steel and titanium production 1 step each.',
    },
    [CardName.MARE_SERENITATIS_MINE]: {
      description: 'Spend 2 titanium and 1 steel. Mine the reserved space and lay a road next to it. Raise both rates and both metal productions 1 step.',
    },
    [CardName.HABITAT_14]: {
      description: 'Spend 1 titanium. Lower energy and M€ production 1 step each. Place a lunar habitat and raise the habitat rate 1 step.',
    },
    [CardName.GEODESIC_TENTS]: {
      description: 'Spend 1 titanium. Lower energy production 1 and raise plant production 1. Place a lunar habitat and raise the habitat rate 1 step.',
    },
    [CardName.SPHERE_HABITATS]: {description: 'Spend 1 titanium to place a lunar habitat and raise the habitat rate 1 step.'},
    [CardName.THE_WOMB]: {
      description: 'Spend 2 titanium. Lower energy production 2 and raise M€ production 4. Place a lunar habitat and raise the habitat rate 1 step.',
    },
    [CardName.TYCHO_ROAD_NETWORK]: {description: 'Spend 1 steel. Place a lunar road and raise logistics and M€ production 1 step each.'},
    [CardName.ARISTARCHUS_ROAD_NETWORK]: {description: 'Spend 2 steel. Place a lunar road. Raise logistics 1 step and M€ production 2 steps.'},
    [CardName.SINUS_IRIDUM_ROAD_NETWORK]: {
      description: 'Spend 1 steel. Place a lunar road and raise logistics 1 step. Lower energy production 1 and raise M€ production 3.',
    },
    [CardName.MOMENTUM_VIRIUM_HABITAT]: {
      description: 'Spend 1 titanium. Place a habitat on the reserved space and raise the habitat rate 1. Raise heat production 2 and M€ production 3.',
    },
    [CardName.LUNA_TRADE_STATION]: {
      action: 'Action: Gain 2 M€ per lunar habitat.',
      description: 'Spend 2 titanium to place this tile on its reserved space.',
    },
    [CardName.LUNA_MINING_HUB]: {
      repeatedRequirement: 'Requires a mining rate of 5 or higher.',
      notes: {
        'Spend 1 steel and 1 titanium and raise your steel and titanium production 1 step.': 'Spend 1 steel and 1 titanium. Raise production of each by 1.',
        'Place this tile on The Moon and raise the mining rate 1 step.': 'Place this tile on the Moon. Raise mining 1 step.',
      },
      points: '2 VP per adjacent mine.',
    },
    [CardName.LUNA_TRAIN_STATION]: {
      description: 'Spend 2 steel. Raise M€ production 4. Place this tile on the Moon and raise logistics 1. Score 2 VP per adjacent road.',
    },
    [CardName.COLONIST_SHUTTLES]: {description: 'Spend 1 titanium. Raise the habitat rate 1 step and gain 2 M€ per lunar habitat.'},
    [CardName.LUNAR_DUST_PROCESSING_PLANT]: {effect: 'Effect: You spend no steel on lunar roads.'},
    [CardName.DEEP_LUNAR_MINING]: {description: 'Spend 1 titanium. Raise titanium production 2 and the mining rate 1.'},
    [CardName.ANCIENT_SHIPYARDS]: {action: 'Action: Steal up to 2 M€ from each player. Add 1 cube here.', points: '−1 VP per resource here.'},
    [CardName.LUNA_PROJECT_OFFICE]: {
      notes: {
        'Draw 5 cards during the research phase for the next 2 generations.': 'Draw 5 cards in each of the next 2 research phases.',
      },
      description: '',
    },
    [CardName.LUNA_RESORT]: {
      description: 'Spend 2 titanium. Lower energy production 1 and raise M€ production 3. Raise the habitat rate 1 step.',
    },
    [CardName.LUNAR_OBSERVATION_POST]: {action: 'Action: Add 1 data to any card.', description: 'Pay 1 titanium. Score 1 VP per 3 data here.'},
    [CardName.PRIDE_OF_THE_EARTH_ARKSHIP]: {
      action: 'Action: Add 1 science here per 5 Science tags you have.',
      description: 'Spend 2 titanium. Score 1 VP per science resource here.',
    },
    [CardName.IRON_EXTRACTION_CENTER]: {description: 'Spend 1 titanium. Raise steel production 1 per 2 steps of the mining rate.'},
    [CardName.TITANIUM_EXTRACTION_CENTER]: {description: 'Spend 2 titanium. Raise titanium production 1 per 2 steps of the mining rate.'},
    [CardName.ARCHIMEDES_HYDROPONICS_STATION]: {description: 'Lower energy and M€ production 1 step each. Raise plant production 2 steps.'},
    [CardName.STEEL_MARKET_MONOPOLISTS]: {
      action: 'Action: Buy 2 steel for 3 M€ or sell 1 steel for 3 M€. Make up to 3 trades in one direction.',
      description: '',
    },
    [CardName.TITANIUM_MARKET_MONOPOLISTS]: {
      action: 'Action: Buy 1 titanium for 2 M€ or sell 1 for 4 M€. Make up to 4 trades in one direction.',
      description: '',
    },
    [CardName.LUNA_STAGING_STATION]: {description: 'Spend 1 titanium to raise logistics 2 steps.'},
    [CardName.NEW_COLONY_PLANNING_INITIAITIVES]: {description: 'Raise the habitat rate 1 step.'},
    [CardName.AI_CONTROLLED_MINE_NETWORK]: {description: 'Raise the logistic rate 1 step.'},
    [CardName.LUNAR_TRADE_FLEET]: {description: 'Raise M€ production and the logistic rate 1 step each.'},
    [CardName.SUBTERRANEAN_HABITATS]: {effect: 'Effect: Each lunar habitat you build costs 1 titanium less.'},
    [CardName.IMPROVED_MOON_CONCRETE]: {effect: 'Effect: Each lunar mine you build costs 1 titanium less.'},
    [CardName.MOONCRATE_BLOCK_FACTORY]: {effect: 'Effect: Pay 4 M€ less for each lunar standard project.', description: ''},
    [CardName.MICROSINGULARITY_PLANT]: {description: 'Raise your energy production 2 steps.'},
    [CardName.LUNAR_SECURITY_STATIONS]: {
      notes: {
        'Opponents may not remove your': 'Protected from opponents',
      },
      description: 'Raise logistics 1 step. Steel, titanium and their production are protected.',
    },
    [CardName.HYPERSENSITIVE_SILICON_CHIP_FACTORY]: {description: 'Spend 2 titanium to raise M€ production 4 steps.'},
    [CardName.DARKSIDE_INCUBATION_PLANT]: {
      action: 'Action: Add 1 microbe here or trade 2 for 1 step of habitation.',
      description: 'Spend 1 titanium. Score 1 VP per 2 microbes here.',
    },
    [CardName.WATER_TREATMENT_COMPLEX]: {description: 'Spend 1 titanium to raise the habitat rate 2 steps.'},
    [CardName.HE3_FUSION_PLANT]: {description: 'Raise energy production 1 step per mine on the Moon.'},
    [CardName.REVOLTING_COLONISTS]: {description: 'Each player pays 3 M€ per lunar habitat they own.'},
    [CardName.COSMIC_RADIATION]: {description: 'Each player pays 4 M€ per lunar mine they own.'},
    [CardName.OFF_WORLD_CITY_LIVING]: {
      points: '1 VP per 3 cities in play.',
      description: 'Raise M€ production 1 step per city outside Mars. Raise the habitat rate 1 step.',
    },
    [CardName.ROAD_PIRACY]: {description: 'Steal up to 6 steel or 4 titanium from one or more opponents.'},
    [CardName.LUNAR_MINE_URBANIZATION]: {
      description: 'Raise M€ production and habitation 1 step. Replace your mine with this tile, ignoring placement rules. Gain placement bonuses. It counts as a mine and a habitat. Mining stays unchanged.',
    },
    [CardName.THORIUM_RUSH]: {description: 'Place a habitat, mine and road on the Moon. Raise all 3 lunar rates 1 step.'},
    [CardName.HE3_PRODUCTION_QUOTAS]: {description: 'For each mine on the Moon, pay 1 steel and gain 4 heat. Raise the mining rate 1 step.'},
    [CardName.LUNA_CONFERENCE]: {description: 'Gain 2 M€ for each road and each habitat on the Moon.'},
    [CardName.WE_GROW_AS_ONE]: {description: 'Advance every colony track 1 step, plus 1 more on each tile where you have a colony.'},
    [CardName.MOONCRATE_CONVOYS_TO_MARS]: {description: 'Raise logistics 1 step. Each player may sell steel for 3 M€ each.'},
    [CardName.HOSTILE_TAKEOVER]: {
      description: 'Mark an opponent’s habitat and mine. They also count as yours. Raise your M€ production 2 steps.',
    },
    [CardName.DARKSIDE_MINING_SYNDICATE]: {
      description: 'Raise titanium production 2 steps, or just 1 if mining is at least 2. Then raise mining 1 step.',
    },
    [CardName.LUNA_ARCHIVES]: {
      action: 'Action: Add 1 science here per Moon tag you have.',
      effect: 'Effect: When playing a Moon tag, you may spend science here as 1 M€ each.',
    },
    [CardName.LUNA_SENATE]: {description: 'Raise M€ production 1 step per Moon tag your opponents have.'},
    [CardName.LUNA_POLITICAL_INSTITUTE]: {description: ''},
    [CardName.COPERNICUS_TOWER]: {
      repeatedRequirement: 'Requires you have 2 titanium production.',
      action: 'Action: Add 1 science here or spend 1 here to gain 1 TR.',
    },
    [CardName.SMALL_DUTY_ROVERS]: {description: 'Spend 1 titanium. Raise logistics 1 step. Gain 1 M€ for each lunar habitat, mine and road.'},
    [CardName.LUNAR_INDUSTRY_COMPLEX]: {
      description: 'Spend 2 titanium. Place a lunar mine and raise mining 1 step. Raise steel, titanium and heat production 1 step each and energy production 2 steps.',
    },
    [CardName.DARKSIDE_OBSERVATORY]: {action: 'Action: Add 1 science to any card worth less than 2 VP per science, or 2 data to any card.'},
    [CardName.ROVER_DRIVERS_UNION]: {description: 'Raise logistics 1 step, then raise M€ production 1 step per level of logistics.'},
    [CardName.LTF_PRIVILEGES]: {effect: 'Effect: Pay no extra steel or titanium when playing Moon tags.'},
    [CardName.PROCESSOR_FACTORY]: {action: 'Action: Pay 1 steel to add 2 data to any card.'},
    [CardName.RUST_EATING_BACTERIA]: {action: 'Action: Pay 1 steel to add 2 microbes here.'},
    [CardName.MOON_TETHER]: {description: ''},
    [CardName.CRESCENT_RESEARCH_ASSOCIATION]: {
      effect: 'Effect: Each Moon tag you play costs 1 M€ less per Moon tag you have.',
      points: '1 VP per 3 Moon tags you have.',
    },
    [CardName.FIRST_LUNAR_SETTLEMENT]: {description: 'Place a lunar habitat. Raise habitation and M€ production 1 step each.'},
    [CardName.CORE_MINE]: {description: 'Place a lunar mine. Raise mining and titanium production 1 step each.'},
    [CardName.MINING_COMPLEX]: {description: 'Place a mine and an adjacent road on the Moon. Raise mining and logistics 1 step each. Pay 7 M€.'},
  },
  starwars: {
    [CardName.CLONE_TROOPERS]: {
      notes: {
        '(Action: Add one Clone Trooper to this card OR remove one Clone Trooper from this card to steal one standard resource from any player.)': '(Action: Add 1 Clone Trooper here or spend 1 here to steal 1 standard resource from any player.)',
      },
      repeatedRequirement: 'Requires 6 ocean tiles.',
      points: '1 VP per Clone Trooper here.',
    },
    [CardName.CLOUD_CITY]: {description: 'Raise Venus 1 step. Add 2 floaters to any card.'},
    [CardName.FOREST_MOON]: {description: 'Lower any player\'s energy production 2 steps. Add 1 animal to any card.'},
  },
  underworld: {
    [CardName.GEOLOGIST_TEAM]: {effect: 'Effect: Gain 1 TR whenever any player identifies a token showing an ocean.'},
    [CardName.UNDERGROUND_RAILWAY]: {description: 'Lower energy production 1 step. Gain 1 TR per 4 underground tokens you own.'},
    [CardName.GAIA_CITY]: {
      description: 'Lower energy production 1 step and raise plant production 2 steps. Place a city on your unreserved excavation site, ignoring other placement rules.',
    },
    [CardName.NIGHTCLUBS]: {description: 'Gain 1 corruption and raise M€ production 2 steps.'},
    [CardName.RECKLESS_DETONATION]: {description: 'Excavate 1 token. Remove up to 3 steel or 2 titanium from any player.'},
    [CardName.FABRICATED_SCANDAL]: {
      description: 'Gain 1 corruption. All tied for highest TR lose 1 TR. Then all tied for lowest gain 1 TR if possible.',
    },
    [CardName.LABOR_TRAFFICKING]: {
      effect: 'Effect: Each generation, pay 6 M€ less for your first standard project, excluding Sell Patents.',
      description: '',
    },
    [CardName.SUBTERRANEAN_SEA]: {description: 'Place an ocean on your excavation site outside the areas reserved for oceans.'},
    [CardName.MAN_MADE_VOLCANO]: {
      notes: {
        'Increase your energy production 2 steps and your heat production 4 steps.': 'Raise energy production 2 steps and heat production 4 steps.',
        'Place this special tile on a NON-RESERVED space that has your excavation marker.': 'Place this tile on an unreserved space with your excavation marker.',
      },
    },
    [CardName.UNDERGROUND_AMUSEMENT_PARK]: {description: 'Raise your M€ production 1 step.'},
    [CardName.CASINO]: {description: 'Gain 1 corruption and raise M€ production 4 steps.'},
    [CardName.MICROPROBING_TECHNOLOGY]: {description: 'Gain 3 plants. Identify 2 underground tokens and claim 1 of them.'},
    [CardName.SEARCH_FOR_LIFE_UNDERGROUND]: {
      action: 'Action: Pay 1 M€ to identify a token. If it shows any microbes, add 1 science here.',
      points: '3 VP if there is at least 1 science here.',
      description: '',
    },
    [CardName.GEOTHERMAL_NETWORK]: {description: 'Raise heat production 3 steps.'},
    [CardName.GLOBAL_AUDIT]: {
      description: 'Count crime tags, including events. Players with the fewest gain 1 TR if possible. Those with none gain 1 more TR.',
    },
    [CardName.CAVE_CITY]: {
      description: 'Raise steel production 1 step. Place a city on an unreserved space with your excavation marker, ignoring other placement rules.',
    },
    [CardName.UNDERGROUND_SMUGGLING_RING]: {description: 'Gain 1 corruption and 2 of the same standard resource.'},
    [CardName.DEEPMINING]: {description: 'Excavate a steel or titanium token anywhere. Raise production of that metal 1 step.'},
    [CardName.ORBITAL_LASER_DRILL]: {description: 'Excavate 2 underground tokens anywhere on the board.'},
    [CardName.GREY_MARKET_EXPLOITATION]: {
      action: 'Action: Pay 1 M€ for 1 standard resource or 1 corruption for 3 of the same standard resource.',
      description: '',
    },
    [CardName.FRIENDS_IN_HIGH_PLACES]: {effect: 'Effect: Pay 1 M€ less for each card you play.', description: 'Gain 1 corruption.'},
    [CardName.MICROGRAVIMETRY]: {action: 'Action: Pay 2 energy to identify 3 tokens, then claim 1 of them.'},
    [CardName.STEM_FIELD_SUBSIDIES]: {
      effect: 'Effect: Add 1 data here per science tag you play, including this one.',
      action: 'Action: Spend 2 data here to identify 3 tokens and claim 1 of them.',
    },
    [CardName.TITAN_MANUFACTURING_COLONY]: {
      effect: 'Effect: Add 1 tool here per Jovian tag you play, including this one.',
      action: 'Action: Spend 1 tool here to excavate 1 underground token.',
    },
    [CardName.MINING_MARKET_INSIDER]: {
      effect: 'Effect: Add 1 data here each time any player identifies one or more tokens at once.',
      action: 'Action: Spend 4 data here to draw 1 card.',
    },
    [CardName.SERVER_SABOTAGE]: {description: 'Gain 1 corruption and draw 1 card. Remove all underground tokens.'},
    [CardName.SPACE_WARGAMES]: {
      action: 'Action: Pay 1 titanium for 2 fighters here or spend 6 here to go first next generation.',
      points: '1 VP for each of your Jovian tags.',
      description: 'Start with 4 fighters here.',
    },
    [CardName.PRIVATE_MILITARY_CONTRACTOR]: {
      effect: 'Effect: Fighters here can replace corruption only to block an opponent’s attack.',
      action: 'Action: Pay 1 titanium to add 1 fighter here.',
      description: 'Add 1 fighter here.',
    },
    [CardName.SPACE_PRIVATEERS]: {
      effect: 'Effect: Add 1 fighter per crime tag you play, including this one.',
      action: 'Action: Steal up to 1 M€ per fighter here from each opponent. Lose 1 fighter per opponent who blocks.',
      notes: {
        'DO NOT USE FOR SOLO': 'Not for solo games.',
      },
      description: '',
    },
    [CardName.PERSONAL_SPACECRUISER]: {action: 'Action: Pay 1 energy to gain 2 M€ per corruption you have.'},
    [CardName.HYPERSPACE_DRIVE_PROTOTYPE]: {
      description: 'Add 1 fighter and 1 science to your cards. If you have no card for the fighter, gain 1 titanium instead. For unplaceable science, gain 1 TR instead.',
    },
    [CardName.STAR_VEGAS]: {
      description: 'Place a city on a space reserved for another space city. Gain 2 corruption. Raise M€ production 1 step per city in play.',
    },
    [CardName.PRIVATE_RESORTS]: {description: 'Lower heat production 1 step and raise M€ production 3 steps. Gain 1 corruption.'},
    [CardName.EARTHQUAKE_MACHINE]: {
      action: 'Action: Pay 1 energy to excavate 1 token.',
      notes: {
        'Requires 2 science tags. Decrease any plant production 1 step.': 'Lower any player\'s plant production 1 step.',
      },
    },
    [CardName.MICRO_GEODESICS]: {
      action: 'Action: Spend 1 microbe from any card and discard 1 of your claimed tokens to gain 3 plants.',
      description: 'Excavate 1 token and add 1 microbe here.',
    },
    [CardName.NEUTRINOGRAPH]: {description: 'Identify 7 underground tokens and claim 3 of them.'},
    [CardName.ARTESIAN_AQUIFER]: {description: 'Excavate a token on any ocean reserve, then place an ocean there if possible.'},
    [CardName.CORPORATE_THEFT]: {
      action: 'Action: Pay 5 M€ to steal any 1 resource from an opponent. You may place a stolen card resource on a suitable card.',
      notes: {
        'DOES NOT WORK IN SOLO GAMES': 'No solo play.',
      },
      description: '',
    },
    [CardName.UNDERGROUND_RESEARCH_CENTER]: {
      description: 'Excavate 1 token. Choose any tag except Wild or Clone, then draw a card with that tag.',
    },
    [CardName.MONOPOLY]: {
      action: 'Action: Spend 1 corruption to raise any of your production tracks 1 step.',
      description: 'Steal up to 2 of one chosen standard resource from each opponent.',
    },
    [CardName.STAGED_PROTESTS]: {description: 'Gain 1 corruption. Milestones and awards cost 8 M€ more for the rest of this generation.'},
    [CardName.UNDERGROUND_HABITAT]: {description: 'Excavate 1 token, raise plant production 1 step and add 1 animal to another card.'},
    [CardName.NANOFOUNDRY]: {description: 'Lower energy production 5 steps. Draw 1 card per power tag you have, including this one.'},
    [CardName.VOLTAIC_METALLURGY]: {
      action: 'Action: Exchange steel for titanium one for one, up to 1 steel per power tag you have.',
      description: '',
    },
    [CardName.PUBLIC_SPACELINE]: {description: 'This card has 2 tags each of Earth, Jupiter, Venus and Mars.'},
    [CardName.MARTIAN_EXPRESS]: {
      effect: 'Effect: Any resource you could add to any card can go here instead and becomes a ware.',
      action: 'Action: Sell all wares here for 1 M€ each.',
      description: '',
    },
    [CardName.EXPEDITION_VEHICLES]: {effect: 'Effect: Draw 1 card when you place a tile with no neighbors on Mars or in space.'},
    [CardName.CUT_THROAT_BUDGETING]: {description: 'Raise M€, steel and energy production 1 step each.'},
    [CardName.RESEARCH_DEVELOPMENT_HUB]: {
      effect: 'Effect: At the end of production, add 1 data here per opponent with at least 7 cards in hand.',
      description: '1 VP per 3 data on this card.',
    },
    [CardName.INVESTIGATIVE_JOURNALISM]: {
      action: 'Action: Pay 5 M€ and remove 1 corruption from a more corrupt opponent. Add 1 journalism here.',
      description: 'Lower M€ production 1 step. Score 1 VP per journalism here.',
    },
    [CardName.WHALES]: {
      effect: 'Effect: If you would place an ocean when 9 are already in play, add 1 animal here.',
      description: '1 VP for each animal here.',
    },
    [CardName.GUERILLA_ECOLOGISTS]: {description: 'Spend 4 plants to place greenery, ignoring adjacency rules.'},
    [CardName.THIOLAVA_VENTS]: {
      effect: 'Effect: Add 1 microbe each time you raise heat production, including now.',
      description: 'Raise heat production 2 steps. Score 1 VP per 3 microbes here.',
    },
    [CardName.RACKETEERING]: {description: 'Raise M€ production 1 step per crime tag you have, including events and this card.'},
    [CardName.GAS_TRUST]: {description: 'Gain 1 corruption and 3 heat per crime tag you have, including events and this card.'},
    [CardName.BIOBATTERIES]: {
      description: 'Raise energy production 1 step. Gain 1 energy per microbe tag and add 1 microbe to another card per power tag. Count your tags, including these.',
    },
    [CardName.EXPORT_CONVOY]: {description: 'Pay 4 plants or spend 3 microbes or 2 animals from your cards. Gain 20 M€ and 1 corruption.'},
    [CardName.EXPLOITATION_OF_VENUS]: {effect: 'Effect: Any player who raises Venus gains 2 M€ per step.'},
    [CardName.DEEP_FOUNDATIONS]: {
      action: 'Action: Pay 20 M€ (steel allowed). Choose a legal city site on Mars. Excavate there if possible, then place the city.',
    },
    [CardName.HENKEI_GENETICS]: {
      action: 'Action: Pay 1 corruption to add 3 microbes each to up to 2 cards.',
      points: '1 VP for every 3 microbes here.',
      description: 'Start with 47 M€ and 1 corruption. First action: draw 2 microbe cards.',
    },
    [CardName.TUNNELING_OPERATION]: {description: 'Identify 1 token, then excavate 2. Raise steel production 2 steps.'},
    [CardName.GEOLOGICAL_EXPERTISE]: {description: 'Identify 4 tokens and claim 1 of them. Draw 2 science cards.'},
    [CardName.UNDERGROUND_SETTLEMENT]: {description: 'Place a city. Identify all adjacent underground tokens and claim 1 of them.'},
    [CardName.CENTRAL_RESERVOIR]: {description: 'Place an ocean outside the ocean reserves. Identify all adjacent tokens and claim 2 of them.'},
    [CardName.PROSPECTING]: {description: 'Pay 4 M€. Add a colony tile of your choice and place a colony on it.'},
    [CardName.CLOUD_VORTEX_OUTPOST]: {action: 'Action: Move 1 floater from this card to another card.'},
  },
  deltaProject: {
    [CardName.DELTA_SURGE]: {effect: 'Effect: When moving several steps on the Delta track, take each step’s reward. The 2 VP step is exempt.'},
    [CardName.DEVELOPMENT_MANAGER]: {
      notes: {
        'Effect: Each time you increase a production 2 or more steps, gain 2 M€.': 'Effect: Gain 2 M€ when you raise a production at least 2 steps at once.',
        'Effect: Each time you advance 2 or more steps on the Delta Project track, gain 2 M€.': 'Effect: Gain 2 M€ when you advance at least 2 steps at once on the Delta track.',
      },
    },
    [CardName.DUTCH_MOUNTAINS]: {
      action: 'Action: Spend 3 energy for the reward of your current or any earlier Delta step, except Jovian and VP steps.',
      description: '',
    },
    [CardName.LITTLE_DUTCH_BOY]: {
      notes: {
        'Action: Spend 1 steel from this card to block another player\'s Delta Project marker from advancing for the rest of this generation.': 'Action: Spend 1 steel here to stop an opponent advancing on the Delta track for the rest of this generation.',
      },
      description: '',
    },
    [CardName.SOCIAL_HEATING]: {effect: 'Effect: Gain 1 heat for each step any player takes on the Delta track.', description: ''},
    [CardName.DELTA_PROJECT]: {
      action: 'Action: Spend 1 energy per step on the Delta track. You need all tags up to the new level. Wild tags can fill gaps. Gain the resources shown at your new position.',
    },
  },
  sillyfication: {
    [CardName.DEAD_DROP]: {
      description: 'Discard 1 card, then draw 1 card or gain 5 M€. Discard this event instead of keeping it in your event pile.',
    },
    [CardName.ORBITAL_SEED_DISPERSAL]: {
      description: 'Raise plant production 1 step. Gain 1 plant per 2 space tags you have, including this one.',
    },
    [CardName.THERMAL_FORESTS]: {
      description: 'Requires 2 adjacent greeneries. Raise heat production 2 steps and plant production 1 step. Gain 3 heat.',
    },
    [CardName.FUNGAL_FRENZY]: {
      action: 'Action: Add 1 microbe here or spend 2 here to raise plant production 2 steps.',
      description: 'Add 1 microbe here per microbe tag you have, including this one.',
    },
    [CardName.VENUSIAN_BEES]: {
      description: 'Raise plant production 1 step for each pair of 1 plant and 1 microbe tag you have, including these.',
    },
    [CardName.NEPTUNE_RESEARCH_VESSEL]: {description: ''},
    [CardName.ROUNDING_ERROR]: {effect: 'Effect: Pay 1 M€ less for cards with an odd base cost.', description: ''},
    [CardName.SCAFFOLDING_FOREVER]: {description: 'Raise steel production 1 step per 3 building tags you have, including this one.'},
    [CardName.MINERAL_FABRICATORS]: {description: 'Lower energy production 1 step. Raise steel and titanium production 1 step each.'},
    [CardName.GLOBAL_ENERGY_INFRASTRUCTURE]: {
      effect: 'Effect: Raise energy production 1 step per power tag you play, including this one.',
      description: 'Raise energy production 3 steps.',
    },
    [CardName.SWAPEROO]: {description: 'Give any player steel and take an equal amount of their titanium.'},
    [CardName.SWITCHAROO]: {description: 'Give any player steel and take an equal amount of their plants.'},
    [CardName.HORSES]: {
      action: 'Action: Add 3 animals here.',
      description: 'Lower your plant production 1 step and any player’s 1 step. Score 1 VP per 2 animals here.',
    },
    [CardName.CHIP_FABRICATION_PLANT]: {action: 'Action: Exchange any amount of energy for the same amount of steel.', description: ''},
    [CardName.URANUS_SEA_CREATURES]: {
      effect: 'Effect: Add 1 animal here whenever any player plays a Jovian tag, including this one.',
      description: '',
    },
    [CardName.ROBINITTA]: {effect: 'Effect: When you play a tagless card, including this one, raise one of your lowest productions 1 step.'},
    [CardName.VITOR_VITALIS]: {
      effect: 'Effect: Gain 1 M€ per card you play with a VP icon worth 0 or more, including this one.',
      description: '',
    },
    [CardName.OUTPOST_ON_EUROPA]: {
      description: 'Choose one of your played cards. Add 1 microbe to it per Jovian tag in play, including this one.',
    },
    [CardName.NECROTIC_BLOOM]: {
      effect: 'Effect: Add 1 microbe here whenever anyone plays a plant or microbe tag, including this one.',
      action: 'Action: Spend 3 microbes here to raise plant production 1 step.',
      points: '1 VP per 3 microbes.',
    },
    [CardName.NEPOTISM]: {description: 'Your delegate pool increases from 7 to 9 for the rest of the game.'},
    [CardName.ROTATING_HANDS]: {description: 'Each player chooses a card in hand, then passes it to the next player.'},
    [CardName.EVERGREEN_FOREST]: {
      notes: {
        'Effect: When you place a greenery tile, add 1 seed to this card.': 'Effect: Add 1 seed here each time you place greenery.',
        'Effect: At production, convert each seed on this card into 1 card.': 'Effect: During production, spend all seeds here to draw 1 card per seed.',
      },
      description: '',
    },
    [CardName.IDEA_BUDGETING]: {description: 'Raise M€ production 5 steps. Keep at most 1 card in your next research phase.'},
    [CardName.SLUMS]: {description: 'Lower M€ and energy production 1 step each. Place a city next to another city.'},
    [CardName.STARTING_TOWN]: {
      description: 'You must have no cities. Lower energy production 1 step and raise M€ production 3 steps. Place a city.',
    },
    [CardName.LONELY_TOWN]: {
      description: 'Lower energy production 1 step and raise M€ production 3 steps. Place a city with 2 empty spaces or the map edge in every direction.',
    },
    [CardName.MOON_COW]: {
      effect: 'Effect: Add 1 animal here whenever anyone places a tile on the Moon.',
      description: 'Add 1 animal here when played.',
    },
    [CardName.UNDERGROUND_WORMS]: {
      effect: 'Effect: Add 1 microbe here each time you excavate.',
      action: 'Action: Spend 2 microbes here to excavate 1 space.',
      description: '',
    },
    [CardName.VENUPHILE]: {effect: 'Effect: Save 1 M€ per 2 Venus tags you have when playing a Venus tag, up to 5 M€.'},
    [CardName.AMPHIBIANS]: {description: ''},
    [CardName.COLD_BLOODED]: {description: ''},
    [CardName.SPACE_OFFICE]: {
      description: 'Each time you play a Space tag, including this one, add 1 fighter here or spend 2 here to draw 2 cards.',
    },
    [CardName.PLANT_EATER]: {action: 'Action: Sell any number of plants for 3 M€ each.', description: ''},
    [CardName.SMELTING_PODS]: {
      effect: 'Effect: When you play a building tag, including this one, you may pay 4 steel to raise heat production 2 steps.',
    },
    [CardName.MANUWHACK]: {description: ''},
    [CardName.CATS]: {
      effect: 'Effect: When anyone places a city, take 1 animal from their card and add it here. If they have none, add 1 here anyway.',
      description: 'Add 1 animal here when played.',
    },
    [CardName.SHARED_KNOWLEDGE]: {description: ''},
    [CardName.ANIMAL_SHELTER]: {description: 'With 4 or more cities on Mars, add 1 animal to one of your cards per 2 such cities.'},
    [CardName.GAMBLING_PROBLEM]: {
      notes: {
        'Reveal and discard the top 2 cards of the deck. This card gains every tag of those 2 cards, combined.': 'Reveal and discard the top 2 cards. This card gains all their tags.',
      },
    },
    [CardName.INSURANCE]: {effect: 'Effect: Raise M€ production 1 step for each TR short of 20.', description: ''},
    [CardName.MULLIGENS]: {
      notes: {
        'Each player may discard any number of cards, up to the generation number, and draw that many cards.': 'Each player may discard up to the generation number in cards and draw that many.',
      },
    },
    [CardName.BALANCE]: {description: 'Gain 1 TR. Everyone draws or discards to exactly 10 cards in hand.'},
    [CardName.MARKET_CRASH]: {description: 'Everyone loses 2 TR and lowers M€ production 3 steps. You gain 8 M€.'},
  },
  corporateBetterments: {
    [CardName.ARCHITECTURAL_CONTRACTS]: {
      notes: {
        'Effect: Cards with a city tag cost 3 M€ less.': 'Effect: Pay 3 M€ less for cards with a city tag.',
        'Effect: The City standard project costs 3 M€ less.': 'Effect: Pay 3 M€ less for the City standard project.',
      },
      description: '',
    },
    [CardName.MARTIAN_SAFARI]: {
      effect: 'Effect: Raise M€ production 1 step whenever anyone plays an animal tag, including this one.',
      description: '',
    },
    [CardName.SLOW_GROWTH_PLANTATION]: {
      action: 'Action: Add 1 microbe here or spend 5 here to place greenery.',
      description: 'Start with 3 microbes here.',
    },
    [CardName.UNDERWATER_OUTPOST]: {description: ''},
    [CardName.WEATHER_CONTROL_CB]: {description: 'Gain 2 M€ per tile you own on Mars. Opponents gain 1 M€ per tile they own on Mars.'},
    [CardName.JOVIAN_BELT_MINING_OPERATIONS]: {description: 'Raise titanium production 2 steps. Each opponent raises theirs 1 step.'},
    [CardName.GREENERY_EMBELLISHMENT]: {description: 'Raise M€ production 2 steps per city next to at least one greenery. Count each city once.'},
    [CardName.VENUSIAN_COLLABORATION]: {description: 'Add 3 floaters to any one card.'},
    [CardName.BIOMASS_REACTOR]: {
      action: 'Action: Lower energy production 1 step to raise plant production 1 step.',
      description: 'Raise energy production 4 steps.',
    },
    [CardName.GREAT_OCEAN_LABORATORY]: {
      effect: 'Effect: Raise M€ production 1 step per microbe tag you play, including this one.',
      description: '',
    },
    [CardName.MARTIAN_HOTELS]: {
      description: 'Gain 5 M€ per 2 building tags you have, including this one. Opponents gain 1 M€ per building tag they have.',
    },
    [CardName.ROOFTOP_GARDENS]: {description: ''},
    [CardName.GREEN_AREAS_INTEGRATION]: {description: 'Up to 5 times, spend 3 plants to gain 1 TR.'},
    [CardName.LUNAR_MANTLE_EXCAVATION]: {
      action: 'Action: Exchange any amount of energy for the same amount of steel.',
      description: 'Raise energy production 1 step.',
    },
    [CardName.MICROBE_COLTURES]: {
      action: 'Action: Add microbes to any card. Pay 1 heat for 1 microbe or 5 heat for 2.',
      points: '1 VP for every 3 microbes here.',
      description: '',
    },
    [CardName.WILD_BOARS]: {action: 'Action: Remove 1 plant from an opponent to add 1 animal here.', description: ''},
    [CardName.IO_THERMALIZATION]: {
      action: 'Action: Spend 1 titanium to raise heat production 1 step or lower heat production 2 steps to gain 1 TR.',
    },
    [CardName.VENUSIAN_TRANSPORTS]: {description: ''},
    [CardName.SEED_SHARING]: {description: 'Someone must produce plants. Raise your plant production 2 steps. Everyone gains 2 plants.'},
    [CardName.NUKE_AN_ASTEROID]: {
      notes: {
        'distributed among any number of other players': 'Divide 5 titanium among opponents.',
      },
    },
    [CardName.ADVANCED_SCHOOLS]: {
      description: 'Gain 3 M€ per science tag you have, including this one. Opponents gain 1 M€ per science tag they have.',
    },
    [CardName.VENUSIAN_HEAT_EXCHANGERS]: {
      action: 'Action: Lower heat production 2 steps for 1 TR, or spend 2 floaters from any card to raise heat production 2 steps.',
      description: '',
    },
    [CardName.VENUSIAN_FLUCTUATING_PLANTS]: {
      action: 'Action: Add 1 floater to any card, or pay 3 plants to add 2 instead.',
      points: '1 VP for every 2 floaters here.',
      description: '',
    },
    [CardName.TWIN_PLANET_COMMERCE_NETWORK]: {description: 'Gain 1 TR per city outside Mars. Add 3 floaters to any card.'},
    [CardName.MARTIAN_SAMPLES]: {
      notes: {
        'Place your markers on 3 non-reserved areas. Only you may place tiles there.': 'Mark 3 unreserved spaces. Only you can place tiles there.',
      },
      effect: 'Effect: Gain 2 M€ when you place a tile on one of these spaces.',
      description: '',
    },
    [CardName.ENERGETIC_INFRASTRUCTURES]: {
      description: 'Gain 5 M€ per power tag you have, including this one. Opponents gain 2 M€ per power tag they have.',
    },
    [CardName.BASE_ON_TITAN]: {description: ''},
    [CardName.VENUSIAN_ECOLOGY]: {description: ''},
    [CardName.AITKEN_DRILLING_OPERATIONS]: {
      action: 'Action: Exchange any amount of steel for the same amount of titanium.',
      description: 'Raise steel production 3 steps.',
    },
    [CardName.MARTIAN_LIZARDS]: {
      action: 'Action: Add 1 animal here for 1 heat or 2 animals for 6 heat.',
      points: '1 VP for every 2 animals here.',
      description: '',
    },
  },
  idesOfMars: {
    [CardName.FLYING_GARDEN]: {
      description: 'Place greenery next to an off-world city. No oxygen increase. You get 1 VP and the city owner gets 1 VP.',
    },
    [CardName.BUDGET_RESTRICTIONS]: {description: 'Raise M€ production 3 steps. You may buy at most 3 cards each research phase.'},
    [CardName.PATENT_THEFT]: {
      action: 'Action: Use an action on an opponent’s active card and add 1 loot here.',
      points: '−1 VP per 2 loot here.',
      description: '',
    },
    [CardName.MUSEUM_OF_TERRAFORMATION]: {description: 'Gain 1 TR for each completed global parameter. Include Venus if in play.'},
    [CardName.BUDGET_MANAGEMENT]: {
      action: 'Action: With 1–3 cards in hand, add 1 budget here. With none, add 2.',
      points: '1 VP per 2 budget resources here.',
    },
    [CardName.COLLABORATION_CROSS_COMPANIES]: {
      action: 'Action: Give an opponent 6 M€, 3 plants or 6 heat.',
      effect: 'Effect: Gain 1 TR if that opponent raises their TR this generation.',
      description: '',
    },
    [CardName.THREE_PLANETS_SYSTEM]: {description: 'Raise Venus and plant production 1 step each.'},
    [CardName.INSECT_POLLINATORS]: {effect: 'Effect: Pay 1 plant less to place greenery next to your own greenery.', description: ''},
    [CardName.SMALL_DEPOSIT]: {description: 'Action: Spend 2 ore here for 2 steel or 2 titanium.'},
    [CardName.INVESTMENT_INSURANCE]: {
      effect: 'Effect: During production, raise M€ production 1 step if you did not raise it last generation.',
      description: 'Lower your M€ production 1 step.',
    },
    [CardName.COLONY_SCRAPPING]: {description: 'Remove 1 of your colonies to gain 12 M€.'},
    [CardName.PUBLIC_RELATIONS]: {effect: 'Effect: Ignore negative VP on your cards.', description: 'Lower your M€ production 1 step.'},
    [CardName.APPLIED_RESEARCH]: {effect: 'Effect: Draw 1 card per standard project you use, except Sell Patents.', description: ''},
    [CardName.MARTIAN_INFRASTRUCTURES]: {effect: 'Effect: Pay 2 M€ less for cards and standard projects that place tiles on Mars.'},
    [CardName.HIDDEN_CITY]: {
      effect: 'Effect: After final greenery placement, place a city on Mars. If no space is free, place it outside the map.',
      description: 'Lower energy production 1 step and raise M€ production 2 steps.',
    },
    [CardName.INVAK_CITY]: {
      effect: 'Effect: Replace your greenery with Invak City. It counts as both a city and greenery. Adjacency bonus 2 M€.',
      description: 'Lower energy production 1 step and raise M€ production 3 steps.',
    },
    [CardName.GALILEIAN_TOURISM]: {description: 'Raise your M€ production 1 step.'},
    [CardName.TROGLOBITES]: {description: ''},
    [CardName.FREE_CITY]: {description: 'Place an unmarked city on an unreserved space. Nobody owns it for scoring or effects.'},
    [CardName.AMPHIBIANS_IOM]: {description: ''},
    [CardName.VENUSIAN_GROUND_LABORATORY]: {
      action: 'Action: For each 1 M€ and 1 steel you spend, gain 1 titanium.',
      description: 'Raise your M€ production 1 step.',
    },
    [CardName.DARK_VEGETATION]: {
      description: 'Raise heat and plant production 1 step each. With at least 3 plant tags, raise only plant production 2 steps instead.',
    },
    [CardName.MARTIAN_STOCK_EXCHANGE]: {
      effect: 'Effect: Whenever anyone plays an event, you may move any colony track up or down 1 step.',
      description: 'Raise M€ production 3 steps.',
    },
    [CardName.FLOATING_RIG]: {
      action: 'Action: Pay 1 steel to add 1 floater here.',
      points: '1 VP per pair of floaters here.',
      description: 'Raise energy production 1 step.',
    },
    [CardName.GREAT_LEAP_FORWARD]: {description: 'As Chairman, raise temperature and oxygen 1 step each. Place 1 ocean.'},
    [CardName.WATER_CLEANING_BACTERIA]: {
      effect: 'Effect: Add 3 microbes here whenever anyone places an ocean.',
      action: 'Action: Spend 8 microbes here to place an ocean.',
      description: 'Raise energy production 1 step.',
    },
    [CardName.OVERCONSUMPTION_BENEFITS]: {description: 'Raise heat production 1 step per city on Mars.'},
    [CardName.IN_VIVO_TESTING]: {description: 'Remove 3 microbes or 5 plants from one player.'},
    [CardName.WATER_RETAINERS]: {
      notes: {
        'Effect: Cards and actions that place a greenery tile cost 2 M€ less.': 'Effect: Save 2 M€ on cards and actions that place greenery.',
        'Effect: Cards and actions that place an ocean tile cost 3 M€ less.': 'Effect: Save 3 M€ on cards and actions that place an ocean.',
      },
    },
    [CardName.SLUM]: {description: 'At most 4 cities on Mars. Lower energy production 1 step, raise M€ production 1 step and place a city.'},
    [CardName.BLUE_MARS]: {effect: 'Effect: Whenever you would place an ocean, gain 1 TR instead.', description: ''},
    [CardName.MINING_THE_BELT]: {
      description: 'Discard 1 card. Its building tag raises steel production 1 step. Its space tag raises titanium production 1 step.',
    },
    [CardName.NATURAL_GROWTH_CATALYST]: {description: 'Place 2 greeneries and raise oxygen as usual.'},
    [CardName.PLEISTOCENE_MEGAFAUNA]: {
      action: 'Action: Add 1 animal here.',
      points: '1 VP per animal here.',
      description: 'Lower your plant production and one opponent’s 1 step each.',
    },
    [CardName.REPTILES]: {description: ''},
    [CardName.OBJECTIVE_MARS]: {action: 'Action: Lower M€ production 5 steps to add 1 budget here.', points: '1 VP per budget here.'},
    [CardName.GALILEO_INSTITUTE]: {effect: 'Effect: Your Jovian tags also count as science tags. The reverse does not apply.', description: ''},
    [CardName.UNIVERSAL_FIGHTERS]: {
      action: 'Action: Remove 1 floater or fighter anywhere. Add 1 floater or fighter to any card.',
      points: '1 VP per 2 fighters here.',
    },
  },
  robAntilles: {
    [CardName.SUBURBS]: {
      notes: {
        'Place the Suburbs tile on top of one of your greenery tiles. It counts as a city. Adjacency bonus: 1 M€.': 'Cover one of your greeneries with Suburbs. It counts as a city.',
      },
      description: 'Raise M€ production 3 steps. Anyone placing a tile next to Suburbs gains 1 M€.',
    },
    [CardName.HARBOR_BOREALIS]: {
      notes: {
        'Place over an ocean tile adjacent to at least one city. Increase your M€ production 1 step for each ocean adjacent to this tile. Adjacency bonus: 1 steel.': 'Cover an ocean next to a city. Raise M€ production 1 step per adjacent ocean. Adjacency bonus 1 steel.',
      },
      description: '',
    },
    [CardName.INDUSTRIAL_METROPOLIS]: {
      notes: {
        'Place on top of one of your cities. Adjacency bonus: 1 steel.': 'Cover one of your cities. Adjacency bonus 1 steel.',
      },
      description: 'Lower energy production 1 step and raise steel production 1 step.',
    },
    [CardName.ORC_TURBINES]: {
      action: 'Action: Trade 2 heat for 1 energy up to 5 times.',
      effect: 'Effect: Instead of lowering energy production, you may lower heat production 2 steps.',
    },
    [CardName.CACTI]: {description: 'Raise plant production 1 step.'},
    [CardName.ALIEN_REACTOR_ATIVATION]: {description: 'Raise temperature or oxygen 1 step and gain 1 extra TR.'},
    [CardName.MOBILE_BIOLOGICAL_DOME]: {
      effect: 'Effect: Add 1 seed each production. At 3, spend them to replace the dome with greenery. Move the dome to an empty adjacent space or remove it if none is free.',
      description: 'Place the dome. Its adjacency bonus is 1 plant.',
    },
    [CardName.GREENHOUSE_LIGHTS]: {action: 'Action: Lower energy production 1 step to raise plant production 1 step.', description: ''},
    [CardName.CORRUPTED_DELEGATE]: {description: 'Take 3 more actions this turn.'},
    [CardName.UTOPIA_PLANITIA_SPACEPORT]: {
      effect: 'Effect: You may store one Space event here when played.',
      action: 'Action: Replay it for 8 M€ less. Gain 1 TR per VP on it, then remove it from play.',
      description: '',
    },
    [CardName.WEATHER_CONTROL_TOWER]: {description: ''},
    [CardName.CLOUD_CITY_RA]: {
      action: 'Action: Add up to 2 floaters to any cards.',
      points: '1 VP per card you own with a floater.',
      description: 'Place a city on its reserved space.',
    },
    [CardName.DOGS_IN_SPACE]: {
      effect: 'Effect: Add 1 animal here per Space tag you play, including this one.',
      points: '1 VP for every 2 animals here.',
    },
    [CardName.TROPOSPHERIC_CITY]: {description: 'Place this city on its Venus reserve.'},
    [CardName.TERRAFORMING_BUREAU_RESTRUCTURING]: {
      notes: {
        'Every opponent marks 2 active cards of your choice as used.': 'For each opponent, choose 2 of their active cards to mark as used.',
      },
      description: '',
    },
    [CardName.ROOFTOP_GARDENS_OF_NOCTIS]: {points: '1 VP per city you own on Mars.'},
    [CardName.GREAT_FACE_OF_CYDONIA]: {
      effect: 'Effect: Draw 1 extra card in research. In the first draft round, you may keep up to 2 cards.',
      description: '',
    },
    [CardName.MAUSOLEUM_AT_HELLAS]: {action: 'Action: Discard 1 card from hand to add 1 relic here.', points: '1 VP per relic here.'},
    [CardName.TEMPLE_OF_GAIA_AT_ELYSIUM]: {
      points: '1 VP per 3 greeneries you own.',
      description: 'Raise plant production 1 step per greenery you own.',
    },
    [CardName.BIOREACTORS_RA]: {effect: 'Effect: Whenever you add a microbe to any card, add 1 more.', description: ''},
    [CardName.CLONATION]: {description: 'Add 1 animal to each of your cards that already has an animal.'},
    [CardName.MUSK_AWARDS]: {description: 'Raise M€ production 1 step per science tag you have.'},
    [CardName.MONUMENT_TO_MARS]: {points: '1 VP per 2 of your Earth tags.'},
    [CardName.ORGANIC_WASTE_RECYCLING]: {
      action: 'Action: Place a microbe or plant card here or choose one already here. Add 1 resource to it per city you own.',
      notes: {
        'EFFECT: A CARD HERE MAY BE PLAYED AS IF FROM HAND WITH ITS COST REDUCED BY THE NUMBER OF RESOURCES ON IT.': 'Effect: You may play it as if from hand for 1 M€ less per resource on it.',
      },
      points: '1 VP per 2 of your microbe tags.',
    },
    [CardName.SMES_TECHNOLOGY]: {
      notes: {
        'During production, you may keep up to 3 energy resources instead of converting them to heat.': 'During production, you may keep up to 3 energy instead of converting it to heat.',
      },
      description: '',
    },
    [CardName.GREAT_MARTIAN_ARCHIVES]: {description: 'This card counts as having every tag.'},
    [CardName.MICROBIOTIC_OCEANIC_FAUNA]: {description: ''},
    [CardName.PREHISTORIC_BEASTS]: {
      action: 'Action: Spend 2 plants to add 1 animal here.',
      points: '1 VP per animal here.',
      description: 'Raise M€ production 2 steps.',
    },
    [CardName.MARTIAN_COMMERCIAL_SEAFLEET]: {
      notes: {
        'Spend 1 steel to gain 2 M€ for each city connected to at least one other city via a chain of adjacent ocean tiles.': 'Pay 1 steel. Gain 2 M€ per city linked to another city by a chain of adjacent oceans.',
      },
      description: '',
    },
    [CardName.DATA_LIBRARY]: {effect: 'Effect: At 2 data here, spend both to draw 1 card.'},
    [CardName.MINERAL_DEPOT]: {
      notes: {
        'Exchange any number of steel and titanium resources for 2 M€ and 3 M€ each, and vice versa.': 'Buy or sell any amount of steel at 2 M€ each and titanium at 3 M€ each.',
      },
    },
    [CardName.HEAVY_MACHINERY]: {
      action: 'Action: Pay 11 M€ to raise titanium production 1 step.',
      notes: {
        'Actions that let you place a City tile or a Special tile cost 1 M€ less.': 'Pay 1 M€ less for actions that place a city or special tile.',
      },
      description: '',
    },
    [CardName.SEDIMENTARY_ROCKS]: {
      notes: {
        'Place the Special Sediment tile. You can place a City tile over this tile, ignoring the normal placement rules. Get 3 M€ when you place a City tile above Sediment. Adjacency bonus: 1 titanium.': 'Place Sediment. You may cover it with a city regardless of placement rules and gain 3 M€ when you do. Adjacency bonus 1 titanium.',
      },
      description: 'At most 3 cities on Mars.',
    },
    [CardName.ORBITAL_BIOLOGICAL_LABORATORY]: {action: 'Action: Add 2 microbes here or spend 1 here for 3 M€.'},
    [CardName.ALGORITHMIC_TRADING]: {action: 'Action: Pay 8 M€ to raise M€ production 2 steps.', description: 'Raise your M€ production 1 step.'},
    [CardName.ECOPLANTS]: {
      notes: {
        'Effect: Your Greenery tiles cost 1 plant less.': 'Effect: Greenery costs you 1 plant less.',
        'Effect: Cards and standard projects that place a Greenery tile cost 2 M€ less.': 'Effect: Save 2 M€ on cards and standard projects that place greenery.',
      },
      description: '',
    },
    [CardName.MINING_OUTPOST]: {description: 'Lower energy production 1 step and raise titanium production 1 step. Place a city.'},
    [CardName.INTERPLANETARY_CRUISE]: {description: 'Raise titanium production 2 steps.'},
    [CardName.MOON_MINERAL_METROPOLIS]: {description: 'Raise steel production 4 steps. Place a lunar habitat and raise the habitat rate 1 step.'},
    [CardName.ELECTORAL_CAMPAIGN]: {description: 'Everyone gains 1 TR. You gain 7 M€.'},
  },
  venusPhase2: {
    [CardName.ATMO_SEQUESTER]: {action: 'Action: Pay 4 energy to raise Venus 1 step and add 1 floater to any card.'},
    [CardName.SOLAR_WIND_TRAP]: {action: 'Action: Add 2 ore here or spend 3 here to raise Venus 1 step.'},
    [CardName.VENUSIAN_INFRASTRUCTURES]: {
      notes: {
        'Requires Venus 12% or more. Action: spend 1 ore resource from anywhere to add 2 floaters to this card.': 'Action: Spend 1 ore from anywhere to add 2 floaters here.',
      },
      points: '1 VP for every 2 floaters here.',
    },
    [CardName.IMPROVED_FLOATING_SYSTEMS]: {description: ''},
    [CardName.NEGATIVE_MASS_FLUIDS]: {
      effect: 'Effect: Each floater spent on a Venus standard project is worth 1 M€ more.',
      description: 'You must own a Venus habitat.',
    },
    [CardName.TRANSMISSION_TOWERS]: {description: 'Lower your M€ production 1 step.'},
    [CardName.HEAT_TRAPPERS_NETWORK]: {action: 'Action: Pay 2 heat to gain 1 M€ per Gas Mine you own on Venus.'},
    [CardName.DYSON_HARROP_SATELLITE]: {description: 'Raise energy production 3 steps.'},
    [CardName.COOLING_PILLARS]: {description: 'Place a Floating Array on Venus. Raise Venus and energy production 1 step each.'},
    [CardName.IONIC_THRUSTERS_SUPPORT]: {description: 'Choose one opponent. Raise M€ production 1 step per 2 floaters they own.'},
    [CardName.MENAGERIE]: {
      notes: {
        'Increase your M€ production and add 1 animal to any card for each greenery tile adjacent to Menagerie. Adjacency bonus: 1 animal to any card.': 'Per greenery next to the Menagerie, raise M€ production 1 step and add 1 animal to any card. Adjacency bonus 1 animal on any card.',
      },
      description: '',
    },
    [CardName.OUTSKIRTS]: {
      description: 'Place a city next to another city. Lower that city owner’s energy production 1 step and raise your M€ production 2 steps.',
    },
    [CardName.ARGON_MINE]: {description: 'Place a Gas Mine on Venus. Raise Venus and heat production 1 step each and M€ production 2 steps.'},
    [CardName.NEW_ALEXANDRIA]: {
      description: 'Lower energy production 1 step and raise M€ production 3 steps. Place a Venus habitat and raise Venus 1 step.',
    },
    [CardName.SURVEYORS_TEAM]: {action: 'Action: Reveal the top card. Keep it if it has a planetary tag. Otherwise, discard it.'},
    [CardName.VENUS_AIRCRAFT_HAVEN]: {
      action: 'Action: Add 1 floater here or spend 3 here to raise Venus 1 step.',
      points: '1 VP per 3 floaters here.',
      description: 'Start with 2 floaters here.',
    },
    [CardName.XENON_MINE]: {description: 'Place a Gas Mine and raise Venus 1 step. Raise heat production 3 steps and M€ production 2 steps.'},
    [CardName.RADON_MINE]: {description: 'Place a Gas Mine and raise Venus 1 step. Raise heat and M€ production 2 steps each.'},
    [CardName.KRYPTON_MINE]: {
      description: 'Place a Gas Mine and raise Venus 1 step. Raise energy production 1 step and both heat and M€ production 2 steps.',
    },
    [CardName.NEW_ATHENS]: {description: 'Add 1 science to any card and 2 floaters to any card. Place a Venus habitat and raise Venus 1 step.'},
    [CardName.ALPHA_REGIO_INCUBATORS]: {
      effect: 'Effect: Add 1 microbe here per Venus tag you play, including this one.',
      points: '1 VP per 4 microbes here.',
      description: 'Place a Floating Array and raise Venus 1 step.',
    },
    [CardName.NEW_ROME]: {description: 'Place a Venus habitat and raise Venus 1 step.'},
    [CardName.VENUS_TRADESHIP]: {
      notes: {
        'Costs 2 M€ per X. Choose X cards that collect floaters and add 1 floater to each.': 'Choose cards that collect floaters. Pay 2 M€ per card to add 1 floater to each.',
      },
    },
    [CardName.VENUSIAN_WANDERER]: {description: ''},
    [CardName.APHRODITE_SHUTTLE_BASE]: {
      description: 'Place a Floating Array and raise Venus 1 step. Add 3 floaters to one card with a Jovian tag.',
    },
    [CardName.ISHTAR_ENERGY_NETWORK]: {description: 'Place a Floating Array and raise Venus 1 step. Add 1 floater to any card.'},
    [CardName.NEW_BABYLON]: {description: 'Raise plant production 2 steps. Place a Venus habitat and raise Venus 1 step.'},
  },
  highOrbit: {
    [CardName.ORBITAL_HEADQUARTERS]: {
      notes: {
        'EFFECT: Whenever you play a card with a tag matching one of your corporation\'s tags, gain 1 M€.': 'Effect: Gain 1 M€ when a card you play shares a tag with your corporation.',
      },
    },
    [CardName.OBSERVATORY]: {action: 'Action: Discard 1 card from hand to add 1 data here.', points: '1 VP per 3 data on this card.'},
    [CardName.AUTO_FACTORY]: {action: 'Action: Add 1 ore here or spend 1 here for 1 titanium or 2 steel.'},
    [CardName.ASTEROID_MINE]: {action: 'Action: Add 2 ore to one of your Infrastructure cards or spend 2 ore here for 1 energy and 1 heat.'},
    [CardName.FREIGHTER]: {
      notes: {
        'Action: Lower any colony tile track 1 step. If this card has no ore on it, add 1 ore to it.': 'Action: Lower any colony track 1 step. If this card has no ore, add 1 here.',
        'Action: Remove 1 ore from this card to raise any colony tile track 1 step.': 'Action: Spend 1 ore here to raise any colony track 1 step.',
      },
    },
    [CardName.ORBITAL_SHIPYARD]: {effect: 'Effect: Gain 2 M€ per Infrastructure card you play, including this one.'},
    [CardName.SCIENCE_FACILITY]: {
      notes: {
        'Action: Spend 1 energy and 1 titanium to add 1 science resource to this card.': 'Action: Spend 1 energy and 1 titanium to add 1 science here.',
        'Action: Spend 1 science resource here to look at the top 4 cards of the deck, keep 1, and discard the rest.': 'Action: Spend 1 science here to look at the top 4 cards. Keep 1 and discard the rest.',
      },
    },
    [CardName.PROBE]: {
      action: 'Action: Pay 1 M€ to reveal the top card. If it has a science tag, add 1 data here.',
      points: '1 VP per data here.',
    },
  },
  solaris: {
    [CardName.ANTI_FRAUD_INVESTIGATION]: {
      notes: {
        'For the rest of this generation, no player may remove resources from any card.': 'No one may remove resources from cards this generation.',
      },
      description: '',
    },
    [CardName.ACE_VETERAN_SQUAD]: {
      action: 'Action: Add 1 fighter here, or 2 with 5+ Space tags.',
      points: 'Increase titanium production by 1 on play. 1 VP per 2 fighters here.',
    },
    [CardName.GALAXY_DEFENDERS]: {
      effect: 'Effect: When you play a Jovian card, including this one, gain 1 M€ and add 1 fighter here.',
      points: '1 VP per fighter here.',
    },
    [CardName.MOTHERSHIP]: {
      action: 'Action: Pay 1 energy to put 1 fighter on each of up to 2 of your fighter cards. You may choose this one.',
      points: '1 VP per 3 fighters here.',
      description: '',
    },
    [CardName.HYPERSONIC_FIGHTERS]: {
      action: 'Action: Add 1 fighter here for 1 M€, 2 for 1 steel or 3 for 1 titanium.',
      points: '1 VP per 3 fighters.',
      description: '',
    },
    [CardName.SHIELDING_DRONES]: {
      effect: 'Effect: When you play a Space, Building or Science card, including this one, add 1 fighter here.',
      points: '1 VP per 5 fighters here.',
    },
    [CardName.SIDERALIS]: {
      points: '1 VP per lunar habitat you own.',
      description: 'Raise titanium production 1 and M€ production 4. Place a lunar habitat and raise the habitat rate 1 step.',
    },
    [CardName.STELLATRON]: {points: '3 VP per Galactic tag you have.', description: ''},
    [CardName.BIONIC_AUGMENTATIONS]: {effect: 'Effect: Science tag requirements are 2 lower for you.', description: ''},
    [CardName.SYNTHETIC_BRAIN_CELLS]: {
      action: 'Action: Pay 2 M€ to add 1 microbe to any card.',
      points: '1 VP per 2 microbes here.',
      description: '',
    },
    [CardName.BUILDING_DEREGULATION]: {effect: 'Effect: Pay 2 M€ less for each Industry tile you place.', description: ''},
    [CardName.POWER_LINES_HUB]: {description: 'Raise energy production 1 step per Power tag on all opponents’ cards.'},
    [CardName.CONDENSATION_PLANT]: {effect: 'Effect: During production, each energy you convert gives 2 heat instead of 1.', description: ''},
    [CardName.WASTE_INCINERATOR]: {description: 'Raise heat production 3 steps.'},
    [CardName.PLEBISCITE]: {
      notes: {
        'Remove the leader of any Turmoil party. You become that party\'s new leader.': 'Oust the leader of any party and take their place.',
      },
      description: '',
    },
    [CardName.STELLAR_ENGINE]: {
      effect: 'Effect: Pay 5 M€ less for each card you play.',
      points: '3 VP per Galactic tag you have.',
      description: '',
    },
    [CardName.MARTIAN_CENSUS]: {description: 'Raise M€ production 1 step per party you lead. Gain 1 M€ per city you own.'},
    [CardName.COMPANY_NATIONALIZATION]: {
      notes: {
        'then discard your corporation card': 'Choose one row',
      },
      description: 'Take both rewards in that row, then discard your corporation card.',
    },
    [CardName.TERRAIN_LEASE]: {
      effect: 'Effect: Gain 1 M€ per standard project, except Sell Patents. Trade and delegates do not count.',
      description: 'Raise your TR 1 step.',
      completeDescription: true,
    },
    [CardName.SYNERGISTIC_FORESTS]: {
      effect: 'Effect: Gain 1 plant when you place a tile next to your own greenery.',
      description: '',
      completeDescription: true,
    },
    [CardName.WANDERING_STATION_HERMES]: {description: 'Raise M€ production by the lowest positive count among your tag types. Gain 1 TR.'},
    [CardName.FIRST_MAN_MONUMENT]: {description: 'Place 1 delegate in each of 2 different parties. Gain 1 TR.'},
    [CardName.AWARD_CELEBRATION]: {
      notes: {
        'Choose an unclaimed milestone. If you meet its requirement, raise your TR 2 steps. Each opponent who also meets it raises their TR 1 step.': 'Pick an unclaimed milestone. Whoever qualifies gains TR. You gain 2, each opponent gains 1.',
      },
      description: '',
    },
    [CardName.BRIBERY]: {description: 'Lower one opponent’s M€ production 1 step and raise yours 1 step.'},
    [CardName.MARS_ACADEMY_OF_POLITICAL_SCIENCES]: {description: 'Raise your TR 1 step.', completeDescription: true},
    [CardName.IMMIGRATION_BUREAU]: {
      effect: 'Effect: When you play an Earth event, gain 3 M€ and place 1 delegate in any party.',
      description: '',
      completeDescription: true,
    },
    [CardName.SELF_REPLICATING_ROBOTS_SOLARIS]: {
      action: 'Action: Reveal cards until the first Space or Building card and place it here with 2 resources of its type. Or double the resources on a card here.',
      effect: 'Effect: You may play a card here as if from hand for 1 M€ less per resource on it.',
      description: '',
    },
    [CardName.ATMOSPHERIC_COMPRESSOR]: {points: '3 VP per Galactic tag, including this one.', description: ''},
    [CardName.ORBITAL_HYDROGEOLOGIC_CANNON]: {points: '3 VP per Galactic tag, including this one.'},
    [CardName.EXTRAPLANETARY_URBANIZATOR]: {
      action: 'Action: Place a city and raise your M€ production 1 step.',
      points: '3 VP per Galactic tag, including this one.',
      description: '',
    },
    [CardName.EINSTEIN_ROSEN_GATEWAY]: {points: '3 VP per Galactic tag, including this one.', description: ''},
    [CardName.PLANETARY_CORE_INDUCTOR]: {points: '3 VP per Galactic tag, including this one.', description: ''},
    [CardName.SYNTHETIC_GARGANTUA_TREES]: {
      action: 'Action: Place a greenery without raising oxygen.',
      points: '3 VP per Galactic tag, including this one.',
      description: '',
    },
    [CardName.ARTIFICIAL_MOON]: {points: '3 VP per Galactic tag, including this one.', description: ''},
    [CardName.SPACE_TELESCOPE]: {
      effect: 'Effect: Add 1 data here when you play a Space event.',
      points: '1 VP per 2 data here.',
      description: '',
    },
    [CardName.FLAGSHIP]: {action: 'Action: Add 1 fighter here.', points: '1 VP per fighter here.', description: ''},
    [CardName.REDISTRIBUTION_OF_WEALTH]: {description: 'Lower titanium production 1 step and lose 1 M€. Draw a Prelude and play it immediately.'},
    [CardName.CYBORGS]: {
      effect: 'Effect: Choose a tag for each Wild tag when triggering other cards.',
      description: 'Raise your M€ production 1 step.',
      completeDescription: true,
    },
    [CardName.STRONG_ARTIFICIAL_INTELLIGENCE]: {
      effect: 'Effect: Choose what each Wild tag counts as when triggering effects on other cards.',
      description: 'Gain 1 M€.',
      completeDescription: true,
    },
    [CardName.COLD_FUSION_TECHNOLOGY]: {description: 'Lower heat production 2 steps and raise energy production 5 steps.'},
    [CardName.GIANT_INDUSTRIAL_COMPLEX]: {description: 'Raise steel, titanium, energy and heat production 1 step each.'},
    [CardName.MARTIAN_AGRICULTURE]: {description: 'Raise plant production 5 steps and gain 1 TR.'},
    [CardName.TRADE_AGREEMENTS]: {
      action: 'Action: Pay 2 steel or 2 plants to trade with a colony.',
      description: '1 VP per colony you own.',
      completeDescription: true,
    },
    [CardName.WISH_MACHINE]: {
      action: 'Action: Add 1 resource to any card that already holds that type of resource.',
      description: '',
      completeDescription: true,
    },
    [CardName.MANAGEMENT_CRISIS]: {description: 'Lower your TR 1 step.'},
    [CardName.ENERGY_ACQUISITION]: {description: 'Gain 6 energy.'},
  },
  assembler: {
    [CardName.OPEN_SOURCE_BLUEPRINTS]: {description: 'Each player assembles a simple card worth about 30 M€ into hand. Yours costs 10 M€ less.'},
    [CardName.REVERSE_ENGINEERING]: {action: 'Action: Discard 1 card from hand and assemble a new one into your hand.'},
    [CardName.PRODUCTION_RUN]: {description: 'Raise energy production 1 step. Assemble 1 card into your hand and 2 into the deck.'},
  },
};
