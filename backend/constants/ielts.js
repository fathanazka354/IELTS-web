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

const TASK1_CHART_TYPES = ['line', 'bar', 'pie', 'table', 'process'];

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
  roundIeltsBand,
  pickRandomTopics,
  pickRandomTopic,
};
