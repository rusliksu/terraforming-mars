import {expect} from 'chai';
import {inputSourceCard} from '@/client/components/inputSourceCard';
import {CardName} from '@/common/cards/CardName';

describe('source input card explanation with our catalogue', () => {
  it('recognizes the card named in an option prompt', () => {
    const input = {type: 'option', title: 'Select an option for Olympus Conference', buttonLabel: 'Confirm'} as const;
    expect(inputSourceCard(input)).eq(CardName.OLYMPUS_CONFERENCE);
  });

  it('falls back for unknown names and ambiguous amount titles without native display context', () => {
    expect(inputSourceCard({type: 'option', title: 'Select an option for Unknown prototype', buttonLabel: 'Confirm'})).is.undefined;
    expect(inputSourceCard({type: 'amount', title: 'Select amount of energy to spend', buttonLabel: 'Spend', min: 1, max: 4, maxByDefault: false})).is.undefined;
  });
});
