import { doseTimes } from './doseTimes';

const once = (specialInstructions) => doseTimes({ frequency: 'Once per Day', specialInstructions });

test('the written time of day wins over the usual one', () => {
  expect(once('nocte')).toEqual(['Night']);
  expect(once('take at bedtime')).toEqual(['Night']);
  expect(once('mane')).toEqual(['Morning']);
  expect(doseTimes({ frequency: 'BID (2x/day)', specialInstructions: 'morning and night' })).toEqual(['Morning', 'Night']);
});

test('usual times when none is written', () => {
  expect(once('')).toEqual(['Morning']);
  expect(once('for night sweats')).toEqual(['Morning']);
  expect(doseTimes({ frequency: 'TID (3x/day)' })).toHaveLength(3);
  expect(doseTimes({ frequency: 'Single Dose' })).toEqual([]);
});

test('unclear wording leaves the times out', () => {
  expect(once('not at night')).toEqual([]);
  expect(once('morning or evening')).toEqual([]);
  expect(doseTimes({ frequency: 'BID (2x/day)', specialInstructions: 'second dose at bedtime' })).toEqual([]);
});

test('the overall instruction decides when the medicine itself says nothing', () => {
  const med = { frequency: 'Once per Day' };
  expect(doseTimes(med, 'Take one tablet once a day, at night.')).toEqual(['Night']);
  expect(doseTimes({ ...med, specialInstructions: 'mane' }, 'at night')).toEqual(['Morning']);
  expect(doseTimes(med, 'Drink water.')).toEqual(['Morning']);
});
