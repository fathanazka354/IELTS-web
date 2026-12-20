const { pickRandomTopic } = require('../constants/ielts');
const { createApiError, runPrompt } = require('./aiClient');

const FASTTRACK_TAXONOMY_GUIDE = `
Use this EXACT IELTS Writing Task 2 question-analysis taxonomy:
1. THEME (tema):
   - "opinion": Expresses a viewpoint (default). Bridging e.g. "Some people feel/believe...", "It is believed...", "appears to be...", "is often considered..."
   - "notion": Suggestion/proposal to implement an opinion. Bridging e.g. "It would be better for us to...", "It is suggested that...", "should...", "propose to..."
   - "phenomenon": Implementation/realization/trend happening now. Bridging e.g. "has now become popular", "are replacing", "is increasing", "Many people today find that..."
   - "problem": Problem/concern arising from a phenomenon. Bridging e.g. "continues to be a concern", "are worried about", "is a serious problem"
2. ORGANIZING WORDS (OW) & RESTRICTING TERMS (RT):
   - OW: TRUE core subject and predicate of the topic (NOT the bridging clause like "It is believed that" or "appears to").
   - RT: All modifiers (determiners, numbers, comparisons, adjectives, nouns, prepositional phrases, adjective clauses, adverbs) and context/stakeholder limits.
3. PROMPT CATEGORY (promptCategory) & SUBTYPE (promptSubType):
   - "ideas":
     - "causes_effects" (Causes Effects)
     - "causes_solutions_causes" (Problems Solutions – Causes & Solutions to Causes)
     - "causes_solutions_issue" (Problems Solutions – Causes & Solutions to Issue)
     - "effects_solutions_effects" (Problems Solutions – Effects & Solutions to Effects)
     - "effects_solutions_issue" (Problems Solutions – Effects & Solutions to Issue)
     - "others" (e.g. "What could be the benefits and drawbacks?" without "outweigh")
   - "evaluation":
     - "discussion" (Discuss Both Views — no explicit personal opinion asked)
     - "agree_disagree" (To what extent do you agree/disagree?)
     - "adv_outweigh_disadv" (Do the advantages outweigh the disadvantages?)
     - "pos_neg" (Is this a positive or negative development?)
     - "combination" (Discuss both views AND give your own opinion)
   - "ideas_evaluation":
     - "ideas_then_eval" (Ask for other ideas first, then evaluate which is most important)
   - "evaluation_ideas":
     - "eval_then_ideas" (Evaluate one idea/effectiveness first, then propose other ways)
4. POINT OF VIEW (povCount & whosePov):
   - "one" ("yours"): Ideas Task, Do Advantages Outweigh Disadvantages, Ideas–Eval, Eval–Ideas
   - "two" ("side_a_b"): Discuss Both Views (without personal opinion)
   - "two" ("yours_opposing"): Agree vs Disagree, Positive vs Negative Development
   - "three" ("side_a_b_yours"): Combination (Discuss Both Views and Give Your Opinion)
`;

function resolveLang(feedbackLanguage) {
  const clean = String(feedbackLanguage || '').trim().slice(0, 48);
  return clean || 'Bahasa Indonesia';
}

async function analyzeOrGenerateFastTrack({ customQuestion = '', topic = 'random', targetCategory = '', feedbackLanguage } = {}) {
  const cleanCustom = String(customQuestion || '').trim();
  const lang = resolveLang(feedbackLanguage);
  const chosenTopic = !topic || topic === 'random' ? pickRandomTopic() : topic;

  const taskBlock = cleanCustom
    ? `Analyze this exact IELTS Writing Task 2 question submitted by the student:\n"""${cleanCustom}"""\nSplit it cleanly into "topicText" (background/topic sentences) and "promptText" (instruction question sentences).`
    : `Create 1 fresh, authentic IELTS Academic Writing Task 2 question on the topic "${chosenTopic}"${
        targetCategory ? ` matching prompt category "${targetCategory}"` : ''
      }. Include varied Theme (Opinion, Notion, Phenomenon, or Problem) and split cleanly into "topicText" and "promptText".`;

  const prompt = `You are a certified IELTS Writing Task 2 instructor.
${FASTTRACK_TAXONOMY_GUIDE}

${taskBlock}

CRITICAL RULES:
- Identify "theme", "bridgingPhrases" (exact phrases from topicText), "organizingSummary", "restrictingSummary".
- Provide "coreKeywords" (3-6 exact lowercase words from topicText that represent the true OW core subject+predicate) and "restrictingKeywords" (3-7 exact lowercase words from topicText/promptText that restrict scope/actors).
- Identify exact "promptCategory", "promptSubType", "povCount", and "whosePov" strictly from the IDs above.
- Write "explanation" in clear, concise ${lang} explaining the 4 aspects (Tema + Bridging, OW vs RT, Prompt Type + Subtype, and POV).
- Provide "sampleIdeas": {"body1":"","body2":"","stance":""} in ${lang} (mixed with key English terms where helpful).

Reply with ONLY valid JSON, no markdown:
{"source":"${cleanCustom ? 'Custom Task 2 Analysis' : 'AI Generated · Writing Task 2'}","topicLabel":"","topicText":"","promptText":"","theme":"opinion","bridgingPhrases":[""],"organizingSummary":"","restrictingSummary":"","coreKeywords":[""],"restrictingKeywords":[""],"promptCategory":"evaluation","promptSubType":"combination","povCount":"three","whosePov":"side_a_b_yours","explanation":"","sampleIdeas":{"body1":"","body2":"","stance":""}}`;

  return runPrompt(prompt);
}

async function generateImitativePair({ topic = 'random', feedbackLanguage } = {}) {
  const chosenTopic = !topic || topic === 'random' ? pickRandomTopic() : topic;
  const lang = resolveLang(feedbackLanguage);

  const prompt = `You are a certified IELTS Writing Task 2 instructor creating an "Imitative Writing" adaptation exercise.
${FASTTRACK_TAXONOMY_GUIDE}

Create an authentic Model Essay & Target Question pair on topic "${chosenTopic}" where:
- The CORE Body 1 & Body 2 ideas stay IDENTICAL, so the student ONLY changes: (1) Introduction (Tema + OW/RT + Thesis Statement), (2) Collocation / Reporting View / Bridging connectors, and (3) Evaluation & Conclusion (matching the new Prompt Type, POV & Impersonal Style).
- Make the Model Question and Target Question meaningfully DIFFERENT in Prompt Type and/or POV (for example: Advantages Outweigh Disadvantages [One POV] -> Discuss Both Views and Give Your Opinion [Three POV], OR Outweigh [Phenomenon] -> Agree/Disagree [Notion], OR Discuss Both Views [Two POV] -> Combination PRO [Three POV]).

Use placeholder "{{B1_MID}}" inside "body1Core" right before the second main idea where the student inserts the mid-body connector + RV.

Reply with ONLY valid JSON, no markdown (write explanations/hints/notes in ${lang}, keep essay English parts in natural Band 7.5+ British/International English):
{
  "title": "",
  "sourceLabel": "AI Generated · Imitative Writing",
  "modelQuestion": "",
  "modelAspects": {"theme":"","owRt":"","promptType":"","pov":""},
  "targetQuestion": "",
  "targetAspects": {"theme":"","owRt":"","promptType":"","pov":""},
  "body1Core": "... {{B1_MID}} ...",
  "body2Core": "...",
  "modelIntro": "",
  "modelBody1Open": "",
  "modelBody1Mid": "",
  "modelBody2Open": "",
  "modelConclusion": "",
  "slots": {
    "intro": {"label":"1. Introduction (Tema + OW/RT + Thesis Statement baru)","hint":"","placeholder":""},
    "body1Open": {"label":"2a. Body 1 Opening — Collocation & Reporting View","hint":"","placeholder":""},
    "body1Mid": {"label":"2b. Body 1 Mid Connector — Bridging + RV","hint":"","placeholder":""},
    "body2Open": {"label":"2c. Body 2 Opening — Collocation, RV & Evaluation","hint":"","placeholder":""},
    "conclusion": {"label":"3. Evaluation / Conclusion (Impersonal Style + Balanced Stance)","hint":"","placeholder":""}
  },
  "reference": {
    "intro": "",
    "body1Open": "",
    "body1Mid": "",
    "body2Open": "",
    "conclusion": "",
    "notes": ["","",""]
  }
}`;

  const out = await runPrompt(prompt);
  if (!out?.targetQuestion || !out?.body1Core || !out?.reference) {
    throw createApiError(502, 'AI gagal menyiapkan pasangan soal Imitative Writing yang lengkap.');
  }
  return out;
}

async function reviewImitativeAttempt({
  pair = {},
  attempt = {},
  feedbackLanguage,
} = {}) {
  const lang = resolveLang(feedbackLanguage);
  if (!attempt || (!attempt.intro && !attempt.body1Open && !attempt.body2Open && !attempt.conclusion)) {
    throw createApiError(400, 'Isi minimal Introduction, Collocation/RV, atau Evaluation sebelum meminta review AI.');
  }

  const prompt = `You are a strict, encouraging IELTS Writing Task 2 tutor evaluating an IMITATIVE WRITING adaptation.
Remember: the student should ONLY adapt (1) Introduction, (2) Collocation / Reporting View / Bridging, and (3) Evaluation & Conclusion — keeping the core body arguments unchanged!

Target Question:
"""${pair.targetQuestion || ''}"""
Target 4 Aspects:
- Theme: ${pair.targetAspects?.theme || ''}
- OW / RT: ${pair.targetAspects?.owRt || ''}
- Prompt Type: ${pair.targetAspects?.promptType || ''}
- POV: ${pair.targetAspects?.pov || ''}

Reference Adapted Version (for calibration, accept valid academic synonyms!):
- Intro: ${pair.reference?.intro || ''}
- Body 1 Open: ${pair.reference?.body1Open || ''}
- Body 1 Mid: ${pair.reference?.body1Mid || ''}
- Body 2 Open: ${pair.reference?.body2Open || ''}
- Conclusion: ${pair.reference?.conclusion || ''}

Student's Submitted Edits:
- Intro: """${attempt.intro || '(kosong)'}"""
- Body 1 Open (Collocation/RV/BR): """${attempt.body1Open || '(kosong)'}"""
- Body 1 Mid (Connector/RV): """${attempt.body1Mid || '(kosong)'}"""
- Body 2 Open (Collocation/RV/Eval): """${attempt.body2Open || '(kosong)'}"""
- Conclusion (Evaluation/Impersonal Style): """${attempt.conclusion || '(kosong)'}"""

Evaluate strictly against the 4 Writing Task 2 analysis aspects:
1. Tema & Bridging (did they match ${pair.targetAspects?.theme || 'target theme'}?)
2. Organizing Words & Restricting Terms (did they keep the true OW & important RT in intro/conclusion?)
3. Prompt Type (did Thesis & Evaluation answer the exact prompt without off-prompt words like "outweigh" on an agree/disagree task?)
4. Point of View (correct Reporting View vs direct writer view / Impersonal Style?)

Write ALL feedback & tips in clear, constructive ${lang}; keep "improved" text in natural Band 8.0+ English.
Reply with ONLY valid JSON, no markdown:
{
  "overallScore": 0,
  "verdict": "",
  "aspectChecks": [
    {"aspect":"Tema & Bridging","status":"ok","comment":""},
    {"aspect":"Organizing Words & Restricting Terms","status":"ok","comment":""},
    {"aspect":"Type of Prompt","status":"ok","comment":""},
    {"aspect":"Point of View (RV / IP)","status":"ok","comment":""}
  ],
  "partFeedback": {
    "intro": {"score": 0, "feedback": "", "improved": ""},
    "collocation": {"score": 0, "feedback": "", "improved": ""},
    "evaluation": {"score": 0, "feedback": "", "improved": ""}
  }
}
("status" must be "ok", "warn", or "bad"; scores are integers from 1 to 10; "overallScore" is integer 0 to 100.)`;

  return runPrompt(prompt);
}

module.exports = {
  analyzeOrGenerateFastTrack,
  generateImitativePair,
  reviewImitativeAttempt,
};
