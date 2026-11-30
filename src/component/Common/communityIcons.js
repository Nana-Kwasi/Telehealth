import * as HI from '@healthicons/react';

// A picture for each group, by its slug; anything new gets a general one.
export const GROUP_ICON = {
  diabetes: [HI.Diabetes, 'sky'], 'blood-pressure-heart': [HI.BloodPressure, 'rose'], 'sickle-cell': [HI.BloodCells, 'rose'],
  'asthma-breathing': [HI.Lungs, 'teal'], 'pregnancy-new-parents': [HI.Pregnant, 'pink'], 'weight-fitness': [HI.Running, 'orange'],
  'skin-beauty': [HI.SkinLayers, 'amber'], 'healthy-ageing': [HI.Elderly, 'emerald'], sleep: [HI.HappySleepy, 'indigo'],
  'low-mood': [HI.MentalHealth, 'violet'], 'anxiety-stress': [HI.FaceNervous, 'blue'], 'grief-loss': [HI.People, 'slate'],
};
export const groupIcon = (g) => GROUP_ICON[g.slug] || [g.category === 'mind' ? HI.Psychology : g.category === 'lifestyle' ? HI.Exercise : HI.Health, 'indigo'];


export const CATEGORY = { medical: 'Health conditions', lifestyle: 'Fitness, beauty and longevity', mind: 'Mind and feelings' };
export const AUDIENCE = { all: 'Medical patients and therapy clients', medical: 'Medical patients', therapy: 'Therapy clients' };
