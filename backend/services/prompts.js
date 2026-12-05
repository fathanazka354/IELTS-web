const { config } = require('../config/env');
const { CRITERIA, TASK1_CHART_TYPES, WRITING_SUBTYPES } = require('../constants/ielts');

function resolveFeedbackLanguage(feedbackLanguage, fallback = config.feedbackLanguage) {
  const clean = String(feedbackLanguage || '').trim().slice(0, 48);
  return clean || fallback || 'Indonesian';
}

function buildLanguageLock(lang) {
  return `\nMANDATORY OUTPUT LANGUAGE FOR FEEDBACK: ${lang}
Write ALL examiner/tutor explanations, comments, summaries, verdicts, strengths, weaknesses, assessments, suggestions, reasons ("why"), notes, rules, and action steps STRICTLY in ${lang} (even if the essay and rubric are written in English). Keep ONLY English quotes from the candidate, English target words/collocations/synonyms/examples, and "polished_original"/"upgraded_version" in English. Never mix Indonesian/English inside explanatory text unless ${lang} itself is Indonesian or English.`;
}

function buildTargetBandRule(targetBand) {
  if (!targetBand) return '';
  return `\nCANDIDATE GOAL (TARGET BAND ${targetBand} — FOR BENCHMARK COMPARISON ONLY, NEVER A SCORE CEILING OR ANCHOR):
- FIRST, grade ALL 4 criteria and "overall" strictly and objectively on the full 1.0–9.0 IELTS scale based ONLY on the actual quality of the response.
- CRITICAL: NEVER pull a Band 8.0–9.0 response down toward Band ${targetBand}, and NEVER invent flaws just because the candidate set Target Band ${targetBand}.
- THEN compare the true objective "overall" score against Target Band ${targetBand} in "target_band_verdict":
  * If overall > ${targetBand}: praise and appreciate the candidate warmly for exceeding their Target Band ${targetBand}, highlight what elevated their answer above that target, AND add optional next-level advice to push toward Band 9.0 (or sustain Band 9.0 consistency).
  * If overall == ${targetBand}: congratulate achieving Target Band ${targetBand} and note how to reach +0.5 higher.
  * If overall < ${targetBand}: specify the exact gaps holding the score back from Target Band ${targetBand} and how to close them.`;
}

function buildWritingReviewPrompt({ part, question, response, words, visual, hasImage, targetBand, feedbackLanguage }) {
  const lang = resolveFeedbackLanguage(feedbackLanguage);
  const minWords = part === 'Task 1' ? 150 : 250;
  const targetRule = buildTargetBandRule(targetBand);
  const targetNum = Number(targetBand);
  const upgradeTargetNum = Math.max(8.5, Number.isFinite(targetNum) ? targetNum : 8.5);
  const effectiveUpgradeBand = Number.isInteger(upgradeTargetNum) ? `${upgradeTargetNum}.0` : String(upgradeTargetNum);
  const strictRubric = `
STRICT ENGNO-GRADE OFFICIAL IELTS SCORING RUBRIC (ZERO INFLATION):
Grade ruthlessly against the Official Public IELTS Band Descriptors using the FULL 1.0–9.0 range in 0.5 steps. NEVER cluster weak/incomplete essays at Band 4.5–5.5 out of politeness:
1) Task ${part === 'Task 1' ? 'Achievement' : 'Response'}:
   - Word count < ${Math.round(minWords * 0.6)} words (<60% of ${minWords}, here: ${words} words) OR major data/prompt omission & inaccuracies -> strictly Band 2.0–3.5 (use 3.0 if overview attempted with severe omissions/inaccuracies, 2.0–2.5 if barely coherent).
   - Word count ${Math.round(minWords * 0.6)}–${Math.round(minWords * 0.85) - 1} words OR missing ${part === 'Task 1' ? 'Overview' : 'clear position'} -> maximum Band 4.5.
   - Word count ${Math.round(minWords * 0.85)}–${minWords - 1} words -> deduct at least 1.0 band (max Band 5.5).
2) Coherence & Cohesion:
   - Missing body paragraphing (e.g. only 1–2 short blocks), confusing/garbled overview, or disrupted progression -> Band 2.5–3.5 (cannot reach 4.5+).
   - Band 5.0 requires recognizable paragraph structure & generally readable flow despite repetitive linkers.
3) Lexical Resource:
   - Limited repetitive vocabulary, distorted/wrong collocations (e.g. "categories of using books", "largest value in..."), or spelling slips ("helpfullness") -> Band 2.5–3.5.
   - Band 5.0 requires mostly adequate basic lexis without frequent distortion; Band 6.0 requires clear meaning with only occasional awkwardness.
4) Grammatical Range & Accuracy:
   - Frequent basic errors (articles "the both", agreement, verb forms, missing punctuation, errors in >50% of clauses) hindering clarity -> Band 2.5–3.5.
   - Band 5.0 requires simple sentences to be frequently error-free; Band 6.0 requires accurate simple sentences plus some valid complex structures.`;
  const taskSpecificRule =
    part === 'Task 1'
      ? 'Check whether there is a clear Overview summarizing main trends/differences (missing overview caps Task Achievement at Band 4.5–5.0), accurate data comparisons with specific figures, no personal opinion/speculation, and separate body paragraphs.'
      : 'Check whether ALL parts of the prompt are answered, whether a clear position is maintained throughout, whether topic sentences & supporting examples/explanations are well developed (not over-generalized), and whether paragraphing is logical.';

  const visualBlock = !hasImage && visual ? `\nReference chart/data shown to candidate:\n${JSON.stringify(visual)}` : '';
  const imageRule = hasImage
    ? '\nCRITICAL: The candidate uploaded their own Task 1 chart/table/diagram image (attached). Base ALL Task Achievement checks, exact number verification, trend comparisons, paragraph coaching, corrections, and the Model Rewrite STRICTLY on the attached image (do not reference any unrelated dataset).'
    : '';
  const dataCheckRule =
    visual || hasImage
      ? `\nDATA VERIFICATION RULE: Cross-check EVERY figure, category, trend, and comparison cited by the candidate against the ${hasImage ? 'attached visual' : 'reference visual dataset'}. Flag any omitted major chart/table, misread label, or wrong number in "audit" ("covers_all_visuals": false, "has_accurate_figures": false) and cut Task Achievement accordingly.`
      : '';
  const calibrationAnchors = `
FEW-SHOT CALIBRATION ANCHORS (FOLLOW THESE SCORE LEVELS STRICTLY):
- Band 3.0 example (Task 1, ~80 words, pie + table): Writes 2 short paragraphs with no figures/body breakdown, awkward phrasing ("report of a survey of categories of using books", "largest value in..."), grammar & spelling errors in nearly every clause ("the both graphs showed", "helpfullness") -> TA 3.0, CC 3.0, LR 3.0, GRA 3.0, Overall 3.0.
- Band 5.5 example (Task 1, ~145 words): Mentions both charts and cites a few numbers, has a recognizable overview & 3–4 paragraphs, mostly understandable simple sentences, but lacks precision, repeats linkers, and still makes noticeable article/tense/agreement errors -> TA 5.0, CC 5.5, LR 5.5, GRA 5.5, Overall 5.5.
- Band 7.5 example (Task 1, 165+ words): Clear multi-feature overview without figures, well-grouped body paragraphs comparing exact data accurately, natural collocations ("accounted for", "by contrast"), majority of sentences error-free complex structures -> TA 7.5, CC 7.5, LR 7.5, GRA 7.5, Overall 7.5.`;

  return `You are BOTH an uncompromising, strict Official IELTS Academic Writing Examiner (matching strict Engnovate / British Council standards, zero band inflation) AND an experienced Band 8.5+ IELTS Writing Tutor giving meticulous, line-by-line coaching.${buildLanguageLock(lang)}

Task: Writing ${part}
Word count: ${words} (strict minimum: ${minWords} words).
Criteria: ${CRITERIA.writing}.
Task-specific checks: ${taskSpecificRule}${strictRubric}${dataCheckRule}${calibrationAnchors}${targetRule}${imageRule}

Question (${part}):
${question}${visualBlock}

Candidate essay:
"""${response}"""

Tutor Coaching Requirements (VERY IMPORTANT — speak like a warm, sharp, human Band 8.5+ IELTS Writing Tutor, NOT a dry robotic checklist):
1. "examiner_summary": Write 3-4 conversational, human sentences in ${lang} addressing the candidate directly — first acknowledge what genuinely works well, then accurately reflect the objective level: if their score exceeds/meets their goal${targetBand ? ` (Target Band ${targetBand})` : ''}, appreciate that achievement and suggest optional refinements toward Band 9.0; if below, explain the 2-3 specific bottlenecks holding their score back and how to fix them.
2. "target_band_verdict": ${targetBand ? `Write 2-3 encouraging, accurate sentences in ${lang} comparing their true score against Target Band ${targetBand} (if above Band ${targetBand}, congratulate them for exceeding the target + give optional tips to advance further toward Band 9.0; if below, list what is needed to reach Band ${targetBand}).` : 'Leave as "" if no specific target band was set, or briefly state the next +0.5 band milestone.'}
3. "criteria": Evaluate all 4 official criteria with concrete, human explanations in ${lang} referencing exact phrases from the candidate's essay.
4. "paragraph_feedback": Review the essay paragraph by paragraph (e.g., Introduction, Overview / Body 1, Body 2, Conclusion — or flag any missing section such as a missing Overview/Conclusion). For each section:
   - "assessment": human coaching feedback in ${lang}
   - "suggestion": concrete step-by-step improvement in ${lang} INCLUDING an example sentence/extension in English showing how to develop it.
5. "corrections": Audit genuine language mistakes cleanly across the essay. Do NOT invent fake flaws on strong Band 8.0–9.0 writing: if the essay is clean, list only real mistakes (or zero items) rather than padding with stylistic preferences.
   - "severity": "error" (actual grammar, spelling, wrong word, broken collocation, article/preposition, or punctuation mistake) OR "style" (purely optional phrasing upgrade on an already-correct sentence).
   - "category": one of "Collocation & Preposition", "Grammar & Syntax", "Article & Determiner", "Vocabulary & Register", "Punctuation & Spelling"
   - "original": exact short substring from the essay (1–5 words, verbatim match so it highlights inline cleanly!)
   - "better": accurate correction
   - "why": detailed, human tutor explanation in ${lang}.
6. "collocation_tips": Provide 4-6 high-value academic collocation & register upgrades tailored to this essay's vocabulary and topic: {"weak_or_informal":"","natural_collocation":"","alternatives":["synonym 1","synonym 2","synonym 3"],"usage_note":"explanation in ${lang}"}. Always include 2-3 interchangeable academic alternatives/synonyms so the candidate avoids repetition.
7. "vocab_recommendations": Provide 5-6 topic-specific Band ${effectiveUpgradeBand}+ vocabulary packs curated by the tutor for retaking this prompt or rewriting flexibly without sounding memorised. Each item:
   - "core_word": high-value target word/collocation in English
   - "replaces": simpler/repetitive word from the candidate's essay or typical Band 5.5 draft
   - "synonyms": 2-3 natural, interchangeable English synonyms/paraphrases (MUST have 2-3 varied options)
   - "tutor_tip": short practical guidance in ${lang} on nuance, preposition partner, or when to swap each synonym during a retake/rewrite
   - "sample_sentence": natural Band ${effectiveUpgradeBand}+ IELTS sentence on THIS topic using one of the options.
8. "grammar_formulas": Provide 4-6 practical English grammar & word-combination formulas directly relevant to this essay and its errors. Each item: {"pattern":"formula in English","rule":"clear explanation in ${lang} of what word class follows what","example":"natural IELTS sentence using it","avoid":"common wrong pattern to avoid"}.
9. "polished_original": Clean, minimal-edit corrected version of the candidate's own essay (fixing every grammar, spelling, article, preposition, and collocation mistake while keeping the candidate's original ideas & approximate structure).
10. "upgraded_version": Complete Band 9.0 exemplar essay that addresses ALL prompt/visual requirements with crisp paragraphing, accurate figures, natural Band 9.0 academic collocations, varied complex structures, and ZERO grammatical/punctuation flaws. CRITICAL: if the candidate's current essay already achieves Band 8.5–9.0, do NOT needlessly paraphrase natural Band 9 idioms/phrases into awkward forced synonyms just to sound different — preserve every verified figure and make only genuinely higher-precision Band 9.0 refinements.
11. "audit": Fill this objective pre-scoring checklist HONESTLY BEFORE deciding criteria scores:
   {"has_clear_overview":true,"covers_all_visuals":true,"has_accurate_figures":true,"paragraph_count":0,"error_free_sentence_ratio":0.0,"off_topic":false,"memorised_template":false}
   ("error_free_sentence_ratio" is 0.0–1.0: for error-free Band 8.0–9.0 essays, set 0.85–1.0 accurately; set "memorised_template": true ONLY for generic off-topic filler boilerplate, NEVER merely because an essay is well-written; if no chart image or dataset is provided, base "covers_all_visuals"/"has_accurate_figures" on clear prompt coherence).

Reply with ONLY valid JSON, no markdown:
{"audit":{"has_clear_overview":false,"covers_all_visuals":false,"has_accurate_figures":false,"paragraph_count":0,"error_free_sentence_ratio":0.0,"off_topic":false,"memorised_template":false},"target_band_verdict":"STRICTLY in ${lang}","examiner_summary":"STRICTLY in ${lang}","criteria":[{"name":"","band":0,"comment":"STRICTLY in ${lang}"}],"overall":0,"paragraph_feedback":[{"section":"","assessment":"STRICTLY in ${lang}","suggestion":"STRICTLY in ${lang}"}],"strengths":["STRICTLY in ${lang}"],"weaknesses":["STRICTLY in ${lang}"],"corrections":[{"severity":"error","category":"","original":"","better":"","why":"STRICTLY in ${lang}"}],"collocation_tips":[{"weak_or_informal":"","natural_collocation":"","alternatives":["","",""],"usage_note":"STRICTLY in ${lang}"}],"vocab_recommendations":[{"core_word":"","replaces":"","synonyms":["","",""],"tutor_tip":"STRICTLY in ${lang}","sample_sentence":""}],"grammar_formulas":[{"pattern":"","rule":"STRICTLY in ${lang}","example":"","avoid":""}],"polished_original":"","upgraded_version":"","next_steps":["STRICTLY in ${lang}"]}
Write all explanations (target_band_verdict, examiner_summary, every criteria[].comment, assessment, suggestion, why, usage_note, tutor_tip, rule, strengths, weaknesses, next_steps) STRICTLY in ${lang}; keep English quotes, corrections, collocations, alternatives, synonyms, sample_sentence, pattern/example/avoid, polished_original, and upgraded_version in natural academic English. Overall = average of criteria rounded IELTS-style.`;
}

function buildReviewPrompt({ type, part, question, response, hasAudio, visual, hasImage, targetBand, feedbackLanguage }) {
  const cleanText = (response || '').trim();
  const words = cleanText ? cleanText.split(/\s+/).length : 0;
  const lang = resolveFeedbackLanguage(feedbackLanguage);

  if (type === 'writing') {
    return buildWritingReviewPrompt({ part, question, response: cleanText, words, visual, hasImage, targetBand, feedbackLanguage: lang });
  }

  const targetRule = buildTargetBandRule(targetBand);
  const spNum = Number(targetBand);
  const spUpg = Math.max(8.5, Number.isFinite(spNum) ? spNum : 8.5);
  const effectiveUpgradeBand = Number.isInteger(spUpg) ? `${spUpg}.0` : String(spUpg);
  const modeRule = hasAudio
    ? `The candidate's spoken answer is attached as an audio recording.
1. Listen carefully and write a faithful verbatim transcript of what was ACTUALLY spoken into the "transcript" field (preserve grammar mistakes, pauses/hesitations, fillers like um/uh, self-corrections, and mispronounced words; do NOT silently fix errors in "transcript").${cleanText ? `\nCandidate's optional text note/draft: """${cleanText}"""` : ''}
2. Evaluate Pronunciation DIRECTLY from the real audio: phoneme clarity, word stress, sentence stress, intonation, rhythm, connected speech, and specific mispronounced words.
3. In "pronunciation_note", give specific real-audio delivery observations (pace, intonation, clarity, and concrete words to improve). Do NOT call it a low-confidence text estimate.`
    : 'The response is an automatic transcript (no audio). Estimate Pronunciation only from indirect cues, set "pronunciation_note" to say it is a low-confidence estimate. Judge fillers, repetition, self-correction, and answer length for the part.';

  const candidateBlock = hasAudio
    ? 'Candidate response: [See attached audio recording]'
    : `Candidate response:\n"""${cleanText}"""`;

  return `You are a strict, experienced IELTS Academic ${type} examiner matching official British Council / Engnovate rigor. Grade using the FULL 1.0–9.0 official public band descriptors in 0.5 steps with ZERO inflation:${buildLanguageLock(lang)}
- Underdeveloped / 1-sentence / fragmented answers, heavy pauses/repetition, frequent basic grammar/tense errors (>50% clauses flawed), or distorted vocabulary -> Band 2.5–4.0 (do NOT pad weak responses to 5.0–6.0).
- Band 5.0 requires simple sentences to be frequently error-free and coherent basic turns; Band 6.0 requires extended speech despite occasional errors; Band 7.0+ requires natural fluency, idiomatic precision, and frequent error-free complex structures.
Criteria: ${CRITERIA[type]}.${targetRule}
${modeRule}
Question (${type} ${part}): ${question}
${candidateBlock}
Perform a clean, honest audit of genuine grammar, preposition, article, tense, and collocation flaws in "corrections" (mark "severity":"error" for real mistakes or "style" for optional upgrades; do NOT invent flaws on clean Band 8.0–9.0 answers), include "polished_original", 3-5 "grammar_formulas", 4-5 "collocation_tips" (each with 2-3 natural spoken "alternatives"), 4-6 "vocab_recommendations", ${targetBand ? `compare true score vs Target Band ${targetBand} in "target_band_verdict" (appreciate if exceeded + advise next steps), ` : ''}and populate "audit": {"error_free_sentence_ratio":0.0,"underdeveloped_turns_ratio":0.0} HONESTLY before scoring.
Reply with ONLY valid JSON, no markdown:
{"audit":{"error_free_sentence_ratio":0.0,"underdeveloped_turns_ratio":0.0},"target_band_verdict":"","examiner_summary":"","transcript":"","criteria":[{"name":"","band":0,"comment":""}],"overall":0,"strengths":[""],"weaknesses":[""],"corrections":[{"severity":"error","category":"","original":"","better":"","why":""}],"collocation_tips":[{"weak_or_informal":"","natural_collocation":"","alternatives":["","",""],"usage_note":""}],"vocab_recommendations":[{"core_word":"","replaces":"","synonyms":["","",""],"tutor_tip":"","sample_sentence":""}],"grammar_formulas":[{"pattern":"","rule":"","example":"","avoid":""}],"polished_original":"","upgraded_version":"a natural Band 9.0 spoken exemplar (do not over-paraphrase if already Band 8.5+)","next_steps":[""],"pronunciation_note":""}
Write target_band_verdict/examiner_summary/comments/why/usage_note/tutor_tip/rule/next_steps STRICTLY in ${lang}; keep English quotes, transcript, collocations, alternatives, synonyms, sample_sentence, polished_original, upgraded_version, and examples in natural spoken English. Overall = average of criteria rounded IELTS-style.`;
}

function buildSpeakingPartReviewPrompt(part, items, hasAnyAudio, targetBand, feedbackLanguage) {
  const lang = resolveFeedbackLanguage(feedbackLanguage);
  const targetRule = buildTargetBandRule(targetBand);
  const partNum = Number(targetBand);
  const partUpg = Math.max(8.5, Number.isFinite(partNum) ? partNum : 8.5);
  const effectiveUpgradeBand = Number.isInteger(partUpg) ? `${partUpg}.0` : String(partUpg);
  const lengthGuide =
    part === 'Part 1'
      ? 'Part 1 answers should ideally be 2-4 natural sentences (~20-40 seconds) with a clear answer + reason/example.'
      : part === 'Part 2'
        ? 'Part 2 should be a sustained 1.5-2 minute cohesive story covering all cue card points with rich detail.'
        : 'Part 3 answers should be developed analytical responses (3-5+ sentences, ~35-60 seconds) explaining why, giving broader examples, or contrasting perspectives.';

  const audioRule = hasAnyAudio
    ? `Audio recordings for each answered question are attached in the exact order listed below.
1. For EVERY question listed below, create an entry in "items_feedback" in the exact same order:
   - "question": repeat the exact question asked.
   - "transcript": transcribe verbatim what was ACTUALLY spoken from that audio (preserve grammar mistakes, pauses, fillers like um/uh, and self-corrections; do NOT fix errors in "transcript"). If skipped, write "[Tidak dijawab]".
   - "what_to_improve": write warm, human, specific tutor coaching in ${lang} addressing the candidate directly. Cover: (a) idea quality & answer length (${lengthGuide}), (b) concrete example of how to expand the idea + why, and (c) micro grammar/article/preposition/collocation/tense slips with exact quotes.
   - "recommended_answer": a natural, high-scoring Band ${effectiveUpgradeBand}+ spoken model answer in English for THIS exact question, improving and expanding the candidate's own idea.
   - "pronunciation_focus": 2-3 specific English words/phrases from this item that the candidate mispronounced or should practice, each with {"word":"","ipa":"","tip":""} ("tip" in ${lang} explaining syllable stress, vowel/consonant sound, and natural rhythm).
2. Evaluate Pronunciation DIRECTLY from the real audio recordings (phoneme clarity, word/sentence stress, intonation, rhythm, connected speech, and mispronounced words).
3. In "pronunciation_note", summarize specific real-audio delivery observations (pace, intonation, clarity) in ${lang}. Do NOT call it a low-confidence text estimate.
4. In "pronunciation_drill", list 4-6 key English words/phrases across this Part that need pronunciation practice with {"word":"","ipa":"","tip":""} ("tip" in ${lang}).`
    : `Responses are text transcripts (no audio). For EVERY question listed below, fill "items_feedback" with "question", "transcript", rich human tutor coaching "what_to_improve" in ${lang} (covering idea quality, answer length, micro grammar/article/preposition/collocations, and concrete expansion examples), natural Band ${effectiveUpgradeBand}+ "recommended_answer" in English, and 2-3 useful "pronunciation_focus" words ({"word":"","ipa":"","tip":""} with "tip" in ${lang}). Also fill "pronunciation_drill" with 4-6 useful words from the candidate's/model answers. Estimate Pronunciation only from indirect cues and note in "pronunciation_note" (in ${lang}) that it is a low-confidence estimate.`;

  const itemSummary = items
    .map((item, idx) => {
      const textPart = (item.response || '').trim();
      const status = item.audioBase64
        ? `[Audio clip #${idx + 1} attached${item.durationSec ? `, ${item.durationSec}s` : ''}${textPart ? `; note: "${textPart}"` : ''}]`
        : textPart
          ? `"""${textPart}"""`
          : '[No answer / skipped due to time]';
      return `Question ${idx + 1}: ${item.question}\nAnswer ${idx + 1}: ${status}`;
    })
    .join('\n\n');

  return `You are BOTH a strict, uncompromising Official IELTS Academic Speaking Examiner (matching official IDP / Engnovate rigor using the full 1.0–9.0 scale in 0.5 steps, ZERO inflation) AND a warm, insightful Band 8.5+ IELTS Speaking Coach.${buildLanguageLock(lang)}
Strict scoring calibration:
- Skipped questions, fragmented 1-line answers, heavy hesitation/repetition, or frequent basic grammar & lexis breakdowns -> Band 2.5–4.5 (never pad weak speaking to Band 5.5–6.0).
- Band 6.0 requires willingness to speak at length cleanly; Band 7.0 requires sustained fluent responses with natural collocations and frequent error-free complex clauses.
Criteria: ${CRITERIA.speaking}.${targetRule}
${audioRule}

Also carefully inspect all answers for EVERY micro-error (articles a/an/the, prepositions, singular/plural, verb tense shifts, subject-verb agreement, collocations) in "corrections" (flag exact 1-5 word verbatim substrings), provide 4-6 "collocation_tips" (each with 2-3 natural spoken "alternatives"), provide 5-6 "vocab_recommendations" (a Tutor Speaking Vocabulary Pack with 2-3 interchangeable English "synonyms"/idiomatic expressions per item so the candidate can retake or adapt naturally without sounding rehearsed), include 4-6 "grammar_formulas", and populate "audit": {"error_free_sentence_ratio":0.0,"underdeveloped_turns_ratio":0.0} HONESTLY before scoring.

${itemSummary}

Reply with ONLY valid JSON, no markdown:
{"audit":{"error_free_sentence_ratio":0.0,"underdeveloped_turns_ratio":0.0},"target_band_verdict":"","examiner_summary":"","items_feedback":[{"question":"","transcript":"","what_to_improve":"","recommended_answer":"","pronunciation_focus":[{"word":"","ipa":"","tip":""}]}],"pronunciation_drill":[{"word":"","ipa":"","tip":""}],"criteria":[{"name":"","band":0,"comment":""}],"overall":0,"strengths":[""],"weaknesses":[""],"corrections":[{"severity":"error","category":"","original":"","better":"","why":""}],"collocation_tips":[{"weak_or_informal":"","natural_collocation":"","alternatives":["","",""],"usage_note":""}],"vocab_recommendations":[{"core_word":"","replaces":"","synonyms":["","",""],"tutor_tip":"","sample_sentence":""}],"grammar_formulas":[{"pattern":"","rule":"","example":"","avoid":""}],"next_steps":[""],"pronunciation_note":""}
Write target_band_verdict/examiner_summary/comments/what_to_improve/tip/why/usage_note/tutor_tip/rule/next_steps STRICTLY in ${lang} in natural, encouraging yet honest human tutor style; keep English quotes, transcripts, recommended_answer, collocations, alternatives, synonyms, sample_sentence, pattern/example/avoid, and words in natural English. Overall = average of criteria rounded IELTS-style.`;
}

function pickQuestionCount() {
  return Math.random() < 0.5 ? 3 : 4;
}

function buildQuestionPrompt({ type, part, topics, avoidQuestion, subType }) {
  const mainTopic = topics[0];

  if (type === 'speaking' && part === 'Part 1') {
    const tList = topics.slice(0, 3);
    const counts = tList.map(() => pickQuestionCount());
    const avoidNote = avoidQuestion ? `\nAvoid repeating: """${avoidQuestion}"""` : '';
    return `You are an official IELTS Academic speaking examiner.
Generate authentic IELTS Speaking Part 1 interview frames across ${tList.length} ${tList.length > 1 ? 'different everyday topics' : 'everyday topic'} so the examiner asks 3-4 connected questions on one topic before switching to the next topic during the 4-5 minute Part 1 window:
${tList.map((t, i) => `- Topic ${i + 1}: ${t} (${counts[i]} natural personal interview questions strictly on this topic)`).join('\n')}${avoidNote}
Reply with ONLY valid JSON, no markdown:
{"frames":[${tList.map((t, i) => `{"topic":"${t}","questions":${JSON.stringify(Array(counts[i]).fill(''))}}`).join(',')}]}
Write all questions in natural British/International exam English.`;
  }

  if (type === 'speaking' && part === 'Part 3') {
    const tList = topics.slice(0, 2);
    const counts = tList.map(() => pickQuestionCount());
    const avoidNote = avoidQuestion ? `\nAvoid repeating: """${avoidQuestion}"""` : '';
    return `You are an official IELTS Academic speaking examiner.
Generate authentic IELTS Speaking Part 3 analytical discussion frames across ${tList.length} ${tList.length > 1 ? 'topics' : 'topic'} so the examiner asks 3-4 connected abstract questions on one topic before switching to the next topic during the 4-5 minute Part 3 window:
${tList.map((t, i) => `- Topic ${i + 1}: ${t} (${counts[i]} abstract analytical discussion questions strictly on this topic)`).join('\n')}${avoidNote}
Reply with ONLY valid JSON, no markdown:
{"frames":[${tList.map((t, i) => `{"topic":"${t}","questions":${JSON.stringify(Array(counts[i]).fill(''))}}`).join(',')}]}
Write all questions in natural British/International exam English.`;
  }

  if (type === 'writing' && part === 'Task 1') {
    const validCharts = new Set(TASK1_CHART_TYPES);
    const chosenChart = validCharts.has(subType)
      ? subType
      : TASK1_CHART_TYPES[Math.floor(Math.random() * TASK1_CHART_TYPES.length)];
    const avoidNote = avoidQuestion ? `\nMake sure it is clearly different from:\n"""${avoidQuestion}"""` : '';

    let visualSchemaGuide = '';
    if (chosenChart === 'map') {
      visualSchemaGuide = `- If visual.type is "map": include "title", "beforeLabel" (e.g. "Town Centre in 1995"), "afterLabel" (e.g. "Town Centre Today"), "beforeFeatures" (5-6 clear spatial/building descriptions), and "afterFeatures" (5-6 clear transformed spatial features), with empty "labels":[], "series":[], "steps":[].`;
    } else if (chosenChart === 'mixed') {
      visualSchemaGuide = `- If visual.type is "mixed": include "title" and "charts" (an array of 2 linked sub-charts, e.g. one "bar" or "line" and one "pie" or "table", each having "type", "title", "unit", "labels", "series"), with empty top-level "labels":[] and "series":[].`;
    } else {
      visualSchemaGuide = `- Put the chart/diagram structure in "visual":
  - If visual.type is "line", "bar", or "table": include "title", "unit" (e.g. "%", "million tonnes"), "labels" (4-6 X-axis years/categories), and "series" (2-4 series with numeric "values" matching labels length).
  - If visual.type is "pie": include "title", "unit" ("%"), "labels" (4-6 slices), and 1 series [{"name":"Share","values":[...]}] summing to ~100.
  - If visual.type is "process": include "title" and "steps" (5-7 clear sequential stages as strings), with empty "labels":[] and "series":[].`;
    }

    const visualJson =
      chosenChart === 'map'
        ? `{"type":"map","title":"...","beforeLabel":"...","afterLabel":"...","beforeFeatures":[""],"afterFeatures":[""]}`
        : chosenChart === 'mixed'
          ? `{"type":"mixed","title":"...","charts":[{"type":"bar","title":"...","unit":"","labels":[],"series":[{"name":"","values":[]}]},{"type":"pie","title":"...","unit":"%","labels":[],"series":[{"name":"Share","values":[]}]}]}`
          : `{"type":"${chosenChart}","title":"...","unit":"","labels":[],"series":[{"name":"","values":[]}],"steps":[]}`;

    return `You are an official IELTS Academic test writer.
Create 1 realistic IELTS Academic Writing Task 1 task on topic "${mainTopic}" using a "${chosenChart}" visual.
- Use Google Search (if available) to find real, verifiable public statistics from a trusted institution (e.g. Our World in Data, World Bank, IEA, UNESCO, WHO, OECD, UN, or official national statistics) related to "${mainTopic}" (for "map" or "process", create a realistic town/site redevelopment or natural/industrial process).
- Put ONLY the clean IELTS prompt text in "question" (do NOT dump raw pipe-separated table text in "question"), ending with "Summarise the information by selecting and reporting the main features, and make comparisons where relevant."
${visualSchemaGuide}
- Put the organization name & year in "sourceLabel" (e.g. "World Bank / Our World in Data (2023)").${avoidNote}

Reply with ONLY valid JSON, no markdown:
{"topic":"${mainTopic}","question":"...","sourceLabel":"...","visual":${visualJson}}
Write in natural British/International exam English.`;
  }

  const task2SubtypeGuide = (WRITING_SUBTYPES['Task 2'] || []).find((s) => s.id === subType);
  const task2Instruction = task2SubtypeGuide
    ? `Create 1 realistic IELTS Academic Writing Task 2 essay prompt specifically in the "${task2SubtypeGuide.label}" format (${task2SubtypeGuide.desc}).`
    : 'Create 1 realistic IELTS Academic Writing Task 2 essay prompt using authentic IELTS phrasing (e.g. "To what extent do you agree or disagree?", "Discuss both views and give your own opinion.", or "What problems does this cause and what solutions can you suggest?").';

  const formatGuide = {
    'speaking:Part 2':
      'Create 1 realistic IELTS Speaking Part 2 Cue Card: start with "Describe ..." followed by "You should say:", 3 concise bullet points, and "and explain ...". Return it as a single-item array in "questions".',
    'writing:Task 2': task2Instruction,
  };

  const guide = formatGuide[`${type}:${part}`] || `Create an authentic IELTS ${type} ${part} question.`;
  const avoidNote = avoidQuestion
    ? `\nMake sure it is clearly different from this previous question:\n"""${avoidQuestion}"""`
    : '';
  const schema = type === 'speaking' ? `{"topic":"${mainTopic}","questions":["..."]}` : `{"topic":"${mainTopic}","question":"..."}`;

  return `You are an official IELTS Academic test writer and examiner.
Generate fresh, authentic IELTS-exam-style prompt(s) modeled on real past IELTS test papers and difficulty.
Section: ${type} - ${part}
Topic: ${mainTopic}
Instructions: ${guide}${avoidNote}
Reply with ONLY valid JSON, no markdown:
${schema}
Write in natural British/International exam English.`;
}

function buildSpeakingSessionPrompt(part1Topics, mainTopic, part3ExtraTopic) {
  const p1Counts = part1Topics.map(() => pickQuestionCount());
  const p3Counts = [pickQuestionCount(), pickQuestionCount()];

  return `You are an official IELTS Academic speaking examiner preparing a full 12-14 minute Speaking Mock Test (Part 1, Part 2, Part 3).
Generate authentic IELTS-exam-style prompts modeled on real past IELTS test papers. Ask 3-4 consecutive questions on the same topic before moving on to the next topic:
- Part 1 (4-5 minutes across ${part1Topics.length} different everyday topics so you switch topic smoothly after 3-4 questions):
${part1Topics.map((t, i) => `  ${i + 1}) ${t}: ${p1Counts[i]} short personal interview questions strictly on "${t}"`).join('\n')}
- Part 2 (Topic: ${mainTopic}): 1 Cue Card ("Describe ...\\nYou should say:\\n- ...\\n- ...\\n- ...\\nand explain ...").
- Part 3 (4-5 minutes across 2 analytical topics, 3-4 questions per topic before switching):
  1) Connected abstract follow-up to Part 2 topic "${mainTopic}": ${p3Counts[0]} analytical discussion questions strictly on "${mainTopic}"
  2) Second abstract topic "${part3ExtraTopic}" if time remains: ${p3Counts[1]} analytical discussion questions strictly on "${part3ExtraTopic}"

Reply with ONLY valid JSON, no markdown:
{"part1":[${part1Topics.map((t, i) => `{"topic":"${t}","questions":${JSON.stringify(Array(p1Counts[i]).fill(''))}}`).join(',')}],"part2":{"topic":"${mainTopic}","question":""},"part3":[{"topic":"${mainTopic}","questions":${JSON.stringify(Array(p3Counts[0]).fill(''))}},{"topic":"${part3ExtraTopic}","questions":${JSON.stringify(Array(p3Counts[1]).fill(''))}}]}
Write all questions in natural exam English.`;
}

function buildQuestionFromImagePrompt(part = 'Task 1') {
  return `You are an official IELTS Academic test writer and visual data extractor.
Carefully inspect the uploaded ${part} image (which may be a full exam screenshot containing prompt instructions/text above the chart/diagram, OR a raw chart/table/diagram image).
Separate the TEXT prompt from the VISUAL graphic cleanly:
1. "topic": Concise topic title (2-6 words in English, e.g. "Library Users and Satisfaction").
2. "question": Clean IELTS Academic Writing ${part} prompt text ONLY (separate from the chart).
   - If the image already shows printed prompt text, transcribe ONLY the task prompt sentence + standard summary instruction (omit exam headers like "WRITING TASK 1", "You should spend about 20 minutes on this task.", and "Write at least 150 words.").
   - If the image only shows charts/diagrams without text, write an authentic IELTS prompt naming all visual components followed by "\\n\\nSummarise the information by selecting and reporting the main features, and make comparisons where relevant."
3. "visual": Reconstruct quantitative charts/tables directly from the image figures so we can render crisp dedicated graphics:
   - Single chart: {"type":"line|bar|pie|table","title":"","unit":"","labels":[],"series":[{"name":"","values":[]}]}
   - Multiple charts/tables (e.g. a Pie chart + a Table, or two Pies/Bars): {"type":"mixed","title":"","charts":[{"type":"pie|table|bar|line","title":"","unit":"","labels":[],"series":[{"name":"","values":[]}]}]}
   - Read exact numbers, labels, and column names carefully. For "pie", "series" has 1 item containing the slice values.
   - If the image is a spatial Map or complex illustrated Process Diagram that cannot be accurately captured in numbers/tables, set "preferCroppedImage": true and provide either a compact {"type":"process","title":"","steps":[...]} / {"type":"map","title":"","beforeLabel":"","afterLabel":"","beforeFeatures":[],"afterFeatures":[]} OR null.
   - Otherwise set "preferCroppedImage": false.
4. "chartCropBox": [ymin, xmin, ymax, xmax] integers from 0 to 1000 enclosing ONLY the chart(s)/table(s)/diagram(s) graphic region (strictly EXCLUDING the top instruction text like "WRITING TASK 1", "Summarise the information...", and "Write at least 150 words.").

Reply with ONLY valid JSON, no markdown:
{"topic":"","question":"","preferCroppedImage":false,"chartCropBox":[0,0,1000,1000],"visual":null}
Write all text in natural British/International exam English.`;
}

function buildWritingGamePrompt({
  type = 'writing',
  part = 'Task 1',
  subType = '',
  topic = 'random',
  gameType = 'gap_fill',
  targetBand = '7.5',
  customPrompt = '',
  customCategory = '',
  customTags = [],
}) {
  const cleanPrompt = String(customPrompt || '').trim();
  const cleanCat = String(customCategory || '').trim();
  const parsedTags = Array.isArray(customTags)
    ? customTags.map((t) => String(t || '').trim()).filter(Boolean)
    : String(customTags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean);
  const effectiveTopic = cleanCat || cleanPrompt || topic || 'random';
  const categoryLabel =
    cleanCat || subType || (type === 'speaking' ? part : part === 'Task 1' ? 'process or chart' : 'opinion essay');
  const bandLabel = targetBand || '7.5';
  const bandGuide = `Calibrate vocabulary, grammar complexity, and lexical precision strictly to IELTS Band ${bandLabel} standard (supports Band 6.0 through 9.0).`;
  const customBlock =
    cleanPrompt || cleanCat || parsedTags.length
      ? `\nCUSTOM USER PROMPT & CATEGORY (HIGHEST PRIORITY):
- Prompt / Instruction: "${cleanPrompt || `Create a focused challenge about ${cleanCat}`}"
${cleanCat ? `- Custom Category: "${cleanCat}"` : ''}
${parsedTags.length ? `- Requested Tags: ${parsedTags.join(', ')}` : ''}
Interpret the user's request carefully (even if written in Indonesian or as keywords such as "buatkan soal tentang ekonomi"). Craft authentic English IELTS content strictly matching this topic, category, and tags.`
      : '';
  const metaRule = `Also include:
- "category": concise domain/category label (prefer "${cleanCat}" if provided, otherwise classify the topic cleanly).
- "tags": 3 concise relevant topic tags (strings, incorporating requested tags if applicable).
- "promptRecommendations": 3 specific follow-up prompt ideas the learner can click next to develop this topic further: [{"label":"short 3-5 word title","prompt":"ready-to-use prompt instruction in English or Indonesian","tag":"subtopic tag"}].`;

  if (gameType === 'speaking_spin') {
    return `You are an IELTS Speaking examiner and coach creating a "30-Second Speaking Idea Spin" challenge in English.
Section: Speaking ${part} | Topic: ${effectiveTopic} | Category: ${categoryLabel} | Target: Band ${bandLabel}
${bandGuide}${customBlock}
1. Write 1 fresh, authentic IELTS Speaking ${part} prompt ("prompt") matching the topic/custom request (if Part 2, write a concise Cue Card starting with "Describe ...").
2. Write 1 specific "mission" constraint (e.g., use a contrast linker + concrete example, or hedging + past habit).
3. Write 1 practical "formula" ("word X + word Y" or sentence frame).
4. Provide "samplesByBand": {"6.0":"","7.0":"","8.0":"","9.0":""} showing realistic 2-3 sentence spoken responses for Band 6.0, 7.0, 8.0, and 9.0.
5. ${metaRule}

Reply with ONLY valid JSON, no markdown:
{"gameType":"speaking_spin","part":"${part}","topic":"${effectiveTopic}","category":"","tags":[],"prompt":"","mission":"","timeSec":${part === 'Part 1' ? 30 : 40},"formula":"","samplesByBand":{"6.0":"","7.0":"","8.0":"","9.0":""},"promptRecommendations":[{"label":"","prompt":"","tag":""}]}`;
  }

  if (gameType === 'collocation_match') {
    return `You are an IELTS ${type === 'speaking' ? 'Speaking' : 'Academic Writing'} coach creating a "Collocation Speed Match" game in English.
Section: ${type} ${part} | Focus: ${categoryLabel} | Topic: ${effectiveTopic} | Target: Band ${bandLabel}
${bandGuide}${customBlock}
1. Create 6 Band ${bandLabel} collocation / word-formula pairs ("pairs": [{"id":"p1","left":"...","right":"...","example":"..."}]) specifically relevant to "${effectiveTopic}" where matching "left" + "right" forms a natural IELTS phrase. Ensure every left item uniquely pairs with only its own right item.
2. ${metaRule}

Reply with ONLY valid JSON, no markdown:
{"gameType":"collocation_match","part":"${part}","subType":"${categoryLabel}","topic":"${effectiveTopic}","category":"","tags":[],"targetBand":"${bandLabel}","title":"","pairs":[{"id":"p1","left":"","right":"","example":""}],"promptRecommendations":[{"label":"","prompt":"","tag":""}]}`;
  }

  if (gameType === 'register_duel') {
    return `You are an IELTS ${type === 'speaking' ? 'Speaking' : 'Academic Writing'} coach creating a "60-Second Register Duel" game in English.
Section: ${type} ${part} | Focus: ${categoryLabel} | Topic: ${effectiveTopic} | Target: Band ${bandLabel}
${bandGuide}${customBlock}
1. Create 5 quick rounds ("rounds") centred on "${effectiveTopic}" upgrading a weak/informal Band 5.5 expression ("informal") to a natural Band ${bandLabel} ${type === 'speaking' ? 'idiomatic/natural spoken' : 'academic'} equivalent.
   Each round: {"informal":"","context_sentence":"sentence with ___","options":["","",""],"correct_index":0,"formula":"","explanation":""}.
2. ${metaRule}

Reply with ONLY valid JSON, no markdown:
{"gameType":"register_duel","part":"${part}","subType":"${categoryLabel}","topic":"${effectiveTopic}","category":"","tags":[],"targetBand":"${bandLabel}","title":"","rounds":[{"informal":"","context_sentence":"","options":["","",""],"correct_index":0,"formula":"","explanation":""}],"promptRecommendations":[{"label":"","prompt":"","tag":""}]}`;
  }

  if (gameType === 'overview_hunter') {
    return `You are an IELTS Academic Writing Task 1 coach creating a "Data Detective: Overview Hunter" game in English.
Focus: ${categoryLabel} | Topic: ${effectiveTopic} | Target: Band ${bandLabel}
${bandGuide}${customBlock}
1. Write a realistic Task 1 prompt ("question") centred on "${effectiveTopic}" and a clear "visual" object ("line", "bar", "pie", "table", or "process").
2. Write 3 candidate Overview paragraphs ("options": ["","",""]):
   - ONLY 1 ("correct_index": 0, 1, or 2) meets Band ${bandLabel} (summarizes major trends/extremes/stages WITHOUT citing granular numbers or misreading data).
   - The other 2 must fail cleanly (e.g., one dumps specific numbers/percentages in the overview, and one misstates the main trend or omits half the visual).
3. Also provide "samples_by_band" showing short 1-2 sentence overview examples for Band 6.0, 7.0, 8.0, and 9.0 on this same chart.
4. Explain in "explanation" why the correct overview earns Band ${bandLabel} and why the other two lose marks.
5. ${metaRule}

Reply with ONLY valid JSON, no markdown:
{"gameType":"overview_hunter","part":"Task 1","subType":"${categoryLabel}","topic":"${effectiveTopic}","category":"","tags":[],"targetBand":"${bandLabel}","title":"","question":"","visual":null,"options":["","",""],"correct_index":0,"samples_by_band":{"6.0":"","7.0":"","8.0":"","9.0":""},"explanation":"","promptRecommendations":[{"label":"","prompt":"","tag":""}]}`;
  }

  if (gameType === 'order_scramble') {
    return `You are an IELTS ${type === 'speaking' ? 'Speaking' : 'Academic Writing'} teacher creating a Cohesion & Structure Ordering puzzle in English.
Task: ${type} ${part} | Focus: ${categoryLabel} | Topic: ${effectiveTopic} | Target: Band ${bandLabel}
${bandGuide}${customBlock}
1. Write a realistic short IELTS ${part} prompt ("question") on "${effectiveTopic}" and, if Writing Task 1, a compact "visual" (line/bar/pie/table/process).
2. Write a cohesive Band ${bandLabel} model response split into 5 logical consecutive blocks ("items": [{"id":"b1","role":"Introduction / Step","text":"..."}]) in the CORRECT order.
3. For each block, explain in "note" (English) why it belongs in that exact position.
4. ${metaRule}

Reply with ONLY valid JSON, no markdown:
{"gameType":"order_scramble","part":"${part}","subType":"${categoryLabel}","topic":"${effectiveTopic}","category":"","tags":[],"targetBand":"${bandLabel}","title":"","question":"","visual":null,"items":[{"id":"b1","role":"","text":"","note":""}],"promptRecommendations":[{"label":"","prompt":"","tag":""}]}`;
  }

  if (gameType === 'upgrade_spot') {
    return `You are an IELTS ${type === 'speaking' ? 'Speaking' : 'Academic Writing'} coach creating a "Spot & Upgrade to Band ${bandLabel}" mini-game in English.
Task: ${type} ${part} | Focus: ${categoryLabel} | Topic: ${effectiveTopic} | Target: Band ${bandLabel}
${bandGuide}${customBlock}
1. Create 4 short challenge rounds ("rounds") centred on "${effectiveTopic}". Each round has:
- "flawed_sentence": an English sentence containing a realistic Band 5.0-5.5 IELTS error.
- "options": 3 candidate rewrites (only 1 matches Band ${bandLabel} accuracy & register; 2 contain subtle traps).
- "correct_index": 0, 1, or 2.
- "formula": the exact grammar/collocation formula ("word X + word Y").
- "explanation": clear English explanation of why the correct option works and why the traps fail.
2. ${metaRule}

Reply with ONLY valid JSON, no markdown:
{"gameType":"upgrade_spot","part":"${part}","subType":"${categoryLabel}","topic":"${effectiveTopic}","category":"","tags":[],"targetBand":"${bandLabel}","title":"","rounds":[{"flawed_sentence":"","options":["","",""],"correct_index":0,"formula":"","explanation":""}],"promptRecommendations":[{"label":"","prompt":"","tag":""}]}`;
  }

  return `You are an official IELTS ${type === 'speaking' ? 'Speaking' : 'Academic Writing'} teacher creating an interactive "Complete the Band ${bandLabel} Model Answer" gap-fill puzzle in English.
Task: ${type} ${part} | Subtype: ${categoryLabel} | Topic: ${effectiveTopic} | Target: Band ${bandLabel}
${bandGuide}${customBlock}
1. Write a realistic IELTS ${part} prompt ("question") on "${effectiveTopic}". If Writing Task 1, include a clear "visual" object ("line", "bar", "pie", "table", or "process").
2. Write a Band ${bandLabel} model answer ("text_with_blanks") containing EXACTLY 6-8 blanks formatted strictly as {{0}}, {{1}}, {{2}}... inside the prose text (use \\n\\n between paragraphs).
   - Blanks should test sequencing words, linking devices, prepositions, collocations, and verb forms appropriate for Band ${bandLabel}.
3. Provide "blanks": [{"index":0,"answer":"...","explanation":"why this word/phrase fits grammatically and cohesively (English)"}].
4. Provide "distractors": 2 extra plausible English words/phrases that do NOT fit any blank.
5. Also provide "samples_by_band": {"6.0":"...","7.0":"...","8.0":"...","9.0":"..."} giving a concise 2-3 sentence comparison excerpt for each band level.
6. ${metaRule}

Reply with ONLY valid JSON, no markdown:
{"gameType":"gap_fill","part":"${part}","subType":"${categoryLabel}","topic":"${effectiveTopic}","category":"","tags":[],"targetBand":"${bandLabel}","title":"","question":"","visual":null,"text_with_blanks":"","blanks":[{"index":0,"answer":"","explanation":""}],"distractors":["",""],"samples_by_band":{"6.0":"","7.0":"","8.0":"","9.0":""},"promptRecommendations":[{"label":"","prompt":"","tag":""}]}`;
}

function buildReportTranslationPrompt(slice, feedbackLanguage) {
  const lang = resolveFeedbackLanguage(feedbackLanguage);
  return `You are an expert IELTS Academic bilingual editor.
Translate ALL string values inside the JSON object below into natural, clear, accurate ${lang}.
STRICT RULES:
1. Preserve the EXACT JSON structure, keys, and array lengths (do NOT add, remove, or reorder array items).
2. Keep any embedded English quotes, English IELTS terms, English collocations/examples, and Band numbers/symbols untouched in English inside the ${lang} explanation (for example, keep quoted candidate phrases or suggested English phrasings in English, while translating the explanatory sentence into ${lang}).
3. Return ONLY valid JSON matching the exact input schema, no markdown.

Input JSON to translate to ${lang}:
${JSON.stringify(slice)}`;
}

module.exports = {
  buildWritingReviewPrompt,
  buildReviewPrompt,
  buildSpeakingPartReviewPrompt,
  buildReportTranslationPrompt,
  buildQuestionPrompt,
  buildSpeakingSessionPrompt,
  buildQuestionFromImagePrompt,
  buildWritingGamePrompt,
  resolveFeedbackLanguage,
};
