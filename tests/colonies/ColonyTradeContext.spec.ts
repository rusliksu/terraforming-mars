import {expect} from 'chai';
import {Resource} from '@/common/Resource';
import {Server} from '@/server/models/ServerModel';
import {TradeWithEnergy} from '@/server/player/Colonies';
import {Ceres} from '@/server/colonies/Ceres';
import {Luna} from '@/server/colonies/Luna';
import {Huan} from '@/server/cards/ceos/Huan';
import {SkyDocks} from '@/server/cards/colonies/SkyDocks';
import {CryoSleep} from '@/server/cards/colonies/CryoSleep';
import {RimFreighters} from '@/server/cards/colonies/RimFreighters';
import {TradeEnvoys} from '@/server/cards/colonies/TradeEnvoys';
import {TitanFloatingLaunchPad} from '@/server/cards/colonies/TitanFloatingLaunchPad';
import {CollegiumCopernicus} from '@/server/cards/pathfinders/CollegiumCopernicus';
import {HecateSpeditions} from '@/server/cards/underworld/HecateSpeditions';
import {VenusTradeHub} from '@/server/cards/prelude2/VenusTradeHub';
import {Comsat} from '@/server/cards/highOrbit/Comsat';
import {AdhaiHighOrbitConstructions} from '@/server/cards/pathfinders/AdhaiHighOrbitConstructions';
import {ColoniesHandler} from '@/server/colonies/ColoniesHandler';
import {DarksideSmugglersUnion} from '@/server/cards/moon/DarksideSmugglersUnion';
import {DeltaWorks} from '@/server/cards/delta/DeltaWorks';
import {CardName} from '@/common/cards/CardName';
import {Naomi} from '@/server/cards/ceos/Naomi';
import {OrOptions} from '@/server/inputs/OrOptions';
import {testGame} from '@tests/TestGame';
import {runAllActions} from '@tests/TestingUtils';
import {cast} from '@/common/utils/utils';

describe('Own-player colony trade context', () => {
  function setup() {
    const [game, player, opponent] = testGame(3, {expansions: {colonies: true, ceo: true}});
    while (game.deferredActions.pop() !== undefined) { /* Clear colony setup. */ }
    const ceres = new Ceres();
    ceres.trackPosition = 3;
    const luna = new Luna();
    luna.trackPosition = 2;
    luna.colonies.push(opponent.id);
    luna.visitors = [opponent.id];
    game.colonies = [ceres, luna];
    return {game, player, opponent, ceres, luna};
  }

  it('exposes actual discounted stock fees only to their owner without spending them', () => {
    const {game, player, opponent, ceres} = setup();
    player.energy = 3;
    player.titanium = 2;
    player.megaCredits = 9;
    player.colonies.tradeDiscount = 1;
    player.colonies.tradeOffset = 1;
    const before = player.stock.asUnits();
    const model = Server.getPlayerModel(player);
    const context = model.thisPlayer.colonyTradeContext;
    expect(context).not.eq(undefined);
    expect(context?.payments).deep.eq([
      {resource: Resource.ENERGY, amount: 2, available: true},
      {resource: Resource.TITANIUM, amount: 2, available: true},
      {resource: Resource.MEGACREDITS, amount: 8, available: true},
    ]);
    expect(context?.remainingActionsThisTurn).eq(2);
    expect(context?.tradeOffset).eq(1);
    expect(context?.stockColonies.find((colony) => colony.name === ceres.name)?.tradeAmounts)
      .deep.eq([1, 2, 3, 4, 6, 8, 10]);
    expect(model.players.find((row) => row.color === opponent.color)?.colonyTradeContext).eq(undefined);
    expect(Server.getSpectatorModel(game).players.every((row) => row.colonyTradeContext === undefined)).eq(true);
    expect(player.stock.asUnits()).deep.eq(before);

    new TradeWithEnergy(player).trade(ceres);
    runAllActions(game);
    expect(player.energy).eq(1);
    expect(player.steel).eq(6);
  });

  it('does not carry remaining energy into the next generation', () => {
    const {game, player, ceres} = setup();
    player.energy = 6;
    new TradeWithEnergy(player).trade(ceres);
    runAllActions(game);
    expect(player.energy).eq(3);
    player.runProductionPhase();
    expect(player.energy).eq(0);
    expect(player.heat).eq(3);
  });

  it('reports the real one-action limit and an exhausted trade fleet', () => {
    const {player} = setup();
    player.availableActionsThisRound = 1;
    player.megaCredits = 9;
    player.colonies.usedTradeFleets = 1;
    const context = Server.getPlayerModel(player).thisPlayer.colonyTradeContext;
    expect(context?.remainingActionsThisTurn).eq(1);
    expect(context?.tradeAvailable).eq(false);
  });

  it('keeps a used special payment mechanism outside the future stock projection', () => {
    const {player} = setup();
    player.playedCards.push(new DarksideSmugglersUnion());
    player.actionsThisGeneration.add(CardName.DARKSIDE_SMUGGLERS_UNION);
    expect(Server.getPlayerModel(player).thisPlayer.colonyTradeContext?.additionalPaymentMechanism).eq(true);
    const {player: heatPlayer} = setup();
    heatPlayer.canUseHeatAsMegaCredits = true;
    expect(Server.getPlayerModel(heatPlayer).thisPlayer.colonyTradeContext?.additionalPaymentMechanism).eq(true);
    const {player: steelPlayer} = setup();
    steelPlayer.playedCards.push(new DeltaWorks());
    expect(Server.getPlayerModel(steelPlayer).thisPlayer.colonyTradeContext?.additionalPaymentMechanism).eq(true);
  });

  it('offers only usable card payments to the owner, using the trade prompt’s own prices', () => {
    const {game, player, opponent} = setup();
    const launchPad = new TitanFloatingLaunchPad();
    const collegium = new CollegiumCopernicus();
    const hecate = new HecateSpeditions();
    player.playedCards.push(new DarksideSmugglersUnion(), launchPad, collegium, hecate, new DeltaWorks());
    const options = () => Server.getPlayerModel(player).thisPlayer.colonyTradeContext?.alternativePayments;
    expect(options()?.map((payment) => payment.source)).deep.eq([CardName.DARKSIDE_SMUGGLERS_UNION]);
    player.actionsThisGeneration.add(CardName.DARKSIDE_SMUGGLERS_UNION);
    player.colonies.tradeDiscount = 1;
    launchPad.resourceCount = 1;
    collegium.resourceCount = 2;
    hecate.resourceCount = 2;
    player.steel = 2;
    const choices = options();
    expect(choices?.map((payment) => payment.source)).deep.eq([
      launchPad.name, collegium.name, hecate.name, CardName.DELTA_WORKS,
    ]);
    const fees = cast(player.colonies.coloniesTradeAction()!.options[0], OrOptions);
    expect(choices?.map((payment) => payment.title)).deep.eq(fees.options.map((option) => option.title));
    const otherView = Server.getPlayerModel(opponent).players.find((row) => row.color === player.color);
    expect(otherView?.colonyTradeContext).eq(undefined);
    expect(otherView?.tradeFleet).eq(undefined);
    player.actionsThisGeneration.add(launchPad.name);
    player.actionsThisGeneration.add(collegium.name);
    expect(options()?.map((payment) => payment.source)).deep.eq([hecate.name, CardName.DELTA_WORKS]);
    game.tradeEmbargo = true;
    expect(options()).eq(undefined);
  });

  it('shares trade modifiers without exposing payment options or announcing fleet grants', () => {
    const {game, player, opponent} = setup();
    const docks = new SkyDocks();
    docks.play(player);
    player.playedCards.push(docks);
    const plain = Server.getPlayerModel(player).thisPlayer;
    expect(plain.fleetSize).eq(2);
    expect(plain.tradeFleet).eq(undefined);
    for (const card of [new CryoSleep(), new RimFreighters(), new TradeEnvoys(), new VenusTradeHub()]) {
      card.play(player);
      player.playedCards.push(card);
    }
    const own = Server.getPlayerModel(player).thisPlayer;
    expect(own.colonyTradeContext?.payments.map((payment) => payment.amount)).deep.eq([1, 1, 7]);
    expect(own.tradeFleet?.effects).deep.eq([
      {source: CardName.CRYO_SLEEP, kind: 'discount', amount: 1},
      {source: CardName.RIM_FREIGHTERS, kind: 'discount', amount: 1},
      {source: CardName.TRADE_ENVOYS, kind: 'track', amount: 1},
      {source: CardName.VENUS_TRADE_HUB, kind: 'income', amount: 3},
    ]);
    for (const view of [Server.getPlayerModel(opponent), Server.getSpectatorModel(game)]) {
      const row = view.players.find((row) => row.color === player.color);
      expect(row?.tradeFleet).deep.eq(own.tradeFleet);
      expect(row?.tradeFleet).not.to.have.property('payments');
      expect(row?.colonyTradeContext).eq(undefined);
    }
  });

  it('matches the combined cash income from Venus Trade Hub and Comsat', () => {
    const {player, ceres} = setup();
    player.playedCards.push(new VenusTradeHub(), new Comsat());
    const effects = player.colonies.getTradeFleetModel()!.effects;
    expect(effects.map((effect) => effect.source)).deep.eq([CardName.VENUS_TRADE_HUB, CardName.COMSAT]);
    const before = player.megaCredits;
    ceres.trade(player);
    expect(effects.reduce((total, effect) => total + effect.amount, 0)).eq(player.megaCredits - before);
  });

  it('shows only the actual extra cash discount from Adhai, capped at the trade fee', () => {
    const {player} = setup();
    const adhai = new AdhaiHighOrbitConstructions();
    player.playedCards.push(adhai);
    adhai.resourceCount = 1;
    expect(player.colonies.getTradeFleetModel()).eq(undefined);
    adhai.resourceCount = 5;
    expect(player.colonies.getTradeFleetModel()?.effects).deep.eq([
      {source: adhai.name, kind: 'cashDiscount', amount: 2},
    ]);
    player.colonies.tradeDiscount = 1;
    adhai.resourceCount = 20;
    expect(player.colonies.getTradeFleetModel()?.effects[0].amount).eq(8);
  });

  it('distinguishes a spent fleet, an embargo and ordinary pirate raids from Huan', () => {
    const {game, player, opponent} = setup();
    player.colonies.usedTradeFleets = 1;
    expect(player.colonies.getTradeFleetModel()).eq(undefined);
    game.syndicatePirateRaider = opponent.id;
    expect(player.colonies.getTradeContext().nextGenerationTradeAccess).eq('unknown');
    expect(player.colonies.getTradeFleetModel()).eq(undefined);
    game.tradeEmbargo = true;
    expect(player.colonies.getTradeFleetModel()?.blockedBy).eq(CardName.TRADE_EMBARGO);
  });

  it('shows the upcoming and current Huan blockade only to affected rows, then clears it', () => {
    const {game, player, opponent} = setup();
    const huan = new Huan();
    opponent.playedCards.push(huan);
    huan.action(opponent);
    expect(Server.getPlayerModel(player).thisPlayer.colonyTradeContext?.nextGenerationTradeAccess).eq('blocked');
    expect(Server.getPlayerModel(opponent).thisPlayer.colonyTradeContext?.nextGenerationTradeAccess).eq('normal');
    const row = () => Server.getSpectatorModel(game).players.find((row) => row.color === player.color);
    expect(row()?.tradeFleet?.huanNextGeneration).eq(true);
    expect(row()?.tradeFleet?.blockedBy).eq(undefined);
    expect(opponent.colonies.getTradeFleetModel()).eq(undefined);
    for (const p of game.players) {
      p.colonies.returnTradeFleets();
    }
    ColoniesHandler.endGeneration(game);
    expect(row()?.tradeFleet?.blockedBy).eq(CardName.HUAN);
    expect(row()?.tradeFleet?.huanNextGeneration).eq(false);
    expect(opponent.colonies.getTradeFleetModel()).eq(undefined);
    player.colonies.returnTradeFleets();
    expect(row()?.tradeFleet).eq(undefined);
  });

  it('preserves activation tracks and earlier choices across deferred Naomi prompts', () => {
    const {game, player, ceres, luna} = setup();
    const card = new Naomi();
    card.action(player);
    const first = cast(game.deferredActions.pop()!.execute(), OrOptions);
    const firstModel = first.toModel(player);
    expect(firstModel.colonyTrackChoices).deep.eq({version: 1, currentColony: ceres.name, colonies: [
      {name: ceres.name, originalTrackPosition: 3, choice: 'pending'},
      {name: luna.name, originalTrackPosition: 2, choice: 'pending'},
    ]});
    first.options[0].cb();
    const second = cast(game.deferredActions.pop()!.execute(), OrOptions);
    expect(second.toModel(player).colonyTrackChoices?.currentColony).eq(luna.name);
    expect(second.toModel(player).colonyTrackChoices?.colonies[0]).deep.eq({
      name: ceres.name, originalTrackPosition: 3, choice: 'high',
    });
    expect(firstModel.colonyTrackChoices?.colonies[0].choice).eq('pending');
    expect(ceres.trackPosition).eq(6);
    expect(luna.trackPosition).eq(2);
  });
});
