const CRITERIA = {
  writing: 'Task Achievement/Response, Coherence & Cohesion, Lexical Resource, Grammatical Range & Accuracy',
  speaking: 'Fluency & Coherence, Lexical Resource, Grammatical Range & Accuracy, Pronunciation',
};

const IELTS_TOPICS = [
  'Work & Career',
  'Study & Education',
  'Hometown & Neighbourhood',
  'Technology & AI',
  'Environment & Climate Change',
  'Health & Lifestyle',
  'Public Transport & Urban Cities',
  'Travel & Tourism',
  'Culture & Traditions',
  'Media, News & Social Networks',
  'Family & Relationships',
  'Hobbies & Free Time',
  'Shopping & Consumer Habits',
  'Arts, Music & Entertainment',
  'Science & Innovation',
  'Crime, Law & Public Policy',
  'Economy & Globalisation',
  'Housing & Architecture',
  'Food, Diet & Agriculture',
  'Language & Communication',
];

const TASK1_CHART_TYPES = ['line', 'bar', 'pie', 'table', 'process', 'map', 'mixed'];

const WRITING_SUBTYPES = {
  'Task 1': [
    { id: 'line', label: 'Line Graph', desc: 'Trends & changes over time' },
    { id: 'bar', label: 'Bar Chart', desc: 'Comparisons across categories & age groups' },
    { id: 'pie', label: 'Pie Chart', desc: 'Proportions & percentage shares' },
    { id: 'table', label: 'Tables', desc: 'Multi-row figures & comparisons' },
    { id: 'process', label: 'Process / Diagram', desc: 'Sequential stages & passive voice' },
    { id: 'map', label: 'Map Comparison', desc: 'Spatial changes between two periods' },
    { id: 'mixed', label: 'Mixed / Double Charts', desc: 'Two linked visuals (e.g. Bar + Pie)' },
  ],
  'Task 2': [
    { id: 'opinion', label: 'Opinion (Agree / Disagree)', desc: 'Clear single stance with developed reasons' },
    { id: 'discussion', label: 'Discussion (Both Views)', desc: 'Examine both perspectives + own opinion' },
    { id: 'problem_solution', label: 'Problem & Solution', desc: 'Root causes & practical measures' },
    { id: 'advantages_disadvantages', label: 'Advantages & Disadvantages', desc: 'Weigh benefits against drawbacks' },
    { id: 'two_part', label: 'Two-Part / Direct Questions', desc: 'Address two distinct analytical prompts' },
  ],
};

function roundIeltsBand(score) {
  return Math.round(score * 2) / 2;
}

function pickRandomTopics(count, excludes = []) {
  const excluded = new Set(excludes);
  const pool = IELTS_TOPICS.filter((t) => !excluded.has(t));
  const source = pool.length >= count ? pool : [...IELTS_TOPICS];
  const picked = [];

  while (picked.length < count && source.length > 0) {
    const idx = Math.floor(Math.random() * source.length);
    picked.push(source.splice(idx, 1)[0]);
  }
  return picked;
}

function pickRandomTopic(exclude) {
  return pickRandomTopics(1, exclude ? [exclude] : [])[0];
}

module.exports = {
  CRITERIA,
  IELTS_TOPICS,
  TASK1_CHART_TYPES,
  WRITING_SUBTYPES,
  roundIeltsBand,
  pickRandomTopics,
  pickRandomTopic,
};
