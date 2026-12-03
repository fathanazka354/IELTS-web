export const BUILTIN_GAP_FILL_PUZZLES = [
  {
    id: 'gf_process_1',
    part: 'Task 1',
    subType: 'process',
    title: 'Process Diagram — Rainwater Harvesting & Treatment',
    question: 'The diagram illustrates how an Australian town collects and processes rainwater for domestic drinking water. Summarise the information by selecting and reporting the main features.',
    visual: {
      type: 'process',
      title: 'Rainwater Collection & Purification Process',
      steps: [
        'Rain falls onto house rooftops and flows down gutters into drains',
        'Water passes along underground pipes into a coarse water filter',
        'Filtered rainwater is directed into a large storage tank',
        'Water flows into a treatment tank where chemicals are added',
        'Purified drinking water is pumped back to households via supply pipes',
      ],
    },
    text_with_blanks:
      'The diagram illustrates how an Australian town processes rainwater for household consumption.\n\n{{0}}, rainwater is collected from rooftops and channelled through a filtration unit into a storage tank, {{1}} it is subsequently treated with chemicals to ensure it is safe to drink.\n\n{{2}}, rain falling on the roof runs down the side pipe into a drain at the base. {{3}} house connects to an underground drainage network that directs the untreated water towards a water filter. {{4}} suspended debris has been removed, the clean water enters a storage reservoir.\n\n{{5}} the water leaves storage, it enters a treatment tank {{6}} purifying chemicals are added before the drinking water is finally distributed back to homes.',
    blanks: [
      { index: 0, answer: 'Overall', explanation: '"Overall" introduces the overview paragraph summarizing the whole process before detailing each stage.' },
      { index: 1, answer: 'where', explanation: '"where" is a relative adverb referring back to the storage/treatment location ("a storage tank, where...").' },
      { index: 2, answer: 'Initially', explanation: '"Initially" clearly signals the very first physical step of the diagram.' },
      { index: 3, answer: 'Each', explanation: '"Each" precedes a singular countable noun ("Each house connects...") for subject-verb agreement.' },
      { index: 4, answer: 'Once', explanation: '"Once + present perfect" shows that one stage must finish before the next stage begins.' },
      { index: 5, answer: 'When', explanation: '"When" links two consecutive actions in time ("When the water leaves storage, it enters...").' },
      { index: 6, answer: 'in which', explanation: '"in which" (= where) formally introduces what happens inside the treatment tank.' },
    ],
    distractors: ['Despite', 'respectively'],
  },
  {
    id: 'gf_line_1',
    part: 'Task 1',
    subType: 'line',
    title: 'Line Graph — Renewable Electricity Share (2005–2025)',
    question: 'The line graph compares the percentage of electricity generated from solar and wind power in three European countries between 2005 and 2025.',
    visual: {
      type: 'line',
      title: 'Renewable Electricity Share (%)',
      unit: '%',
      labels: ['2005', '2010', '2015', '2020', '2025'],
      series: [
        { name: 'Denmark', values: [18, 26, 42, 54, 66] },
        { name: 'Germany', values: [10, 17, 29, 39, 48] },
        { name: 'Spain', values: [12, 19, 24, 31, 41] },
      ],
    },
    text_with_blanks:
      'The line graph compares the proportion of electricity produced from solar and wind sources in Denmark, Germany, and Spain over a 20-year period.\n\n{{0}}, all three nations experienced steady upward growth, {{1}} Denmark consistently maintaining the highest share throughout the period.\n\nIn 2005, renewable generation {{2}} 18% of Denmark’s electricity, compared with 10% and 12% in Germany and Spain {{3}}. Over the following decade, Denmark’s figure climbed sharply, {{4}} 42% by 2015. {{5}}, growth in Spain was more moderate, rising gradually to just under a quarter.\n\nBy 2025, Denmark’s renewable share had surged to 66%, {{6}} Germany and Spain reached 48% and 41%.',
    blanks: [
      { index: 0, answer: 'Overall', explanation: '"Overall" starts the summary of main trends without citing granular numbers.' },
      { index: 1, answer: 'with', explanation: '"with + noun + V-ing" ("with Denmark... maintaining") is a Band 8.0+ participial structure.' },
      { index: 2, answer: 'accounted for', explanation: '"accounted for + percentage" is the classic Task 1 collocation meaning "made up / represented".' },
      { index: 3, answer: 'respectively', explanation: '"respectively" pairs Germany and Spain in exact order with 10% and 12%.' },
      { index: 4, answer: 'reaching', explanation: 'Participle clause ", reaching 42%" concisely adds an endpoint figure.' },
      { index: 5, answer: 'By contrast', explanation: '"By contrast" highlights the slower trajectory in Spain compared with Denmark.' },
      { index: 6, answer: 'whereas', explanation: '"whereas" joins two contrasting clauses smoothly in one complex sentence.' },
    ],
    distractors: ['despite of', 'At last'],
  },
  {
    id: 'gf_task2_1',
    part: 'Task 2',
    subType: 'opinion',
    title: 'Task 2 Opinion — Public Transport vs. New Roads',
    question: 'Some people argue that governments should invest public money in railways and buses rather than building new roads. To what extent do you agree or disagree?',
    visual: null,
    text_with_blanks:
      'Traffic congestion has become a pressing challenge in modern cities, prompting debate over whether state budgets should prioritise public transit over expanding road networks. I strongly agree that investing in rail and bus systems is far more sustainable.\n\n{{0}}, upgrading public transport directly reduces the number of private vehicles on the road. {{1}} reliable underground trains and express buses are affordable, commuters are much more likely to leave their cars at home, {{2}} lowers carbon emissions and inner-city gridlock.\n\n{{3}}, constructing wider motorways rarely solves congestion in the long run {{4}} the phenomenon of induced demand. Adding extra lanes temporarily eases traffic, {{5}} it soon attracts more drivers, quickly returning roads to saturation.\n\n{{6}}, prioritising efficient public transport delivers lasting environmental and economic benefits that road expansion alone cannot match.',
    blanks: [
      { index: 0, answer: 'First and foremost', explanation: '"First and foremost" introduces the primary body argument clearly and formally.' },
      { index: 1, answer: 'Provided that', explanation: '"Provided that" introduces a logical condition ("If/as long as reliable trains are affordable...").' },
      { index: 2, answer: 'which', explanation: '", which lowers..." creates a non-defining relative clause referring to the entire preceding idea.' },
      { index: 3, answer: 'Conversely', explanation: '"Conversely" transitions cleanly to the contrasting flaw of building new roads.' },
      { index: 4, answer: 'owing to', explanation: '"owing to + noun phrase" ("owing to the phenomenon...") is an accurate academic cause-preposition.' },
      { index: 5, answer: 'yet', explanation: '"yet" contrasts the temporary relief with the long-term outcome.' },
      { index: 6, answer: 'In conclusion', explanation: '"In conclusion" cleanly signals the final restatement of position.' },
    ],
    distractors: ['because of that', 'Moreover'],
  },
];

export const BUILTIN_ORDER_PUZZLES = [
  {
    id: 'ord_pie_1',
    part: 'Task 1',
    subType: 'pie',
    title: 'Pie Chart Structure — Household Energy Use',
    question: 'The pie charts compare average household energy consumption and greenhouse gas emissions in an average Australian home.',
    visual: {
      type: 'pie',
      title: 'Australian Household Energy Use (%)',
      unit: '%',
      labels: ['Heating', 'Water Heating', 'Appliances', 'Cooling & Lighting'],
      series: [{ name: 'Share', values: [42, 30, 15, 13] }],
    },
    items: [
      { id: 's1', role: '1. Introduction', text: 'The pie chart breaks down how electricity and gas are distributed across four main domestic uses in an average Australian household.', note: 'Paraphrases the task prompt immediately without copying it word-for-word.' },
      { id: 's2', role: '2. Overview', text: 'Overall, temperature control and water heating dominate household energy demand, whereas cooling and lighting together account for only a small fraction.', note: 'Summarizes the biggest vs smallest categories with NO specific percentages.' },
      { id: 's3', role: '3. Body 1 (Major Shares)', text: 'Specifically, space heating constitutes the single largest share at 42%, followed closely by water heating at nearly a third (30%).', note: 'Moves into Body 1 with exact figures for the dominant categories.' },
      { id: 's4', role: '4. Body 1 (Comparison)', text: 'Combined, these two thermal needs consume almost three-quarters of total residential energy.', note: 'Synthesizes the data (42% + 30% = 72% ≈ nearly three-quarters) for Band 8+ Task Achievement.' },
      { id: 's5', role: '5. Body 2 (Minor Shares)', text: 'By contrast, household appliances make up just 15%, while cooling and lighting represent the smallest proportion at 13%.', note: 'Contrasts the remaining smaller categories to finish cleanly.' },
    ],
  },
  {
    id: 'ord_task2_1',
    part: 'Task 2',
    subType: 'discussion',
    title: 'Task 2 Body Paragraph — PEEL Cohesion Builder',
    question: 'Some people think remote work benefits employees, while others believe it weakens teamwork. Discuss both views and give your opinion.',
    visual: null,
    items: [
      { id: 'p1', role: '1. Topic Sentence', text: 'Admittedly, working remotely can erode spontaneous collaboration and make mentoring junior staff more difficult.', note: 'Clear topic sentence introducing the central drawback of remote work.' },
      { id: 'p2', role: '2. Explanation (Why)', text: 'In a traditional office, colleagues frequently exchange quick ideas face-to-face, which builds mutual trust and speeds up problem-solving.', note: 'Explains the mechanism behind why physical presence matters.' },
      { id: 'p3', role: '3. Contrast / Impact', text: 'When teams rely exclusively on scheduled video calls, however, minor questions often go unasked and newer employees may feel isolated.', note: 'Develops the consequence with cohesive linking ("however").' },
      { id: 'p4', role: '4. Concrete Example', text: 'For instance, recent surveys of technology firms show that newly hired graduates take longer to adapt when onboarded entirely online.', note: 'Grounds the abstract claim with a plausible real-world example.' },
      { id: 'p5', role: '5. Mini-Conclusion / Link', text: 'Nevertheless, adopting a hybrid schedule can preserve these collaborative benefits without sacrificing flexibility.', note: 'Links the paragraph smoothly to a balanced position.' },
    ],
  },
];

export const BUILTIN_UPGRADE_CHALLENGES = [
  {
    id: 'upg_task1_1',
    part: 'Task 1',
    subType: 'bar',
    title: 'Task 1 Precision & Grammar Upgrade Challenge',
    rounds: [
      {
        flawed_sentence: 'Despite of the sharp rise in 2015, sales were decrease dramatically in 2020.',
        options: [
          'Despite the sharp rise in 2015, sales decreased dramatically in 2020.',
          'Despite of the sharp rise in 2015, sales decreased dramatically in 2020.',
          'Although the sharp rise in 2015, sales were decreasing dramatically in 2020.',
        ],
        correct_index: 0,
        formula: 'despite + Noun Phrase (never "despite of"); active past verb: sales decreased',
        explanation: '"Despite" is never followed by "of", and "although" requires a full clause (S+V). Also "decrease" should be active past ("decreased"), not "were decrease".',
      },
      {
        flawed_sentence: 'The number of commuters using rail was significantly grow from 20% to 45%.',
        options: [
          'The percentage of commuters using rail grew significantly from 20% to 45%.',
          'The number of commuters using rail grew significantly from 20% to 45%.',
          'The amount of commuters using rail was significantly growing from 20% to 45%.',
        ],
        correct_index: 0,
        formula: 'percentage / proportion of + plural noun (for %); number of + plural countable noun (for counts)',
        explanation: 'When citing percentages (20% to 45%), use "percentage/proportion of", not "number of" or "amount of". And "grew" is simple past active.',
      },
      {
        flawed_sentence: 'Germany produced 48% renewable energy, while Spain was 41% in 2025.',
        options: [
          'Germany generated 48% of its energy from renewables, compared with 41% in Spain in 2025.',
          'Germany produced 48% renewable energy, while Spain was 41% in 2025.',
          'Germany generated 48%, meanwhile Spain was only 41% in 2025.',
        ],
        correct_index: 0,
        formula: 'X generated [figure], compared with [figure] in Y (parallel comparison)',
        explanation: '"Spain was 41%" compares a country to a percentage (faulty parallelism). Using "compared with 41% in Spain" keeps the comparison accurate and natural.',
      },
    ],
  },
  {
    id: 'upg_task2_1',
    part: 'Task 2',
    subType: 'opinion',
    title: 'Task 2 Collocation & Syntax Upgrade Challenge',
    rounds: [
      {
        flawed_sentence: 'Governments should give attention to improve public education so young people can success.',
        options: [
          'Governments should prioritise improving public education so that young people can succeed.',
          'Governments should pay attention to improve public education so young people can success.',
          'Governments should give attention for improving public education for young people to success.',
        ],
        correct_index: 0,
        formula: 'prioritise + V-ing / pay attention to + V-ing; modal "can" + base verb (succeed)',
        explanation: '"Success" is a noun; after "can" you need the verb "succeed". Also "pay attention to" takes a noun/gerund ("to improving"), and "prioritise improving" is higher-register academic style.',
      },
      {
        flawed_sentence: 'Social media plays an important role to connect people, but it also makes harm on mental health.',
        options: [
          'Social media plays a pivotal role in connecting people, yet it can also harm mental health.',
          'Social media plays an important role for connect people, but it also makes harm to mental health.',
          'Social media plays an important role in connecting people, yet it also makes harm on mental health.',
        ],
        correct_index: 0,
        formula: 'play a [pivotal/crucial] role in + V-ing; harm + Noun (or cause harm to + Noun)',
        explanation: 'The exact collocation is "play a role in + V-ing" (not "to connect"), and in English we "cause harm to" or use "harm" directly as a verb — never "make harm on".',
      },
    ],
  },
];
