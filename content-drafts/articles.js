/**
 * Waiting for a clinician. Not part of the website.
 * To publish: make the clinician's corrections, add reviewedBy and reviewedOn,
 * and move the article to src/content/articles.js.
 */
const drafts = [
  {
    slug: 'malaria-or-typhoid',
    title: 'Malaria or typhoid? How to tell, and why a test matters',
    description: 'Malaria and typhoid can feel the same at first. Learn the common symptoms, why you should test before treatment, and when to get help fast in Ghana.',
    intro: 'A fever, a headache and no energy. In Ghana many people guess "malaria" or "typhoid" and go straight for medicine. The two can feel very similar, but they need different treatment, so a test comes first.',
    sections: [
      { heading: 'What malaria can feel like', text: ['Malaria is caused by a parasite spread by some mosquitoes. The most common early signs are fever, headache and chills. They usually start 10 to 15 days after the bite.', 'It can be mild at first, but the most common type in Africa can become very serious within 24 hours if it is not treated.'] },
      { heading: 'What typhoid can feel like', text: ['Typhoid is caused by bacteria, usually from food or water that is not clean. The signs include:'], list: ['a high fever that goes on for days', 'tiredness and headache', 'stomach pain or feeling sick', 'constipation or diarrhoea', 'sometimes a rash'] },
      { heading: 'Why you should test first', text: ['You cannot tell them apart by how you feel. Malaria is confirmed with a quick finger-prick test or by looking at blood under a microscope. Typhoid also needs a laboratory test.', 'Malaria medicine does not treat typhoid, and antibiotics do not treat malaria. Taking antibiotics you do not need also makes them work less well in future.'] },
      { heading: 'Get help now if you see any of these', text: ['Call 112 or go to the nearest hospital for:'], list: ['confusion, or being very hard to wake', 'fits (convulsions)', 'trouble breathing', 'dark or bloody urine', 'yellow eyes or skin', 'unusual bleeding', 'extreme weakness'] },
      { heading: 'Who should not wait', text: ['Babies, children under five, pregnant women and people living with HIV can become very ill quickly. If they have a fever, get them tested the same day.'] },
      { heading: 'How to lower your risk', list: ['Sleep under a treated mosquito net.', 'Use repellent in the evening, and screens on windows.', 'Drink safe water. If you are not sure, boil it.', 'Wash your hands with soap after the toilet and before food.', 'Eat food that is well cooked and still hot.'] },
    ],
    care: [['/medical', 'Talk to a doctor online']],
    sources: [['World Health Organization: Malaria', 'https://www.who.int/news-room/fact-sheets/detail/malaria'], ['World Health Organization: Typhoid', 'https://www.who.int/news-room/fact-sheets/detail/typhoid']],
  },
  {
    slug: 'high-blood-pressure',
    title: 'High blood pressure: what your numbers mean',
    description: 'Most people with high blood pressure feel nothing. Learn what the numbers mean, when to get help, and simple steps that lower it.',
    intro: 'High blood pressure, also called hypertension or "BP", often has no signs at all. The only way to know is to measure it.',
    sections: [
      { heading: 'What the two numbers mean', text: ['A reading looks like 120/80. The first number is the pressure when your heart beats. The second is the pressure when it rests between beats.', 'High blood pressure is 140/90 or more, measured on two different days. One high reading does not always mean you have it, but it does mean you should check again.'] },
      { heading: 'Why it matters', text: ['Over time, high blood pressure can damage your heart, brain and kidneys. It is a major cause of stroke, heart attack and kidney disease. Treating it lowers that risk.'] },
      { heading: 'When to get help now', text: ['Sudden weakness on one side, a drooping face or trouble speaking can be a stroke. Call 112 or go to the nearest hospital straight away, whatever your reading is.', 'Do the same if your reading is around 180/120 or higher and you have:'], list: ['chest pain', 'trouble breathing', 'a very bad headache', 'blurred vision', 'confusion'] },
      { heading: 'What raises the risk', list: ['a lot of salt, including salty stock cubes, koobi and momoni', 'being overweight', 'sitting for most of the day', 'too much alcohol, or any tobacco', 'getting older, or a parent who had it', 'diabetes or kidney disease'] },
      { heading: 'What you can do', list: ['Cook with less salt, and taste before you add more.', 'Eat more vegetables and fruit.', 'Move for at least 150 minutes a week. Brisk walking counts.', 'Stop smoking, and drink less alcohol.', 'Check your blood pressure regularly.'] },
      { heading: 'If you have been given medicine', text: ['Take it every day, even when you feel well. Feeling well often means it is working. Do not stop, share or change it without talking to a doctor. If it gives you side effects, ask about another one.'] },
    ],
    care: [['/medical', 'Talk to a doctor online']],
    sources: [['World Health Organization: Hypertension', 'https://www.who.int/news-room/fact-sheets/detail/hypertension']],
  },
  {
    slug: 'signs-of-depression',
    title: 'Signs of depression, and where to find help in Ghana',
    description: 'Depression is more than sadness. Learn the signs, what helps, how to support someone you love, and where to find help in Ghana.',
    intro: 'Everyone has bad days. Depression is different: it lasts, and it makes ordinary life hard. It is an illness, not a weakness or a lack of faith, and it can be treated.',
    sections: [
      { heading: 'Signs to look for', text: ['With depression, a person feels sad, irritable or empty, or loses interest in things they used to enjoy. It lasts most of the day, nearly every day, for at least two weeks. They may also have:'], list: ['trouble sleeping, or sleeping too much', 'very little energy', 'changes in appetite or weight', 'trouble concentrating', 'strong guilt, or feeling worthless', 'no hope for the future', 'thoughts about dying or suicide'] },
      { heading: 'Why it happens', text: ['There is rarely one cause. Loss, abuse, money or work problems, illness and family history can all play a part. It can also come during pregnancy or after having a baby. It can happen to anyone.'] },
      { heading: 'What helps', text: ['Talking therapy works for many people. Some also need medicine, which a doctor or psychiatrist can prescribe. Small things help alongside treatment: regular sleep, some movement each day, less alcohol, and staying in touch with people you trust.'] },
      { heading: 'How to support someone', list: ['Ask how they are, and listen without judging.', 'Do not tell them to "just be strong" or "pray harder". Faith can be a comfort alongside treatment.', 'Offer to help them book, or to go with them.', 'If you are worried they may harm themselves, ask them directly. Asking does not put the idea in their head.'] },
      { heading: 'If you are thinking about suicide', text: ['You deserve help right now. Call 112 if you are in danger. The Mental Health Authority also has a free helpline: 0800 678 678. If you can, stay with someone you trust.'] },
    ],
    care: [['/therapy', 'Start therapy'], ['/psychiatry', 'See a psychiatrist'], ['/crisis-support', 'Crisis support']],
    sources: [['World Health Organization: Depression', 'https://www.who.int/news-room/fact-sheets/detail/depression']],
  },
];

export default drafts;
