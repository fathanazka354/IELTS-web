export {
  BUILTIN_GAP_FILL_PUZZLES,
  BUILTIN_ORDER_PUZZLES,
  BUILTIN_UPGRADE_CHALLENGES,
} from './writingGamesData.js';

export const SPEAKING_CATEGORIES = [
  { id: 'Part 1', part: 'Part 1', label: 'Part 1 — Personal Interview & Fluency', desc: 'Direct answers, reasons, and everyday contrasts' },
  { id: 'Part 2', part: 'Part 2', label: 'Part 2 — Cue Card Storytelling', desc: 'Opening, vivid story details, and personal reflection' },
  { id: 'Part 3', part: 'Part 3', label: 'Part 3 — Abstract Analysis & Nuance', desc: 'Societal perspectives, comparisons, and hedging' },
  { id: 'idioms', part: 'Part 1', label: 'Natural Idioms & Discourse Markers', desc: 'Sound spontaneous and natural, not robotic' },
];

export const BUILTIN_COLLOCATION_SETS = {
  writing: [
    {
      id: 'col_wr_1',
      part: 'Task 1',
      subType: 'line',
      title: 'Writing Task 1 — Trend & Data Collocations',
      pairs: [
        { id: 'w1', left: 'account', right: 'for 42% of the total', example: 'Solar power accounted for 42% of the total output.' },
        { id: 'w2', left: 'experience a', right: 'sharp fluctuation', example: 'Ticket sales experienced a sharp fluctuation between 2015 and 2020.' },
        { id: 'w3', left: 'by', right: 'contrast, X declined', example: 'By contrast, X declined steadily over the decade.' },
        { id: 'w4', left: 'reach a', right: 'peak of 85%', example: 'Internet penetration reached a peak of 85% in 2022.' },
        { id: 'w5', left: 'despite', right: 'the initial drop', example: 'Despite the initial drop, revenue recovered rapidly.' },
        { id: 'w6', left: 'with A and B', right: 'standing at 20% and 35% respectively', example: 'Sales rose, with A and B standing at 20% and 35% respectively.' },
      ],
    },
    {
      id: 'col_wr_2',
      part: 'Task 2',
      subType: 'opinion',
      title: 'Writing Task 2 — Academic Argument Collocations',
      pairs: [
        { id: 'a1', left: 'play a pivotal', right: 'role in shaping', example: 'Teachers play a pivotal role in shaping critical thinking.' },
        { id: 'a2', left: 'address the root', right: 'causes of', example: 'Policies must address the root causes of urban congestion.' },
        { id: 'a3', left: 'pose a serious', right: 'threat to', example: 'Plastic waste poses a serious threat to marine ecosystems.' },
        { id: 'a4', left: 'bridge the', right: 'digital divide', example: 'Rural broadband helps bridge the digital divide.' },
        { id: 'a5', left: 'mitigate the', right: 'adverse impact of', example: 'Green spaces mitigate the adverse impact of heatwaves.' },
        { id: 'a6', left: 'contribute', right: 'significantly to + V-ing', example: 'Cycling contributes significantly to lowering emissions.' },
      ],
    },
  ],
  speaking: [
    {
      id: 'col_sp_1',
      part: 'Part 1',
      subType: 'Part 1',
      title: 'Speaking Part 1–2 — Natural Everyday Collocations',
      pairs: [
        { id: 's1', left: 'unwind after a', right: 'hectic day', example: 'I usually listen to podcasts to unwind after a hectic day.' },
        { id: 's2', left: 'be really', right: 'into + V-ing', example: 'I am really into experimenting with healthy recipes.' },
        { id: 's3', left: 'strike a healthy', right: 'work-life balance', example: 'Flexible hours help me strike a healthy work-life balance.' },
        { id: 's4', left: 'lose track', right: 'of time', example: 'Whenever I read a great novel, I completely lose track of time.' },
        { id: 's5', left: 'on a', right: 'regular basis', example: 'I go jogging around my neighbourhood on a regular basis.' },
        { id: 's6', left: 'used to', right: 'V1 (past habit)', example: 'I used to live in a quiet coastal town when I was younger.' },
      ],
    },
    {
      id: 'col_sp_2',
      part: 'Part 3',
      subType: 'Part 3',
      title: 'Speaking Part 3 — Analytical & Hedging Phrases',
      pairs: [
        { id: 's7', left: 'it largely', right: 'depends on', example: 'It largely depends on whether local schools have enough funding.' },
        { id: 's8', left: 'in the', right: 'long run', example: 'In the long run, preventive healthcare saves governments money.' },
        { id: 's9', left: 'from my', right: 'perspective', example: 'From my perspective, remote work works best in hybrid models.' },
        { id: 's10', left: 'tend to', right: 'overlook', example: 'Consumers tend to overlook the hidden cost of fast fashion.' },
        { id: 's11', left: 'on the', right: 'flip side', example: 'On the flip side, automation can displace routine jobs.' },
        { id: 's12', left: 'a double-edged', right: 'sword', example: 'Artificial intelligence is a double-edged sword for education.' },
      ],
    },
  ],
};

export const BUILTIN_REGISTER_DUELS = {
  writing: [
    {
      id: 'reg_wr_1',
      part: 'Task 2',
      subType: 'opinion',
      title: '60s Academic Register Duel (Informal → Band 8+)',
      rounds: [
        {
          informal: 'a lot of people',
          context_sentence: '___ believe that public libraries remain essential.',
          options: ['A substantial number of people', 'Too much people', 'Lot of citizens'],
          correct_index: 0,
          formula: 'a substantial/considerable number of + plural countable noun',
          explanation: '"A substantial number of" replaces informal "a lot of" cleanly. Never use "much" with countable "people".',
        },
        {
          informal: 'big problem',
          context_sentence: 'Youth unemployment has become a ___ in major cities.',
          options: ['pressing issue', 'heavy trouble', 'huge bad thing'],
          correct_index: 0,
          formula: 'a pressing / critical issue (formal collocation)',
          explanation: '"Pressing issue" is natural, concise academic register for Writing Task 2.',
        },
        {
          informal: 'nowadays',
          context_sentence: '___, digital literacy is vital for career progression.',
          options: ['In contemporary society', 'In this modern time now', 'At the today world'],
          correct_index: 0,
          formula: 'In contemporary society / In the digital era',
          explanation: 'Avoid overused "nowadays" in Band 8+ essays; "In contemporary society" sounds natural and formal.',
        },
        {
          informal: 'get better',
          context_sentence: 'Better rail links can ___ air quality in dense suburbs.',
          options: ['significantly improve', 'make much good', 'get higher quality'],
          correct_index: 0,
          formula: 'significantly improve / enhance + Noun',
          explanation: 'Use precise academic verbs like "improve", "enhance", or "ameliorate" instead of "get better".',
        },
        {
          informal: 'because of that',
          context_sentence: 'Housing costs soared; ___, many workers moved outward.',
          options: ['consequently', 'so because that', 'for that reason why'],
          correct_index: 0,
          formula: 'Clause 1; consequently, Clause 2',
          explanation: '"Consequently" or "As a result" cleanly connects cause and effect in formal prose.',
        },
      ],
    },
  ],
  speaking: [
    {
      id: 'reg_sp_1',
      part: 'Part 1',
      subType: 'Part 1',
      title: '60s Natural Speaking Fluency Duel (Flat → Band 8+)',
      rounds: [
        {
          informal: 'Yes, I like music very much.',
          context_sentence: 'Natural Band 8+ Part 1 opener: "___"',
          options: [
            'Absolutely — I’m really into acoustic music because it helps me unwind.',
            'Yes, I very like music every day.',
            'Music is very good for my heart and mind.',
          ],
          correct_index: 0,
          formula: 'be really into + Noun/V-ing + because it helps me + V1',
          explanation: 'Avoid textbook "very much" or ungrammatical "very like". "I\'m really into..." sounds natural and fluent.',
        },
        {
          informal: 'I think both sides have good points.',
          context_sentence: 'Natural Part 3 balanced stance: "___"',
          options: [
            'That’s a tough one — I’d say it largely depends on the local context.',
            'Both sides are 50-50 good and bad in my opinion.',
            'I am agree with both of them completely.',
          ],
          correct_index: 0,
          formula: 'I’d say it largely depends on + Noun / whether...',
          explanation: 'Never write/say "I am agree". Using "it largely depends on..." signals Band 8+ analytical nuance.',
        },
        {
          informal: 'In my free time I always sleep and watch TV.',
          context_sentence: 'Natural Band 8+ habit phrasing: "___"',
          options: [
            'When I have a spare afternoon, I tend to switch off with a good series.',
            'In free time I am always sleeping and seeing TV.',
            'I make sleeping whenever I do not work.',
          ],
          correct_index: 0,
          formula: 'tend to + V1 / switch off with + Noun',
          explanation: '"Tend to + V1" and "switch off" are natural idiomatic chunks; remember we "watch TV", not "see TV".',
        },
        {
          informal: 'It was very unforgettable for me.',
          context_sentence: 'Natural Part 2 reflection: "___"',
          options: [
            'Looking back, that experience left a lasting impression on me.',
            'It was very unforgettable and very memorable in my life.',
            'That day made me feel so much unforgettable.',
          ],
          correct_index: 0,
          formula: 'leave a lasting impression on + someone (never "very unforgettable")',
          explanation: '"Unforgettable" is an extreme adjective — never pair it with "very". "Left a lasting impression on me" is natural Band 8.5+.',
        },
      ],
    },
  ],
};

export const BUILTIN_OVERVIEW_HUNTER = [
  {
    id: 'ov_1',
    part: 'Task 1',
    subType: 'bar',
    title: 'Overview Hunter — UK Physical Activity by Age & Gender',
    question: 'The bar chart illustrates the proportion of adults engaging in regular physical activity in the UK in 2022, by age group and gender.',
    visual: {
      type: 'bar',
      title: 'Adults Meeting Physical Activity Guidelines in UK (%)',
      unit: '%',
      labels: ['16-24', '25-44', '45-64', '65-74', '75+'],
      series: [
        { name: 'Men', values: [68.5, 63.2, 59.8, 55.1, 38.4] },
        { name: 'Women', values: [64.1, 60.5, 56.2, 48.9, 31.2] },
      ],
    },
    options: [
      'Overall, physical activity participation declines steadily with age for both genders, and men consistently record higher rates than women across every age bracket.',
      'Overall, 68.5% of men aged 16-24 meet guidelines compared to 64.1% of women, while 75+ drops to 38.4% and 31.2%.',
      'Overall, women are more active than men in older age groups, with activity peaking around middle age.',
    ],
    correct_index: 0,
    samples_by_band: {
      '6.0': 'Overall, older people do less exercise than younger people, and men are more active than women in all age groups.',
      '7.0': 'Overall, the percentage of active adults drops as age increases for both men and women, with men consistently showing higher levels.',
      '8.0': 'Overall, physical activity participation declines steadily with age for both genders, and men consistently record higher rates across every age bracket.',
      '9.0': 'Overall, adherence to physical activity guidelines exhibits a pronounced inverse relationship with age across both sexes, with males outperforming females in every demographic cohort.',
    },
    explanation: 'Option 1 summarizes BOTH main features (age decline + men higher in every group) with ZERO granular numbers. Option 2 dumps Body-paragraph figures into the Overview, and Option 3 misreads the data.',
  },
  {
    id: 'ov_2',
    part: 'Task 1',
    subType: 'map',
    title: 'Overview Hunter — Riverside Park Redevelopment (1995 vs Today)',
    question: 'The maps show the changes that took place in Riverside Park between 1995 and the present day.',
    visual: {
      type: 'map',
      title: 'Riverside Park: 1995 vs Present Day',
      beforeLabel: '1995',
      afterLabel: 'Present Day',
      beforeFeatures: [
        'Large open woodland in the north',
        'Small gravel car park at the west entrance',
        'Single wooden footbridge over the river',
        'Open grass field in the south',
      ],
      afterFeatures: [
        'Woodland replaced partly by a visitor centre and café',
        'Expanded paved car park + cycle hub at the west entrance',
        'Modern pedestrian bridge + riverside boardwalk',
        'Children’s playground and outdoor fitness zone in the south',
      ],
    },
    options: [
      'Overall, the park has been extensively modernised from a largely natural green space into a multi-facility recreational area with expanded transport and leisure amenities.',
      'Overall, the wooden bridge was replaced and a café was built near the woodland in the north.',
      'Overall, Riverside Park remained completely unchanged except for the west car park.',
    ],
    correct_index: 0,
    samples_by_band: {
      '6.0': 'Overall, the park changed a lot between 1995 and now, and many new buildings and facilities were added.',
      '7.0': 'Overall, Riverside Park was transformed from a quiet natural area into a busier park with better parking and leisure facilities.',
      '8.0': 'Overall, the park has been extensively modernised from a largely natural green space into a multi-facility recreational area.',
      '9.0': 'Overall, Riverside Park underwent comprehensive commercialisation and infrastructural upgrading, shifting from a predominantly undeveloped woodland to a purpose-built leisure destination.',
    },
    explanation: 'Option 1 gives a true big-picture summary of transformation (natural space → modern recreational hub). Option 2 only lists two minor details, and Option 3 is factually wrong.',
  },
];

export const BUILTIN_SPEAKING_SPINS = [
  {
    id: 'spin_p1_1',
    part: 'Part 1',
    prompt: 'Do you prefer spending your weekends indoors or outdoors? Why?',
    mission: 'Use 1 contrast marker ("whereas" / "though") + 1 concrete weekend habit.',
    timeSec: 30,
    formula: 'Usually I lean towards + V-ing, though when [condition], I prefer to + V1.',
    samplesByBand: {
      '6.0': 'I prefer going outdoors on weekends because I like fresh air and meeting friends. Sometimes when it rains, I just stay at home and watch movies.',
      '7.0': 'I generally prefer spending my weekends outdoors, such as going for a walk in the park or meeting friends at a café, though I stay indoors to watch films when the weather is bad.',
      '8.0': 'Usually I lean towards spending my weekends outdoors—maybe going for an early morning run or grabbing coffee with friends—though if the weather is pouring rain, I’m happy to stay indoors and catch up on a good series.',
      '9.0': 'By and large, I’m much more inclined to spend my weekends outdoors—ideally going for an invigorating trail run or catching up with close friends over coffee—though on gloomy, torrential afternoons, I’m quite content to curl up indoors with a compelling documentary.',
    },
  },
  {
    id: 'spin_p2_1',
    part: 'Part 2',
    prompt: 'Describe a skill that took you a long time to learn. (Give a 30-second Opening + Reflection)',
    mission: 'Start with time/context ("Back when I was..."), then finish with 1 reflection phrase ("Looking back...").',
    timeSec: 35,
    formula: 'Back when I was..., I struggled with + V-ing; looking back, it taught me that...',
    samplesByBand: {
      '6.0': 'A skill that took me a long time to learn is speaking English in front of people. When I was in university, I felt very nervous, but later I joined a club and improved.',
      '7.0': 'Back when I started university, I struggled a lot with public speaking in English. After joining a debate club and practising every week, I gradually became confident. Looking back, it taught me to stay consistent.',
      '8.0': 'Back when I started university, I really struggled with public speaking in English—my voice used to shake whenever I presented. Looking back, forcing myself to join a debate club taught me that confidence comes from preparation rather than perfection.',
      '9.0': 'Back in my freshman year, presenting in English was genuinely daunting—my nerves would get the better of me before I even uttered a word. Looking back, committing to a weekly debate society didn’t merely sharpen my fluency; it fundamentally reshaped how I handle pressure.',
    },
  },
  {
    id: 'spin_p3_1',
    part: 'Part 3',
    prompt: 'Why do you think many young people change jobs more frequently than previous generations?',
    mission: 'Speak at society level (avoid "I/my") and use 1 hedging phrase ("largely because" / "tend to").',
    timeSec: 40,
    formula: 'Younger professionals tend to + V1, largely because + Clause.',
    samplesByBand: {
      '6.0': 'Young people change jobs more often today because they want higher salaries and better opportunities. Also, they can find new jobs easily on the internet.',
      '7.0': 'Younger workers tend to switch jobs more frequently mainly because they prioritise fast career growth and flexible working conditions, whereas older generations valued long-term job stability.',
      '8.0': 'I’d say younger professionals tend to switch roles more often largely because career loyalty no longer guarantees long-term security. On top of that, remote work and digital platforms make pursuing faster skill growth much easier.',
      '9.0': 'A primary driver is that lifelong tenure with a single employer has largely vanished as an economic guarantee, prompting younger cohorts to treat lateral moves as the most pragmatic route to wage progression and skill diversification.',
    },
  },
];

export const BUILTIN_SPEAKING_GAP_PUZZLES = [
  {
    id: 'gf_sp_p2',
    part: 'Part 2',
    subType: 'Part 2',
    title: 'Speaking Part 2 — Cohesive Cue Card Model',
    question: 'Describe a useful website or app that you use regularly.',
    visual: null,
    text_with_blanks:
      'One app I genuinely rely {{0}} almost every single day is Notion, which is basically an all-in-one workspace for notes and schedules.\n\nI first came {{1}} it about two years ago when a colleague recommended it during a busy project. {{2}}, it looked a bit overwhelming because of all the templates, {{3}} once I set up a simple daily to-do dashboard, it completely transformed how I organise my study.\n\nWhat makes it stand {{4}} for me is its flexibility — I can track my IELTS vocabulary on my laptop and review it on my phone {{5}} I’m commuting. Looking {{6}}, it has saved me hours of stress every week.',
    blanks: [
      { index: 0, answer: 'on', explanation: '"rely on" is a fixed verb + preposition collocation.' },
      { index: 1, answer: 'across', explanation: '"come across" is a natural phrasal verb meaning "discover by chance".' },
      { index: 2, answer: 'At first', explanation: '"At first" contrasts your initial reaction with what happened later.' },
      { index: 3, answer: 'but', explanation: '"but" naturally contrasts the initial overwhelm with how easy it became.' },
      { index: 4, answer: 'out', explanation: '"stand out" means to be noticeably better or distinctive.' },
      { index: 5, answer: 'while', explanation: '"while + S + be + V-ing" connects two simultaneous actions smoothly.' },
      { index: 6, answer: 'back', explanation: '"Looking back" is a natural Band 8+ reflection opener for Part 2.' },
    ],
    distractors: ['despite', 'about'],
  },
];

export const BUILTIN_SPEAKING_ORDER_PUZZLES = [
  {
    id: 'ord_sp_p3',
    part: 'Part 3',
    subType: 'Part 3',
    title: 'Speaking Part 3 — Analytical Answer Flow',
    question: 'Should governments invest more in public parks or in indoor sports centres?',
    visual: null,
    items: [
      { id: 'sp1', role: '1. Direct Analytical View', text: 'In my view, governments should prioritise public parks first, as they serve a much broader cross-section of the community.', note: 'Opens immediately with a clear, society-level stance.' },
      { id: 'sp2', role: '2. Explanation', text: 'Unlike membership-based gyms, open parks are free to access, meaning families, elderly residents, and students can all exercise without financial barriers.', note: 'Explains why parks reach more demographics.' },
      { id: 'sp3', role: '3. Concrete Example', text: 'For example, cities that add shaded walking paths and outdoor fitness equipment often see higher daily activity among older adults.', note: 'Supports the point with a realistic urban example.' },
      { id: 'sp4', role: '4. Nuance / Counter-perspective', text: 'That said, in regions with extreme heat or heavy rain for half the year, subsidised indoor centres are still essential so people can stay active year-round.', note: 'Adds Band 8+ nuance by acknowledging climate constraints.' },
    ],
  },
];

export const BUILTIN_SPEAKING_UPGRADE = [
  {
    id: 'upg_sp_1',
    part: 'Part 1',
    subType: 'Part 1',
    title: 'Speaking Precision & Natural Phrasing Upgrade',
    rounds: [
      {
        flawed_sentence: 'I am living in Jakarta since five years ago and I am very like the food.',
        options: [
          'I’ve been living in Jakarta for five years, and I really love the local food.',
          'I am living in Jakarta since five years, and I very like the food.',
          'I live in Jakarta from five years ago, and I am liking the food very much.',
        ],
        correct_index: 0,
        formula: 'have been + V-ing + for [duration] (ongoing from past to now); really love/like (never "very like")',
        explanation: 'Ongoing duration up to now uses Present Perfect Continuous ("I\'ve been living... for five years"), not "am living since... ago".',
      },
      {
        flawed_sentence: 'When I have free time, I usually discuss about movies with my friends.',
        options: [
          'In my spare time, I usually talk about—or debate—new films with my friends.',
          'When I have free time, I usually discuss about movies with my friends.',
          'On my free time, I am discussing movies with friends.',
        ],
        correct_index: 0,
        formula: 'discuss + Noun (NO "about") OR talk about + Noun',
        explanation: '"Discuss" is transitive and NEVER takes "about" ("discuss movies", not "discuss about movies"). Also "in my spare time" is natural Band 8+ phrasing.',
      },
    ],
  },
];
