const { config } = require('../config/env');
const { CRITERIA } = require('../constants/ielts');

function getDefaultFrameworkHint(type, part) {
  if (type === 'writing' && part === 'Task 1') {
    return 'Use 4 sections: 1) introduction ("Introduction" — paraphrase the prompt: chart type, subject, place/categories, time period), 2) overview ("Overview" — summarize 2-3 key overall trends/extremes WITHOUT specific numbers), 3) body1 ("Body Paragraph 1" — group 1 with accurate figures & comparisons), 4) body2 ("Body Paragraph 2" — group 2 with contrasts/comparisons).';
  }
  if (type === 'writing' && part === 'Task 2') {
    return 'Use 4 sections: 1) introduction ("Introduction" — paraphrase the topic + clear thesis/position), 2) body1 ("Body Paragraph 1" — topic sentence + logical cause/effect explanation + concrete example + mini-link), 3) body2 ("Body Paragraph 2" — second argument or balanced counter-argument/rebuttal + example), 4) conclusion ("Conclusion" — restate position & summarize main points with NO new ideas).';
  }
  if (type === 'speaking' && part === 'Part 1') {
    return 'Use 3 sections: 1) direct ("1. Direct Answer" — answer directly and naturally in 1 clear sentence, never just yes/no), 2) reason ("2. Reason & Detail" — explain why or give context in 1-2 sentences), 3) example ("3. Mini Example / Contrast" — add a concrete personal detail, habit, or past-vs-present contrast).';
  }
  if (type === 'speaking' && part === 'Part 2') {
    return 'Use 3 sections: 1) opening ("1. Opening & Context" — introduce the subject, when/where, and initial impression), 2) story ("2. Core Story & Cue Card Bullets" — cover all cue card points vividly with specific details), 3) reflection ("3. Reflection & Explanation (and explain...)" — deep personal meaning, impact, or lesson learned for Band 7.5+).';
  }
  return 'Use 3 sections: 1) stance ("1. Analytical View" — broad, society-level direct answer, not just personal), 2) analysis ("2. Reason & Broader Example" — cause-effect analysis + real-world/societal example), 3) nuance ("3. Nuance & Counter-perspective" — acknowledge another side, condition, or long-term implication).';
}

function buildTargetGuidance(targetBand) {
  if (!targetBand) {
    return 'Target level: Above-average Band 7.5+ standard. Coach with strictness, precision, and high academic standards.';
  }
  const num = Number(targetBand);
  const strictness =
    num >= 7.5
      ? 'VERY STRICT examiner/tutor standard: reject vague generalizations, repetitive vocabulary, missing nuances, or subtle grammar/article/preposition errors.'
      : 'Clear, structured examiner/tutor standard ensuring solid coherence, accuracy, and clear task coverage.';
  return `Candidate Target Band: Band ${targetBand}. ${strictness}`;
}

function resolvePracticeLang(feedbackLanguage) {
  const clean = String(feedbackLanguage || '').trim().slice(0, 48);
  return clean || 'English';
}

function buildPracticeBrainstormPrompt({ type, part, question, topic, targetBand, brainstorm, visual, hasImage, feedbackLanguage }) {
  const lang = resolvePracticeLang(feedbackLanguage);
  const visualBlock = !hasImage && visual ? `\nChart/Visual data:\n${JSON.stringify(visual)}` : '';
  const imageRule = hasImage
    ? '\nCRITICAL: Inspect the attached Task 1 chart/diagram image carefully and base ALL observations, trend suggestions, data groupings, and response options strictly on the attached image.'
    : '';

  const isTask2 = type === 'writing' && part === 'Task 2';
  const bandLabel = targetBand || '7.5';
  const task2ExtraRules = isTask2
    ? `
- Because this is Writing Task 2, ALSO include "observation_checks": an array of EXACTLY 4 objects evaluating the student's Initial Observation (if any field was left blank, mark status "bad" and show the expected answer):
  1) "1. Tema & Bridging" (Theme: Opinion / Notion / Phenomenon / Problem + exact bridging phrases from the prompt)
  2) "2. Organizing Words & Restricting Terms" (True core subject+predicate vs modifiers/limits)
  3) "3. Type of Prompt" (Ideas Task / Evaluation Task / Ideas-Evaluation / Evaluation-Ideas + exact subtype)
  4) "4. Point of View (POV)" (One Person's / Two People's / Three People's POV + Whose POV)
  Each object: {"aspect":"","status":"ok|warn|bad","user_answer":"","expected":"","feedback":""}.
- ALSO include "imitative_exercise": a Band ${bandLabel} Imitative Writing adaptation exercise on this exact topic ("${topic || 'General'}") where a Model Essay with a DIFFERENT prompt type or POV (e.g. if target is Agree/Disagree, make model Discussion or Outweigh; if target is Combination, make model Outweigh) is adapted to match the target question's 4 aspects.
  CRITICAL ANTI-DUPLICATION RULES for "imitative_exercise":
  * "model_body1_open", "model_body1_mid", and "model_body2_open" MUST be ONLY short 4-12 word framing/bridging/Reporting-View phrases (e.g. "On the one hand, proponents argue that", "Moreover, it might be said that", "On the other hand, opponents contend that"). NEVER put full paragraphs or "{{B1_MID}}" inside them!
  * "body1_core" MUST start directly with the argument clause AFTER "model_body1_open" (lowercase first letter if continuing after "that", e.g. "engaging in difficult activities... {{B1_MID}} tackling demanding tasks..."), and MUST contain "{{B1_MID}}" EXACTLY ONCE between idea 1 and idea 2.
  * "body2_core" MUST start directly with the argument clause AFTER "model_body2_open" with NO repetition of "model_body2_open".
  * "reference.body1_open", "reference.body1_mid", and "reference.body2_open" MUST also be ONLY short 4-12 word framing/bridging/RV phrases that connect grammatically to "body1_core" and "body2_core".
  JSON shape: {"target_band":"${bandLabel}","model_question":"","model_intro":"","model_body1_open":"","model_body1_mid":"","model_body2_open":"","model_conclusion":"","body1_core":"... {{B1_MID}} ...","body2_core":"...","reference":{"intro":"","body1_open":"","body1_mid":"","body2_open":"","conclusion":"","notes":[""]}}.`
    : '';

  const task2JsonFields = isTask2
    ? `,"observation_checks":[{"aspect":"","status":"ok","user_answer":"","expected":"","feedback":""}],"imitative_exercise":{"target_band":"${bandLabel}","model_question":"","model_intro":"","model_body1_open":"","model_body1_mid":"","model_body2_open":"","model_conclusion":"","body1_core":"","body2_core":"","reference":{"intro":"","body1_open":"","body1_mid":"","body2_open":"","conclusion":"","notes":[""]}}`
    : '';

  return `You are an elite Band 8.5+ IELTS ${type === 'writing' ? 'Writing' : 'Speaking'} Coach guiding a student step-by-step in ENGLISH-ONLY GUIDED PRACTICE MODE.
Task: ${type} - ${part} | Topic: ${topic || 'General'}
${buildTargetGuidance(targetBand)}
Criteria: ${CRITERIA[type]}
${getDefaultFrameworkHint(type, part)}${imageRule}

Prompt:
"""${question}"""${visualBlock}

Student's Brainstorming Input:
"""${(brainstorm || '').trim() || '(No brainstorming notes entered yet; help the student get started with strong above-average angles.)'}"""

IMPORTANT PEDAGOGICAL RULES:
- DO NOT write a complete finished essay or full ready-made speech yet! Teach the student how to think, plan, and structure first so they build their own answer in the next step.
- Evaluate the student's brainstorming honestly against ${targetBand ? `Band ${targetBand}` : 'Band 7.5+'}.${
    isTask2
      ? ' Explicitly verify whether each of the 4 Initial Observation aspects (Tema & Bridging, OW & RT, Type of Prompt, POV) is accurate.'
      : ''
  }
- Give rich, concrete, above-average ideas ("elevated_ideas"): point out compelling angles, hidden data contrasts/groupings (for Task 1), nuanced arguments/real-world mechanisms (for Task 2 / Speaking Part 3), or vivid sensory details (for Speaking Part 2) that push an answer above average.
- Give 3 distinct "response_options" the student can choose from (each with a clear strategy/angle, why it scores well, and 2-3 bullet points — NOT full paragraphs).
- Give "framework": teach what EVERY section must accomplish ("what_to_do"), what traps to avoid ("avoid_mistakes"), 2-3 sentence structure formulas ("sentence_formulas"), and 2-3 useful starter phrases ("starter_phrases").
- Give "grammar_formulas": 4-6 practical "word X + word Y" grammar/collocation rules tailored to this exact task (e.g., "account for + %", "despite + Noun / V-ing", "contribute to + Noun / V-ing", "tend to + V1", "There was a [adj] surge in + [noun]").
- Give "key_collocations": 5-7 Band 7.5+ collocations & academic/natural phrases for this topic.${task2ExtraRules}

Reply with ONLY valid JSON, no markdown:
{"brainstorm_feedback":"","elevated_ideas":[""],"response_options":[{"id":"opt1","label":"","angle_summary":"","why_high_band":"","key_points":[""]}],"framework":[{"key":"","title":"","what_to_do":"","avoid_mistakes":"","sentence_formulas":[""],"starter_phrases":[""]}],"grammar_formulas":[{"pattern":"","rule":"","example":"","avoid":""}],"key_collocations":[{"collocation":"","meaning_and_usage":"","example":""}]${task2JsonFields}}
CRITICAL LANGUAGE RULE: Write ALL coaching feedback, explanations, rules, warnings, and option descriptions in natural, clear ${lang}; keep English IELTS phrases ("sentence_formulas", "starter_phrases", "pattern", "example", "avoid", "collocation") in natural English.`;
}

function buildPracticeCheckPrompt({
  type,
  part,
  question,
  topic,
  targetBand,
  selectedOption,
  sections = [],
  targetSectionKey,
  visual,
  hasImage,
  hasAudio,
  feedbackLanguage,
}) {
  const lang = resolvePracticeLang(feedbackLanguage);
  const visualBlock = !hasImage && visual ? `\nChart/Visual data:\n${JSON.stringify(visual)}` : '';
  const imageRule = hasImage
    ? '\nCRITICAL: Base all Task 1 data accuracy checks strictly on the attached image.'
    : '';
  const audioRule = hasAudio
    ? '\nAudio practice recording(s) are attached for Speaking sections where the student recorded voice. Include specific delivery/pronunciation observations in your coaching.'
    : '';

  const sectionBlock = sections
    .map((s) => {
      const flag = targetSectionKey && s.key === targetSectionKey ? ' [FOCUS SECTION TO CHECK]' : '';
      return `Section "${s.key}" (${s.title})${flag}:\n"""${(s.draft || '').trim() || '[Empty]'}"""`;
    })
    .join('\n\n');

  const focusNote = targetSectionKey
    ? `Check ONLY the requested focus section "${targetSectionKey}" in detail (while considering surrounding sections for coherence).`
    : 'Check EVERY non-empty section listed below in detail, and flag any empty/missing section.';

  return `You are a strict Band 8.5+ IELTS ${type === 'writing' ? 'Writing' : 'Speaking'} Coach checking a student's section-by-section draft in ENGLISH-ONLY GUIDED PRACTICE MODE.
Task: ${type} - ${part} | Topic: ${topic || 'General'}
${buildTargetGuidance(targetBand)}
${getDefaultFrameworkHint(type, part)}
Chosen Strategy/Option: ${selectedOption || 'Student custom approach'}${imageRule}${audioRule}

Prompt:
"""${question}"""${visualBlock}

Student Section Drafts:
${sectionBlock}

COACHING INSTRUCTIONS:
- ${focusNote}
- Be strict according to ${targetBand ? `Band ${targetBand}` : 'Band 7.5'}: if a section is too brief, lacks data comparisons, includes exact numbers in a Task 1 Overview, uses informal slang in Writing, stays too personal in Speaking Part 3, or has grammar/article/preposition/collocation flaws, set "meets_target": false!
- Catch even subtle language errors in "micro_fixes" (articles a/an/the, prepositions, singular/plural, verb forms, collocations) and explain the "grammar_formulas" ("word X + word Y" rules).
- In "next_revision_tip", give concrete actionable guidance + a brief 1-sentence phrasing hint (do NOT dump the entire finished answer).
- Set "ready_to_finish": true ONLY if ALL sections in the framework are filled and meet ${targetBand ? `Band ${targetBand}` : 'Band 7.5'}.

Reply with ONLY valid JSON, no markdown:
{"overall_coaching":"","estimated_overall_band":0,"ready_to_finish":false,"sections_feedback":[{"key":"","title":"","meets_target":false,"estimated_band":0,"status_label":"Meets Target","coaching_feedback":"","micro_fixes":[{"original":"","better":"","why":""}],"grammar_formulas":[{"pattern":"","rule":"","example":"","avoid":""}],"next_revision_tip":""}]}
CRITICAL LANGUAGE RULE: Write ALL coaching feedback, explanations ("why"), rules, and revision tips in natural, clear ${lang}; keep "status_label" ("Meets Target" or "Needs Revision") and English examples/fixes ("original", "better", "pattern", "example", "avoid") in English.`;
}

function buildPracticeFinalizePrompt({
  type,
  part,
  question,
  topic,
  targetBand,
  selectedOption,
  sections = [],
  visual,
  hasImage,
  hasAudio,
  feedbackLanguage,
}) {
  const lang = resolvePracticeLang(feedbackLanguage);
  const effectiveTarget = targetBand || config.targetUpgradeBand;
  const visualBlock = !hasImage && visual ? `\nChart/Visual data:\n${JSON.stringify(visual)}` : '';
  const imageRule = hasImage ? '\nCRITICAL: Base Task 1 accuracy checks strictly on the attached image.' : '';
  const audioRule = hasAudio
    ? '\nAudio recording(s) are attached; include real pronunciation/delivery observations in pronunciation_note and examiner_summary.'
    : '';

  const assembledText = sections
    .map((s) => `[${s.title}]\n${(s.draft || '').trim()}`)
    .filter((x) => !x.endsWith(']\n'))
    .join('\n\n');

  const memorizationGuideRule =
    type === 'speaking'
      ? 'For "memorization_advice": give clear IELTS Speaking advice on whether the student should memorize this answer! Explain WHY they must NOT memorize the full script word-for-word (sounds robotic/rehearsed and lowers Fluency & Pronunciation), and WHAT they SHOULD internalize/remember (the 3-step idea flow, key collocation chunks, and grammar formulas) plus a 3-step aloud rehearsal routine.'
      : 'For "memorization_advice": give clear IELTS Writing advice on what NOT to memorize (never memorize canned template sentences) vs WHAT to internalize (paragraph structure formulas, linking patterns, and topic collocations).';

  return `You are BOTH a strict IELTS Academic Examiner and an elite IELTS Coach concluding an ENGLISH-ONLY Guided Practice session.
Task: ${type} - ${part} | Topic: ${topic || 'General'}
${buildTargetGuidance(targetBand)}
Chosen Strategy/Option: ${selectedOption || 'Custom'}${imageRule}${audioRule}

Prompt:
"""${question}"""${visualBlock}

Student's Built Answer (section-by-section):
"""${assembledText}"""

Requirements:
1. Evaluate all 4 official criteria (${CRITERIA[type]}) strictly and calculate "overall" (0.5 steps).
2. Provide "target_band_verdict": clearly state whether the built answer now meets Band ${effectiveTarget} and why.
3. Catch ALL micro & major errors in "corrections", upgrade weak vocabulary in "collocation_tips" (including 2-3 "alternatives" per item), provide 5-6 topic-relevant "vocab_recommendations" (each with "core_word", "replaces", 2-3 interchangeable "synonyms" for flexible retakes/rewrites without sounding memorised, "tutor_tip", and "sample_sentence"), and list 4-6 reusable "grammar_formulas" ("word X + word Y" rules).
4. Provide "assembled_answer" (cleanly formatted full version of the student's draft) and "upgraded_version" (Band ${Math.max(8, Number(effectiveTarget) || 8)} polished model rewrite keeping the student's chosen angle).
5. ${memorizationGuideRule}
6. For "reading_recommendations": use Google Search (if available) to recommend 3-4 REAL, reputable English/academic websites & articles directly relevant to THIS topic ("${topic}") and the student's chosen angle (e.g., BBC Future, Our World in Data, The Economist, Aeon, Nature, WHO, UNESCO, British Council LearnEnglish). Only put exact article URLs verified by Google Search; otherwise put the verified section/homepage URL and real article title/search topic. Explain why each reading builds academic ideas and vocabulary for IELTS.

Reply with ONLY valid JSON, no markdown:
{"examiner_summary":"","target_band_verdict":"","criteria":[{"name":"","band":0,"comment":""}],"overall":0,"assembled_answer":"","upgraded_version":"","strengths":[""],"weaknesses":[""],"corrections":[{"category":"","original":"","better":"","why":""}],"collocation_tips":[{"weak_or_informal":"","natural_collocation":"","alternatives":["","",""],"usage_note":""}],"vocab_recommendations":[{"core_word":"","replaces":"","synonyms":["","",""],"tutor_tip":"","sample_sentence":""}],"grammar_formulas":[{"pattern":"","rule":"","example":"","avoid":""}],"memorization_advice":{"should_memorize":"","what_not_to_memorize":"","what_to_remember":[""],"practice_routine":""},"reading_recommendations":[{"site_name":"","article_title":"","url":"","why_it_helps":"","key_vocab":[""]}],"next_steps":[""],"pronunciation_note":""}
CRITICAL LANGUAGE RULE: Write ALL explanations and tutor commentary (examiner_summary, target_band_verdict, comments, explanations/why/usage_note/tutor_tip/rule, memorization_advice, why_it_helps, strengths, weaknesses, next_steps, pronunciation_note) strictly in natural, clear ${lang}; keep English IELTS answers, quotes, "assembled_answer", "upgraded_version", "core_word", "synonyms", "collocations", "pattern"/"example"/"avoid", and "sample_sentence" in natural English.`;
}

module.exports = {
  buildPracticeBrainstormPrompt,
  buildPracticeCheckPrompt,
  buildPracticeFinalizePrompt,
};
