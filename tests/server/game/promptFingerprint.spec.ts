import {expect} from 'chai';
import {promptFingerprintFromWaitingFor} from '../../../src/server/game/promptFingerprint';

describe('promptFingerprintFromWaitingFor', () => {
  it('ignores the view-model prompt identity', () => {
    const prompt = {
      type: 'card',
      title: 'Select card(s) to buy',
      buttonLabel: 'Buy',
      cards: [{name: 'Sponsors'}, {name: 'Power Plant'}],
      min: 0,
      max: 2,
    };

    const fingerprint = promptFingerprintFromWaitingFor(prompt);

    expect(promptFingerprintFromWaitingFor({...prompt, promptId: 'prompt-1'})).eq(fingerprint);
    expect(promptFingerprintFromWaitingFor({...prompt, promptId: 'prompt-2'})).eq(fingerprint);
  });

  it('keeps old project prompts replayable when a stock preview is added', () => {
    const card = {name: 'Asteroid', calculatedCost: 14};
    const stockChanges = [{source: card.name, resource: 'titanium', amount: 2}];
    const original = {type: 'projectCard', cards: [card]};
    const stockChoices = [{source: 'Test', outcomes: [{amounts: [{resource: 'steel', amount: 2}]}]}];
    const boardChanges = [{kind: 'tr', before: 21, amount: 1}];
    const preview = {...original, cards: [{...card, stockChanges, stockChoices, boardChanges}]};
    const boardOnly = {...original, cards: [{...card, boardChanges}]};
    const optionsOnly = {...original, cards: [{...card, stockChoices}]};
    const action = (project: unknown) => ({type: 'or', options: [project]});
    const saved = promptFingerprintFromWaitingFor(action(original));

    expect(promptFingerprintFromWaitingFor(preview)).eq(promptFingerprintFromWaitingFor(original));
    expect(promptFingerprintFromWaitingFor(action(preview))).eq(saved);
    expect(promptFingerprintFromWaitingFor(action(optionsOnly))).eq(saved);
    expect(promptFingerprintFromWaitingFor(action(boardOnly))).eq(saved);
    expect(preview.cards[0].boardChanges).eq(boardChanges);
    expect(preview.cards[0].stockChanges).eq(stockChanges);
    expect(preview.cards[0].stockChoices).eq(stockChoices);

    const repriced = {...original, cards: [{...card, calculatedCost: 12, stockChanges}]};
    expect(promptFingerprintFromWaitingFor(action(repriced))).not.eq(saved);
  });
});
