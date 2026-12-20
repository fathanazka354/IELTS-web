export const WRITING_TASK2_CATEGORIES = [
  {
    id: 'opinion',
    label: 'Opinion (Agree / Disagree)',
    desc: 'Clear single stance (Agree/Disagree or Positive/Negative) with developed reasons & concession.',
    badge: 'Evaluation · Personal Opinion',
    targetCategory: 'evaluation',
    matchFn: (q) => q.promptCategory === 'evaluation' && ['agree_disagree', 'pos_neg'].includes(q.promptSubType),
  },
  {
    id: 'discussion',
    label: 'Discussion (Both Views)',
    desc: 'Examine both opposing perspectives (Side A & Side B) with Reporting View + optional personal opinion.',
    badge: 'Evaluation · Discussion / Combination',
    targetCategory: 'evaluation',
    matchFn: (q) => q.promptCategory === 'evaluation' && ['discussion', 'combination'].includes(q.promptSubType),
  },
  {
    id: 'problem_solution',
    label: 'Problem & Solution',
    desc: 'Causes & Effects, Causes & Solutions to Causes/Issue, or Effects & Solutions to Effects/Issue.',
    badge: 'Ideas Task · Causes / Effects / Solutions',
    targetCategory: 'ideas',
    matchFn: (q) =>
      q.promptCategory === 'ideas' &&
      ['causes_effects', 'causes_solutions_causes', 'causes_solutions_issue', 'effects_solutions_effects', 'effects_solutions_issue'].includes(
        q.promptSubType
      ),
  },
  {
    id: 'advantages_disadvantages',
    label: 'Advantages & Disadvantages',
    desc: 'Weigh benefits vs drawbacks (Do advantages outweigh disadvantages? OR What are the benefits & drawbacks?).',
    badge: 'Outweigh (Eval) / Benefits & Drawbacks (Ideas)',
    targetCategory: 'evaluation',
    matchFn: (q) => q.promptSubType === 'adv_outweigh_disadv' || q.promptSubType === 'others',
  },
  {
    id: 'two_part',
    label: 'Two-Part / Mixed Prompts',
    desc: 'Ideas – Evaluation Task & Evaluation – Ideas Task (two distinct analytical prompts in one question).',
    badge: 'Ideas–Eval / Eval–Ideas',
    targetCategory: 'ideas_evaluation',
    matchFn: (q) => ['ideas_evaluation', 'evaluation_ideas'].includes(q.promptCategory),
  },
];

export const FASTTRACK_THEMES = [
  {
    id: 'opinion',
    label: 'Opinion',
    shortDesc: 'Sudut pandang / pendapat (default dalam soal Task 2).',
    detail:
      'Kalimat yang menggambarkan suatu sudut pandang atau opini. Secara default, tema setiap kalimat dalam soal Task 2 adalah Opinion bila terdapat bridging seperti "Some people feel/believe...", "It is believed that...", atau "appears to be...".',
    bridgingExamples: ['Some people feel/believe that…', 'Other people say that…', 'It is believed that…', 'appears to be…', 'is often considered…'],
    example: '“Some people feel that it is always wrong to keep animals in captivity, for instance, in zoos.”',
  },
  {
    id: 'notion',
    label: 'Notion',
    shortDesc: 'Saran / anjuran / gagasan untuk menerapkan suatu opini.',
    detail:
      'Perkembangan lebih lanjut dari Opinion: kalimat yang menggambarkan saran, anjuran, atau usulan agar suatu ide diimplementasikan.',
    bridgingExamples: ['It would be better for us to…', 'It is suggested that…', 'should…', 'propose to…', 'ought to…'],
    example: '“It would be better for us to save money than to spend it, especially in the current economic situation.”',
  },
  {
    id: 'phenomenon',
    label: 'Phenomenon',
    shortDesc: 'Realisasi / tren / fakta yang sedang atau telah terjadi.',
    detail:
      'Perkembangan lebih lanjut dari Notion: menggambarkan implementasi, tren, atau kondisi nyata yang sedang berlangsung di masyarakat.',
    bridgingExamples: ['has now become popular…', 'are replacing…', 'is increasing…', 'Many people today find that…', 'More and more…'],
    example: '“Keeping animals in captivity such as zoos has now been popular, even now that they have evolved into ‘animal parks’.”',
  },
  {
    id: 'problem',
    label: 'Problem',
    shortDesc: 'Permasalahan / kekhawatiran akibat suatu phenomenon.',
    detail:
      'Perkembangan lebih lanjut dari Phenomenon: menekankan masalah, risiko, atau kekhawatiran yang timbul dari sebuah tren atau peristiwa.',
    bridgingExamples: ['continues to be a concern…', 'are worried about…', 'is a serious problem…', 'are concerned about…', 'difficult to…'],
    example: '“Illiteracy continues to be a concern for many countries in the world today.”',
  },
];

export const PROMPT_CATEGORIES = [
  {
    id: 'ideas',
    label: 'Ideas Task',
    shortDesc: 'Biasanya berbentuk What-Are / Why / How Questions.',
    focus: 'Fokus pada banyaknya ide/saran yang relevan (how many ideas we can propose), BUKAN pendapat pribadi yang kuat.',
  },
  {
    id: 'evaluation',
    label: 'Evaluation Task',
    shortDesc: 'Biasanya berbentuk Yes-No / Discuss / Opinion Questions.',
    focus: 'Fokus pada argumen kuat dan meyakinkan secara akademis (how strong / convincing our arguments are).',
  },
  {
    id: 'ideas_evaluation',
    label: 'Ideas – Evaluation Task',
    shortDesc: 'Pertanyaan 1 meminta ide, pertanyaan 2 meminta evaluasi/pilihan terbaik.',
    focus: 'Ajukan alternatif ide terlebih dahulu, lalu evaluasi dan tentukan mana yang paling penting/efektif.',
  },
  {
    id: 'evaluation_ideas',
    label: 'Evaluation – Ideas Task',
    shortDesc: 'Pertanyaan 1 meminta evaluasi, pertanyaan 2 meminta ide/solusi lain.',
    focus: 'Nilai efektivitas gagasan utama terlebih dahulu, lalu usulkan alternatif/solusi tambahan yang relevan.',
  },
];

export const PROMPT_SUBTYPES = {
  ideas: [
    {
      id: 'causes_effects',
      label: 'Causes Effects',
      desc: 'Menanyakan penyebab dan dampak dari suatu isu/fenomena.',
      cue: 'Why is this happening? What impacts/effects may it have?',
    },
    {
      id: 'causes_solutions_causes',
      label: 'Problems Solutions – Causes & Solutions to Causes',
      desc: 'Menanyakan penyebab suatu isu dan solusi untuk mengatasi penyebab tersebut.',
      cue: 'What problems cause this, and how can they (those causes) be solved?',
    },
    {
      id: 'causes_solutions_issue',
      label: 'Problems Solutions – Causes & Solutions to Issue',
      desc: 'Menanyakan penyebab suatu isu dan solusi untuk mengatasi isu utamanya.',
      cue: 'What causes this situation, and how can [stakeholders] overcome the problem?',
    },
    {
      id: 'effects_solutions_effects',
      label: 'Problems Solutions – Effects & Solutions to Effects',
      desc: 'Menanyakan dampak suatu isu dan solusi untuk mengatasi dampak tersebut.',
      cue: 'What problems does it cause, and how can those problems be solved?',
    },
    {
      id: 'effects_solutions_issue',
      label: 'Problems Solutions – Effects & Solutions to Issue',
      desc: 'Menanyakan dampak suatu isu dan solusi untuk mengatasi isu utamanya.',
      cue: 'What problems does X cause? What solutions can you suggest to curb X?',
    },
    {
      id: 'others',
      label: 'Others (incl. Advantages vs Disadvantages)',
      desc: 'Pertanyaan ide lainnya, termasuk "What could be the benefits and drawbacks?" tanpa menanyakan mana yang lebih berat.',
      cue: 'What could be the benefits and drawbacks of this notion?',
    },
  ],
  evaluation: [
    {
      id: 'discussion',
      label: 'Discussion – Discuss Both Views',
      desc: 'Membahas dua sudut pandang berseberangan tanpa wajib memberi opini pribadi eksplisit.',
      cue: 'Discuss these opposing views / consider both sides of this debate.',
    },
    {
      id: 'agree_disagree',
      label: 'Personal Opinion – Agree vs Disagree',
      desc: 'Menanyakan sejauh mana Anda setuju atau tidak setuju terhadap suatu pernyataan.',
      cue: 'To what extent do you agree or disagree? / How far do you support this idea?',
    },
    {
      id: 'adv_outweigh_disadv',
      label: 'Personal Opinion – Advantages Outweigh Disadvantages',
      desc: 'Menanyakan apakah kelebihan lebih besar daripada kekurangan.',
      cue: 'Do the benefits/advantages outweigh the drawbacks/disadvantages?',
    },
    {
      id: 'pos_neg',
      label: 'Personal Opinion – Positive vs Negative Development',
      desc: 'Menilai apakah suatu perkembangan bersifat positif atau negatif.',
      cue: 'Is this a positive or negative development?',
    },
    {
      id: 'combination',
      label: 'Combination – Discuss Both Views & Give Your Opinion',
      desc: 'Kombinasi Discussion dan Personal Opinion: bahas dua sisi lalu beri opini sendiri.',
      cue: 'Discuss both views and give your own opinion / reach a conclusion.',
    },
  ],
  ideas_evaluation: [
    {
      id: 'ideas_then_eval',
      label: 'Ideas → Evaluation',
      desc: 'Mengajukan beberapa ide alternatif terlebih dahulu, kemudian mengevaluasi mana yang paling penting/tepat.',
      cue: 'What other X are equal or greater? Which one is the most important?',
    },
  ],
  evaluation_ideas: [
    {
      id: 'eval_then_ideas',
      label: 'Evaluation → Ideas',
      desc: 'Mengevaluasi efektivitas/tingkat persetujuan pada satu hal, lalu mengusulkan ide/cara alternatif lainnya.',
      cue: 'How effective do you think X is? What other ways can you propose?',
    },
  ],
};

export const POV_COUNT_OPTIONS = [
  {
    id: 'one',
    label: "One Person's POV",
    when: 'Ideas Task & Do Advantages Outweigh Disadvantages',
    defaultWhose: 'yours',
  },
  {
    id: 'two',
    label: "Two People's POV",
    when: 'Discuss Both Views, Positive–Negative, dan Agree–Disagree',
    defaultWhose: 'yours_opposing',
  },
  {
    id: 'three',
    label: "Three People's POV",
    when: 'Discuss Both Views and Give Your Opinion (Combination)',
    defaultWhose: 'side_a_b_yours',
  },
];

export const WHOSE_POV_OPTIONS = [
  { id: 'yours', label: 'Yours', desc: 'Hanya sudut pandang penulis sendiri (gunakan Impersonal Style bila memungkinkan).' },
  { id: 'side_a_b', label: 'Side A (pros) & Side B (cons)', desc: 'Dua pihak eksternal yang berseberangan (gunakan Reporting View di kedua body).' },
  { id: 'yours_opposing', label: 'Yours & The Opposing View', desc: 'Pendapat penulis (body utama) + sudut pandang lawan (concession/counter-argument).' },
  { id: 'side_a_b_yours', label: 'Side A (pros), Side B (cons), and Yours', desc: 'Dua pihak eksternal (RV di Body 1 & Body 2) + posisi pribadi penulis (IP di Intro/Conclusion).' },
];

export const ESSAY_ELEMENT_LEGEND = [
  { code: 'BG', name: 'Background', desc: 'Latar belakang singkat opsional untuk membingkai isu.' },
  { code: 'IS', name: 'Issue', desc: 'Parafrase topik dari Task Instruction (wajib selaras Tema, OW & RT).' },
  { code: 'TST', name: 'Thesis Statement', desc: 'Jawaban langsung atas Prompt sekaligus peta urutan Body Paragraph.' },
  { code: 'BR', name: 'Bridging', desc: 'Connectors/linking words yang menjaga alur antar ide & paragraf.' },
  { code: 'TS', name: 'Topic Sentence', desc: 'Ide utama dalam paragraf.' },
  { code: 'SS', name: 'Supporting Sentence', desc: 'Penjelasan, contoh, detail ekstra, atau penegasan atas TS.' },
  { code: 'RV', name: 'Reporting View', desc: 'Penanda POV pihak ketiga (e.g., "Proponents argue that...", "It might be said that...").' },
  { code: 'IP', name: 'Impersonal Style', desc: 'Cara akademik menyampaikan POV penulis tanpa terlalu sering memakai "I" (e.g., "It seems that...").' },
];

export const FASTTRACK_QUESTIONS = [
  {
    id: 'ft_pets_comb',
    source: 'Evaluation · Combination (Discuss Both Views + Opinion)',
    topicLabel: 'Children & Pets',
    topicText:
      'Some people believe that all children should have a pet or an animal to look after. Other people disagree, however, saying that this depends on a child’s circumstances.',
    promptText: 'Consider these opposing views, and give your own opinion.',
    theme: 'opinion',
    bridgingPhrases: ['Some people believe that', 'Other people disagree, however, saying that'],
    organizingSummary: '1) children have a pet or an animal | 2) disagreement that children should have a pet or an animal',
    restrictingSummary: 'Some people believe that, all, should, to look after, other people disagree, however, saying that this depends on a child’s circumstances',
    coreKeywords: ['children', 'have', 'pet', 'animal'],
    restrictingKeywords: ['all', 'should', 'look after', 'depends', 'circumstances'],
    promptCategory: 'evaluation',
    promptSubType: 'combination',
    povCount: 'three',
    whosePov: 'side_a_b_yours',
    explanation:
      'Tema: Opinion (ditandai bridging "Some people believe that..." & "Other people disagree..."). Inti topik (OW) adalah kepemilikan hewan peliharaan oleh anak dan ketidaksetujuan atas gagasan tersebut; kata pembatas (RT) termasuk "all", "should", "to look after", dan "depends on a child’s circumstances". Prompt meminta membahas dua sisi sekaligus memberi opini pribadi → Evaluation Task (Combination) → Three People’s POV (Side A, Side B, and Yours).',
    sampleIdeas: {
      body1: 'Side A (Pros): Belajar tanggung jawab & rutinitas harian; memahami nutrisi/biologi; dukungan emosional membuat anak lebih percaya diri.',
      body2: 'Side B (Cons): Tidak semua keluarga mampu secara finansial/stabil; risiko hewan terlantar; tidak semua anak tertarik memelihara hewan.',
      stance: 'Yours: Sebaiknya bergantung pada minat, kemampuan, dan kondisi keluarga anak, bukan diwajibkan untuk semua anak.',
    },
  },
  {
    id: 'ft_uni_cost',
    source: 'Ideas · Causes & Solutions to Issue',
    topicLabel: 'University Education Cost',
    topicText:
      'Many people today find that the cost of attaining a university-level education is extremely high for the students and their families.',
    promptText: 'What are the causes of this situation, and how can governments, universities and the students themselves overcome the problem?',
    theme: 'phenomenon',
    bridgingPhrases: ['Many people today find that'],
    organizingSummary: 'the cost of (attaining) education is high',
    restrictingSummary: 'Many people today find that, university-level, extremely, for the students and their families, governments, universities and the students themselves',
    coreKeywords: ['cost', 'education', 'high'],
    restrictingKeywords: ['university-level', 'extremely', 'students', 'families', 'governments', 'universities'],
    promptCategory: 'ideas',
    promptSubType: 'causes_solutions_issue',
    povCount: 'one',
    whosePov: 'yours',
    explanation:
      'Tema: Phenomenon (tren nyata saat ini, ditandai "Many people today find that..."). OW adalah inti subjek–predikat "the cost of education is high". RT mencakup pembatas "university-level", "extremely", serta tiga aktor solusi wajib: governments, universities, dan students themselves. Karena menanyakan penyebab dan cara mengatasi masalahnya (issue), ini adalah Ideas Task — Causes and Solutions to Issue dengan One Person’s POV (Yours).',
    sampleIdeas: {
      body1: 'Causes: Berkurangnya subsidi pemerintah; biaya hidup meningkat; sulitnya kerja paruh waktu yang layak bagi mahasiswa.',
      body2: 'Solutions (3 aktor wajib): Pemerintah memulihkan subsidi/beasiswa; universitas menawarkan program lebih singkat/magang berbayar; mahasiswa fleksibel menabung dulu.',
      stance: 'POV Penulis (Impersonal Style): Tidak perlu opini pro/kontra — fokus pada banyaknya ide relevan yang menjawab 3 aktor.',
    },
  },
  {
    id: 'ft_gym_notion',
    source: 'Evaluation · Personal Opinion (Agree vs Disagree)',
    topicLabel: 'Employee Gym Subsidies',
    topicText:
      'It is suggested that companies provide their employees subsidized membership in gyms and sports clubs on the grounds of the positive impact it may contain, which is making their staff healthier and thus more effective at work.',
    promptText: 'To what extent do you agree?',
    theme: 'notion',
    bridgingPhrases: ['It is suggested that'],
    organizingSummary: 'companies provide their employees subsidized membership in gyms and sports clubs',
    restrictingSummary: 'It is suggested that, on the grounds of the positive impact, healthier, more effective at work',
    coreKeywords: ['companies', 'provide', 'employees', 'subsidized', 'membership', 'gyms'],
    restrictingKeywords: ['positive', 'impact', 'healthier', 'effective', 'work'],
    promptCategory: 'evaluation',
    promptSubType: 'agree_disagree',
    povCount: 'two',
    whosePov: 'yours_opposing',
    explanation:
      'Perhatikan jebakan tema! Bridging "It is suggested that" menunjukkan tema Notion (bukan Phenomenon!). OW-nya berfokus pada "companies provide subsidized membership" (bukan sekadar "employees increasing productivity"). Prompt menanyakan "To what extent do you agree?" → Personal Opinion (Agree vs Disagree), bukan Advantages Outweigh Disadvantages. POV-nya Two People’s POV: Yours & The Opposing View.',
    sampleIdeas: {
      body1: 'Your Arguments: Pekerja lebih bugar & minim stres → output meningkat; work-life balance membaik; kepuasan kerja naik.',
      body2: 'Concession (Opposing View + Rejecting Argument): Sulit diukur efektivitasnya (berbeda dari pelatihan kerja), namun dapat diatasi dengan program terukur sesuai kebutuhan perusahaan.',
      stance: 'Yours (Agree): Setuju jika dirancang secara terukur dan berimbang dengan pelatihan karier.',
    },
  },
  {
    id: 'ft_crime_teen',
    source: 'Ideas · Causes & Solutions to Causes',
    topicLabel: 'Teenage Crime Rate',
    topicText: 'The crime rate among teenagers has increased dramatically in many countries.',
    promptText: 'What problems cause this, and how can they be solved?',
    theme: 'problem',
    bridgingPhrases: ['has increased dramatically'],
    organizingSummary: 'crime rate has increased',
    restrictingSummary: 'among teenagers, dramatically, in many countries',
    coreKeywords: ['crime', 'rate', 'increased'],
    restrictingKeywords: ['teenagers', 'dramatically', 'many', 'countries'],
    promptCategory: 'ideas',
    promptSubType: 'causes_solutions_causes',
    povCount: 'one',
    whosePov: 'yours',
    explanation:
      'Kenaikan angka kriminalitas remaja menggambarkan dampak buruk nyata → tema Problem. Perhatikan kata "they" pada "how can they be solved?" merujuk kembali pada "What problems cause this" → Causes and Solutions to Causes! Karena Ideas Task, POV-nya One Person’s POV (Yours).',
    sampleIdeas: {
      body1: 'Causes: Kemiskinan/pengangguran; kurangnya pengawasan keluarga; pengaruh pergaulan & media penuh kekerasan.',
      body2: 'Solutions to Causes: Beasiswa & pelatihan vokasi (atasi kemiskinan); dukungan/konseling orang tua; regulasi konten kekerasan.',
      stance: 'Fokus pada keterkaitan langsung: setiap solusi di Body 2 harus menjawab penyebab di Body 1.',
    },
  },
  {
    id: 'ft_crime_rise_opinion',
    source: 'Ideas · Causes Effects',
    topicLabel: 'Rising Youth Crime',
    topicText: 'Crime appears to be rising in most countries in the world, especially among young people.',
    promptText: 'What are the causes of this trend, and what impacts may it have on society?',
    theme: 'opinion',
    bridgingPhrases: ['appears to be'],
    organizingSummary: 'the rise of crime',
    restrictingSummary: 'appears to be, in most countries, in the world, especially, among young people',
    coreKeywords: ['crime', 'rising'],
    restrictingKeywords: ['most', 'countries', 'world', 'especially', 'young', 'people'],
    promptCategory: 'ideas',
    promptSubType: 'causes_effects',
    povCount: 'one',
    whosePov: 'yours',
    explanation:
      'Jebakan klasik pada Tema! Meskipun tampak seperti fakta/masalah, kata "appears to be" adalah bridging yang menunjukkan bahwa pernyataan ini adalah Opinion (bukan Problem/Phenomenon). Predikat hakikinya adalah "rising" (bukan "appears"). Prompt menanyakan penyebab dan dampak → Ideas Task: Causes Effects, One Person’s POV (Yours).',
    sampleIdeas: {
      body1: 'Causes: Ketimpangan ekonomi; lemahnya penegakan hukum; pengaruh media sosial/geng remaja.',
      body2: 'Effects: Rasa tidak aman di masyarakat; beban anggaran kepolisian & pengadilan; terhambatnya produktivitas & investasi.',
      stance: 'POV Penulis: Sajikan sebab-akibat secara objektif dengan gaya impersonal.',
    },
  },
  {
    id: 'ft_global_trade',
    source: 'Evaluation · Advantages Outweigh Disadvantages',
    topicLabel: 'Global Trade & Transport',
    topicText:
      'As global trade increases, many goods, including those we use on a daily basis, are produced in other countries and have to be transported long distances.',
    promptText: 'Do the benefits of this trend outweigh the drawbacks?',
    theme: 'phenomenon',
    bridgingPhrases: ['As global trade increases', 'are produced', 'have to be transported'],
    organizingSummary: 'many goods are produced in other countries and transported long distances',
    restrictingSummary: 'as global trade increases, including those we use on a daily basis',
    coreKeywords: ['goods', 'produced', 'transported'],
    restrictingKeywords: ['global', 'trade', 'daily', 'other', 'countries', 'long', 'distances'],
    promptCategory: 'evaluation',
    promptSubType: 'adv_outweigh_disadv',
    povCount: 'one',
    whosePov: 'yours',
    explanation:
      'Menggambarkan fenomena perdagangan global yang sedang terjadi → Phenomenon. Kata kunci "outweigh" menandakan Evaluation Task — Personal Opinion: Advantages Outweigh Disadvantages, yang termasuk ke dalam One Person’s POV (Yours).',
    sampleIdeas: {
      body1: 'Benefits: Pilihan barang lebih luas & harga kompetitif; mendorong pertumbuhan ekonomi negara eksportir.',
      body2: 'Drawbacks: Emisi karbon dari transportasi jarak jauh; ketergantungan pada rantai pasok luar negeri; menekan industri lokal.',
      stance: 'Yours: Pastikan di Intro & Conclusion tegas menyatakan sisi mana yang lebih signifikan (outweigh).',
    },
  },
  {
    id: 'ft_save_money',
    source: 'Evaluation · Personal Opinion (Agree vs Disagree)',
    topicLabel: 'Saving vs Spending Money',
    topicText: 'It would be better for us to save money than to spend it, especially in the current economic situation.',
    promptText: 'How far do you agree with this statement?',
    theme: 'notion',
    bridgingPhrases: ['It would be better for us to'],
    organizingSummary: 'save money than spend it',
    restrictingSummary: 'It would be better for us to, especially, in the current economic situation',
    coreKeywords: ['save', 'money', 'spend'],
    restrictingKeywords: ['especially', 'current', 'economic', 'situation'],
    promptCategory: 'evaluation',
    promptSubType: 'agree_disagree',
    povCount: 'two',
    whosePov: 'yours_opposing',
    explanation:
      'Frasa "It would be better for us to..." adalah bridging khas anjuran/saran → tema Notion. Prompt "How far do you agree?" adalah Evaluation Task (Agree vs Disagree) → Two People’s POV (Yours & The Opposing View).',
    sampleIdeas: {
      body1: 'Yours (Save): Dana darurat saat krisis; melatih disiplin finansial; meredam risiko krisis ekonomi akibat konsumsi berlebih.',
      body2: 'Concession (Opposing View): Pengeluaran tetap dibutuhkan untuk kebutuhan harian & menggerakkan ekonomi, tetapi belanja berlebihan tetap tidak bijak.',
      stance: 'Yours: Lebih baik memprioritaskan tabungan secara bijak sambil tetap menjaga konsumsi esensial.',
    },
  },
  {
    id: 'ft_cybercrime_eff_iss',
    source: 'Ideas · Effects & Solutions to Issue',
    topicLabel: 'Cybercrime & Hacking',
    topicText: 'Many people today are worried about “cybercrime” such as hacking and identity theft.',
    promptText: 'What problems does “cybercrime” cause, and what solutions can you suggest for ordinary people and businesses to take?',
    theme: 'problem',
    bridgingPhrases: ['Many people today are worried about'],
    organizingSummary: 'worried about cybercrime',
    restrictingSummary: 'Many people today, such as hacking and identity theft, ordinary people and businesses',
    coreKeywords: ['cybercrime', 'hacking', 'identity'],
    restrictingKeywords: ['many', 'today', 'worried', 'ordinary', 'businesses'],
    promptCategory: 'ideas',
    promptSubType: 'effects_solutions_issue',
    povCount: 'one',
    whosePov: 'yours',
    explanation:
      'Frasa "are worried about" jelas menunjukkan tema Problem. Pertanyaan 1 menanyakan dampak ("What problems does cybercrime cause"), dan pertanyaan 2 meminta solusi dari "ordinary people" dan "businesses" untuk mencegah/mengatasi cybercrime (issue) → Ideas Task: Effects and Solutions to Issue (One Person’s POV: Yours).',
    sampleIdeas: {
      body1: 'Problems/Effects: Kerugian finansial individu/bank; dana curian mendanai kejahatan lain; stres & kecemasan korban.',
      body2: 'Solutions (2 aktor wajib): Individu memperkuat password & kesadaran keamanan data; bisnis meningkatkan sistem deteksi & bekerja sama dengan polisi.',
      stance: 'Jangan lupa mencakup kedua aktor (ordinary people & businesses).',
    },
  },
  {
    id: 'ft_film_violence',
    source: 'Ideas · Effects & Solutions to Effects',
    topicLabel: 'Violence in Films',
    topicText: 'Many people believe that the high levels of violence in films today are causing serious social problems.',
    promptText: 'What are these problems and how can they be solved?',
    theme: 'opinion',
    bridgingPhrases: ['Many people believe that'],
    organizingSummary: 'violence in films causes social problems',
    restrictingSummary: 'Many people believe that, high levels of, today, serious',
    coreKeywords: ['violence', 'films', 'causing', 'social', 'problems'],
    restrictingKeywords: ['high', 'levels', 'today', 'serious'],
    promptCategory: 'ideas',
    promptSubType: 'effects_solutions_effects',
    povCount: 'one',
    whosePov: 'yours',
    explanation:
      'Awalan "Many people believe that..." membuat tema utamanya menjadi Opinion (meskipun isinya menyinggung masalah sosial). Kata "these problems" merujuk ke dampak sosial, dan "they" pada "how can they be solved?" merujuk ke dampak tersebut → Effects and Solutions to Effects (One Person’s POV: Yours).',
    sampleIdeas: {
      body1: 'Effects (Social Problems): Normalisasi perilaku agresif pada anak; meningkatnya tindak kriminal tiruan; kecemasan sosial.',
      body2: 'Solutions to Effects: Sistem sensor/rating usia ketat; edukasi literasi media di sekolah; konseling bagi remaja terdampak.',
      stance: 'Fokus pada keterkaitan langsung antara dampak sosial dan solusinya.',
    },
  },
  {
    id: 'ft_gym_ideas_other',
    source: 'Ideas · Others (Advantages vs Disadvantages)',
    topicLabel: 'Workplace Gym Benefits',
    topicText:
      'Some employers offer their employees subsidized membership in gyms and sports clubs, believing that this will make their staff healthier and thus more effective at work.',
    promptText: 'What could be the benefits and drawbacks of this notion?',
    theme: 'phenomenon',
    bridgingPhrases: ['Some employers offer'],
    organizingSummary: 'employers offer subsidized membership in gyms and sports clubs',
    restrictingSummary: 'Some, believing that this will make their staff healthier and thus more effective at work',
    coreKeywords: ['employers', 'offer', 'subsidized', 'membership', 'gyms'],
    restrictingKeywords: ['some', 'healthier', 'effective', 'work'],
    promptCategory: 'ideas',
    promptSubType: 'others',
    povCount: 'one',
    whosePov: 'yours',
    explanation:
      'Perhatikan perbedaan halus! "What could be the benefits and drawbacks?" (tanpa kata "outweigh") meminta daftar ide pro dan kontra secara objektif, BUKAN mengevaluasi mana yang lebih kuat → Ideas Task: Others (Advantages vs Disadvantages), One Person’s POV (Yours).',
    sampleIdeas: {
      body1: 'Benefits: Produktivitas meningkat karena staf lebih bugar; work-life balance lebih baik; kepuasan kerja meningkat.',
      body2: 'Drawbacks: Efektivitas sulit diukur secara kuantitatif; anggaran bisa lebih efektif untuk pelatihan kerja/career progression.',
      stance: 'JANGAN menulis "outweigh" di kesimpulan — cukup rangkum kedua sisi.',
    },
  },
  {
    id: 'ft_recruiting_disc',
    source: 'Evaluation · Discussion (Discuss Both Views)',
    topicLabel: 'Recruitment: Independent vs Team',
    topicText:
      'Some people think that when recruiting, companies should aim to take on people who are innovative and able to work independently while others consider they should recruit people who are able to work in a team and follow instructions.',
    promptText: 'Discuss these opposing views.',
    theme: 'opinion',
    bridgingPhrases: ['Some people think that', 'while others consider'],
    organizingSummary: '1) companies recruit innovative/independent people | 2) companies recruit team-oriented people',
    restrictingSummary: 'Some people think that, when recruiting, should aim to, while others consider, follow instructions',
    coreKeywords: ['companies', 'recruit', 'innovative', 'independently', 'team'],
    restrictingKeywords: ['recruiting', 'should', 'able', 'follow', 'instructions'],
    promptCategory: 'evaluation',
    promptSubType: 'discussion',
    povCount: 'two',
    whosePov: 'side_a_b',
    explanation:
      'Ada dua sudut pandang berbeda (bridging "Some people think..." & "others consider...") → Tema Opinion. Karena prompt HANYA meminta "Discuss these opposing views" tanpa "give your own opinion", ini adalah Evaluation Task — Discussion → Two People’s POV: Side A (pros) & Side B (cons).',
    sampleIdeas: {
      body1: 'Side A (RV): Pekerja inovatif & mandiri mendorong kreativitas, pemecahan masalah baru, dan kecepatan adaptasi.',
      body2: 'Side B (RV): Pekerja kolaboratif & taat instruksi menjaga konsistensi operasional, sinergi tim, dan minim konflik.',
      stance: 'Gunakan Reporting View di kedua paragraf tanpa memihak secara pribadi.',
    },
  },
  {
    id: 'ft_traditional_shops',
    source: 'Evaluation · Positive vs Negative Development',
    topicLabel: 'Traditional Shops vs Online Retail',
    topicText: 'Many cities are replacing traditional shops with large shopping centres and online retail.',
    promptText: 'Is this a positive or negative development?',
    theme: 'phenomenon',
    bridgingPhrases: ['are replacing'],
    organizingSummary: 'cities are replacing traditional shops with large shopping centres and online retail',
    restrictingSummary: 'Many, traditional, large',
    coreKeywords: ['cities', 'replacing', 'shops', 'shopping', 'retail'],
    restrictingKeywords: ['many', 'traditional', 'large', 'online'],
    promptCategory: 'evaluation',
    promptSubType: 'pos_neg',
    povCount: 'two',
    whosePov: 'yours_opposing',
    explanation:
      'Menggambarkan tren nyata yang sedang berlangsung ("are replacing") → Phenomenon. Pertanyaan "Is this a positive or negative development?" adalah Evaluation Task — Personal Opinion (Positive vs Negative Development) → Two People’s POV: Yours & The Opposing View.',
    sampleIdeas: {
      body1: 'Side 1 (e.g., Negative/Concession): Hilangnya usaha kecil lokal, berkurangnya interaksi komunitas, dan peningkatan limbah kemasan.',
      body2: 'Side 2 (Positive / Yours): Kenyamanan belanja satu atap, harga kompetitif, serta efisiensi waktu bagi pekerja urban.',
      stance: 'Pastikan posisi (positive atau negative) jelas dan konsisten dari Intro hingga Conclusion.',
    },
  },
  {
    id: 'ft_group_presentation',
    source: 'Ideas – Evaluation Task',
    topicLabel: 'Presentation Skills at Work',
    topicText: 'Knowing how to make a group presentation is the most important skill for anyone in the world of work today.',
    promptText:
      'What other work skills are of equal or greater importance than presentation and public speaking skills? Which skill is the most important ability for most people these days?',
    theme: 'opinion',
    bridgingPhrases: ['is the most important skill'],
    organizingSummary: 'knowing how to make a group presentation is the most important skill',
    restrictingSummary: 'for anyone, in the world of work today',
    coreKeywords: ['group', 'presentation', 'most', 'important', 'skill'],
    restrictingKeywords: ['anyone', 'world', 'work', 'today'],
    promptCategory: 'ideas_evaluation',
    promptSubType: 'ideas_then_eval',
    povCount: 'one',
    whosePov: 'yours',
    explanation:
      'Pernyataan ini adalah klaim penilaian ("the most important") → tema Opinion. Pertanyaan 1 meminta alternatif ide ("What other work skills...?") [Ideas], lalu Pertanyaan 2 meminta mengevaluasi/memilih yang paling penting ("Which skill is the most important...?") [Evaluation] → Ideas – Evaluation Task!',
    sampleIdeas: {
      body1: 'Ideas (Other Skills): Workload & time management; team leadership & objective setting.',
      body2: 'Evaluation: Mengapa workload management lebih krusial dibandingkan public speaking di era kerja jarak jauh modern.',
      stance: 'Simpulkan dengan jelas skill mana yang paling menentukan bagi mayoritas pekerja.',
    },
  },
  {
    id: 'ft_police_patrols',
    source: 'Evaluation – Ideas Task',
    topicLabel: 'Police Street Patrols',
    topicText: 'Having police officers patrol the streets is often considered an essential way to reduce crime.',
    promptText: 'How effective do you think police street patrols are? What other ways of reducing crime can you propose?',
    theme: 'opinion',
    bridgingPhrases: ['is often considered'],
    organizingSummary: 'police officers patrol the streets to reduce crime',
    restrictingSummary: 'is often considered, an essential way',
    coreKeywords: ['police', 'patrol', 'streets', 'reduce', 'crime'],
    restrictingKeywords: ['often', 'considered', 'essential'],
    promptCategory: 'evaluation_ideas',
    promptSubType: 'eval_then_ideas',
    povCount: 'one',
    whosePov: 'yours',
    explanation:
      'Frasa "is often considered" adalah bridging khas Opinion. Pertanyaan 1 meminta evaluasi efektivitas ("How effective do you think...?") [Evaluation], diikuti Pertanyaan 2 meminta ide alternatif ("What other ways... can you propose?") [Ideas] → Evaluation – Ideas Task!',
    sampleIdeas: {
      body1: 'Evaluation: Efektif menekan kejahatan jalanan (contoh: zero tolerance di New York), namun kurang menyentuh kejahatan siber/tersembunyi.',
      body2: 'Other Ways (Ideas): Hukuman yang memberi efek jera; peningkatan tim forensik/siber; keamanan pribadi & komunitas.',
      stance: 'Seimbangkan evaluasi efektivitas di awal dengan usulan strategi pelengkap di Body 2.',
    },
  },
];

export const IMITATIVE_PAIRS = [
  {
    id: 'im_tech_free_time',
    title: 'New Technologies & Children’s Free Time',
    sourceLabel: 'Evaluation: Outweigh → Combination (Discuss Both Views + Opinion)',
    modelQuestion: 'New technologies have changed the way children spend their free time. Do advantages of this outweigh disadvantages?',
    modelAspects: {
      theme: 'Phenomenon',
      owRt: 'OW: new technologies change children’s free time | RT: no extra actors',
      promptType: 'Evaluation – Personal Opinion (Advantages Outweigh Disadvantages)',
      pov: "One Person's POV (Yours)",
    },
    targetQuestion:
      'Some people claim that today’s technologies have changed the way children spend their free time, leading to some problems. Others say that this phenomenon benefits children in some respects. Consider both sides of this debate and present your own opinion.',
    targetAspects: {
      theme: 'Opinion (dilengkapi fakta Phenomenon)',
      owRt: 'OW: technologies change free time (problems vs benefits) | RT: Some people claim, today’s, in some respects, Others say',
      promptType: 'Evaluation – Combination (Discuss Both Views & Give Your Opinion)',
      pov: "Three People's POV (Side A, Side B & Yours)",
    },
    body1Core:
      'technology has added more options to the range of entertainment sources when other ways are unavailable. For example, children can play online games at home with other players in case of bad weather; alternatively, social networks such as Facebook are a nice way to talk to friends who are far away. {{B1_MID}} technology has created many affordable activities for enjoyment for even children whose families are not too wealthy. While some pastimes, such as golf and stamp collection, can be too expensive for many, video games and portable music players seem to be more popular amongst average people.',
    body2Core:
      'the first drawback is a sedentary lifestyle, which results from spending too much time using the computer or mobile phone and neglecting some outdoor activities. This lifestyle is prone to entail many health problems, such as obesity and damaged eyesight. Another outcome is poor academic performance when children become seriously addicted to games and social networks and lose their attention in the classroom. Besides, some healthy sports and arts activities can disappear in the future if there are too few people interested in them.',
    modelIntro:
      'In this modern age, the introduction of new technologies is often accompanied by significant impacts on our lives. Children, accordingly, have altered their usual habits in their leisure time due to such technological influence. There can be both benefits and drawbacks of this change, but I believe it is still more negative than positive.',
    modelBody1Open: 'In the positive aspect, children certainly have benefited much from technology. Firstly,',
    modelBody1Mid: 'Secondly,',
    modelBody2Open: 'Nevertheless, new technologies also have more significant adverse effects.',
    modelConclusion:
      'In conclusion, new technologies are likely to cause more problems. They, accordingly, need to be appropriately controlled.',
    slots: {
      intro: {
        label: '1. Introduction (Tema + OW/RT + Thesis Statement baru)',
        hint: 'Ubah bridging agar selaras dengan "Some people claim..." & "Others say..." (Opinion), sebut kedua sisi (problems vs benefits), lalu tulis Thesis Statement untuk Discuss Both Views + Give Your Opinion (Three People’s POV).',
        placeholder: 'Nowadays, technologies have changed the way children spend their leisure time...',
      },
      body1Open: {
        label: '2a. Body 1 Opening — Collocation & Reporting View (Side A)',
        hint: 'Ganti "In the positive aspect..." menjadi penanda dua sisi + Reporting View pihak ketiga (proponents / supporters / some people).',
        placeholder: 'On the one hand, proponents of this trend say that...',
      },
      body1Mid: {
        label: '2b. Body 1 Mid Connector — Bridging + Reporting View',
        hint: 'Ganti "Secondly," menjadi bridging + Reporting View lanjutan (e.g., "Moreover, it might be said that" / "Furthermore, they argue that").',
        placeholder: 'Moreover, it might be said that',
      },
      body2Open: {
        label: '2c. Body 2 Opening — Collocation, RV & Evaluation (Side B)',
        hint: 'Ganti "Nevertheless, new technologies..." menjadi penanda kontras + Reporting View (opponents) + frasa evaluasi bahwa dampak negatifnya lebih berat bila Anda condong kontra.',
        placeholder: 'On the other hand, opponents of this trend argue that...',
      },
      conclusion: {
        label: '3. Evaluation / Conclusion (Impersonal Style + Balanced Stance)',
        hint: 'Sampaikan posisi pribadi (Yours) dengan Impersonal Style ("It seems that..." / "Overall, I feel that...") dan evaluasi kedua sisi secara berimbang (tambahkan proviso bila perlu).',
        placeholder: 'Overall, it seems to me that...',
      },
    },
    reference: {
      intro:
        'Nowadays, technologies have changed the way children spend their leisure time, and some people claim that this change leads to problems, while others argue that it brings certain benefits. This essay will discuss both views before giving my own opinion.',
      body1Open:
        'On the one hand, proponents of this trend say that children certainly have benefited much from technology. To begin with, they argue that',
      body1Mid: 'Moreover, it might be said that',
      body2Open:
        'On the other hand, opponents of this trend argue that technology has significant adverse effects, which outweigh the benefits mentioned above. Thus,',
      conclusion:
        'Overall, it seems to me that although modern technology offers affordable entertainment, its adverse effects on children’s health and academic focus are more concerning. These devices, therefore, need to be appropriately controlled by parents and schools.',
      notes: [
        'Introduction diubah dari "but I believe..." (One Person’s POV / Outweigh) menjadi "while others argue... This essay will discuss both views before giving my own opinion" (Three People’s POV / Combination).',
        'Collocation & RV di Body 1 & Body 2 menggunakan "proponents of this trend say that", "it might be said that", dan "opponents of this trend argue that" agar jelas ide tersebut berasal dari pihak ketiga.',
        'Evaluation ditegaskan di akhir paragraf Body 2 ("which outweigh the benefits mentioned above") dan Conclusion menggunakan Impersonal Style ("it seems to me that") disertai nuansa konsesi ("although...").',
      ],
    },
  },
  {
    id: 'im_gym_disc_to_comb',
    title: 'Employers Subsidizing Gym Membership (PRO Stance)',
    sourceLabel: 'Evaluation: Discussion → Combination (PRO Stance)',
    modelQuestion:
      'Some employers offer their employees subsidized membership in gyms and sports clubs, believing that this will make their staff healthier and thus more effective at work. Other employers see no benefit in doing so. Consider the arguments from both aspects of this possible debate and reach a conclusion.',
    modelAspects: {
      theme: 'Phenomenon / Opinion',
      owRt: 'OW: employers offer subsidized membership | RT: healthier, more effective at work',
      promptType: 'Evaluation – Discussion (Neutral / Contra ending)',
      pov: "Two People's POV → Three People's POV",
    },
    targetQuestion:
      'Adaptasikan model esai tersebut agar menjadi sudut pandang PRO (mendukung subsidi gym), dengan menempatkan Opponent di Body 1, Proponent di Body 2, dilengkapi Reporting View yang konsisten dan Proviso + Balancing Argument di Conclusion.',
    targetAspects: {
      theme: 'Phenomenon / Opinion',
      owRt: 'OW: subsidized healthy pursuits | RT: employers, staff productivity',
      promptType: 'Evaluation – Combination (Discuss Both Views + Your Opinion PRO)',
      pov: "Three People's POV (Opponent, Proponent & Yours PRO)",
    },
    body1Core:
      'their efficacy is virtually impossible to quantify. For example, with target-related payments, employers can at least see whether the objectives are reached or not. {{B1_MID}} if this budget was spent on (for instance) job training or day release programs, the employees would achieve better career progression and have better job prospects. These matters are all easier to measure, especially in performance reviews and appraisals.',
    body2Core:
      'if workers are fitter and less stressed, their working time will be more efficient, leading to higher levels of output and service. Furthermore, the work/life balance of the staff will hopefully be improved because their leisure time will be more fulfilling. This may even be more motivating than pay increments or bonuses. Finally, feeling healthier may lead to better job satisfaction, which is, in itself, a motivating factor.',
    modelIntro:
      'Employers are constantly seeking ways to enhance their employees’ productivity, and subsidizing healthy pursuits may be one way of achieving this. There are arguments on both sides, however, which we will discuss here.',
    modelBody1Open: 'Conversely, the problem with such leisure-based subsidies is that',
    modelBody1Mid: 'It might also be said that',
    modelBody2Open: 'On the one hand, it might be said that',
    modelConclusion:
      'Overall, it seems that the lack of measurability of health-related subsidies is a substantial drawback. Spending funds on ongoing training would appear to be a better use of company budgets.',
    slots: {
      intro: {
        label: '1. Introduction (Urutan Opponent → Proponent + Thesis Statement)',
        hint: 'Perhatikan urutan body paragraph yang baru: sebutkan Opponent lebih dulu ("While some people believe... excluded"), lalu Proponent ("others feel... taken into account"), lalu Thesis Statement.',
        placeholder: 'Employers are constantly seeking ways to enhance their employees’ productivity. While some people...',
      },
      body1Open: {
        label: '2a. Body 1 Opening — Opponent RV & Bridging',
        hint: 'Gunakan Bridging "On the one hand" + Reporting View ("opponents of subsidized sports argue that").',
        placeholder: 'On the one hand, opponents of subsidized sports argue that the problem with such leisure-based subsidies is that',
      },
      body1Mid: {
        label: '2b. Body 1 Mid Connector — Further Opponent RV',
        hint: 'Ganti "It might also be said that" menjadi variasi Reporting View + Bridging (e.g., "Furthermore, those opposing health-related facilities argue that").',
        placeholder: 'Furthermore, those opposing health-related facilities argue that',
      },
      body2Open: {
        label: '2c. Body 2 Opening — Proponent RV & Collocation',
        hint: 'Gunakan Bridging kontras ("On the other hand" / "Conversely") + Reporting View ("proponents of leisure-based subsidies say that").',
        placeholder: 'On the other hand, proponents of leisure-based subsidies say that',
      },
      conclusion: {
        label: '3. Evaluation / Conclusion (Opini PRO + Proviso + Balancing Argument)',
        hint: 'Nyatakan dukungan (PRO) dengan Impersonal Style, sebut alasan singkat, lalu tambahkan Proviso ("as long as" / "provided that") dan balancing argument (ongoing training).',
        placeholder: 'Overall, it seems to me that health-related subsidies are worth implementing...',
      },
    },
    reference: {
      intro:
        'Employers are constantly seeking ways to enhance their employees’ productivity. While some people believe that subsidizing healthy pursuits should be excluded from achieving this goal, others feel that it should be taken into account for some plausible reasons. There are arguments on both sides, however, which we will discuss here.',
      body1Open:
        'On the one hand, opponents of subsidized sports argue that the problem with such leisure-based subsidies is that',
      body1Mid: 'Furthermore, those opposing health-related facilities argue that',
      body2Open: 'On the other hand, proponents of leisure-based subsidies say that',
      conclusion:
        'Overall, it seems to me that health-related subsidies are worth implementing because of the positive impacts that employees may gain in motivating themselves and reaching higher levels of performance. This is as long as employers keep spending funds on ongoing training to ensure better career development for their employees.',
      notes: [
        'Urutan klausa di Introduction disesuaikan dengan urutan Body Paragraph (Opponent → Proponent).',
        'Reporting View dipersonalisasi menjadi "opponents of subsidized sports", "those opposing health-related facilities", dan "proponents of leisure-based subsidies".',
        'Evaluation di Conclusion menambahkan fitur akademik Proviso ("as long as...") dan Balancing Argument ("employers keep spending funds on ongoing training...").',
      ],
    },
  },
  {
    id: 'im_gym_phen_to_notion',
    title: 'Gym Subsidies: Outweigh → Agree vs Disagree',
    sourceLabel: 'Evaluation: Outweigh → Agree vs Disagree (Phenomenon → Notion)',
    modelQuestion:
      'Some employers propose to offer their employees subsidized membership in gyms and sports clubs. Do the advantages of this outweigh its disadvantages?',
    modelAspects: {
      theme: 'Phenomenon / Idea',
      owRt: 'OW: employers offer subsidized membership | RT: gyms and sports clubs',
      promptType: 'Evaluation – Advantages Outweigh Disadvantages',
      pov: "One Person's POV (Yours)",
    },
    targetQuestion:
      'It is suggested that companies provide their employees subsidized membership in gyms and sports clubs on the grounds of the positive impact it may contain, which is making their staff healthier and thus more effective at work. To what extent do you agree?',
    targetAspects: {
      theme: 'Notion ("It is suggested that")',
      owRt: 'OW: companies provide subsidized membership | RT: healthier, more effective at work',
      promptType: 'Evaluation – Personal Opinion (Agree vs Disagree)',
      pov: "Two People's POV (Yours & Opposing View — hindari RV di argumenmu!)",
    },
    body1Core:
      'if workers are fitter and less stressed, their working time will be more efficient, leading to higher levels of output and service. {{B1_MID}} feeling healthier may lead to better job satisfaction, which is in itself a motivating factor.',
    body2Core:
      'the efficacy of such leisure-based subsidies is virtually impossible to quantify. However, such a drawback would be overcome through a well-planned program designed to meet the needs of the employers themselves.',
    modelIntro:
      'So important has the idea of healthy-pursuit subsidy become that employers are constantly seeking ways to enhance their employees’ productivity. This subsidy, I believe, would bring about more significant advantages that I will outline in my essay.',
    modelBody1Open: 'Regarding the benefits, perhaps, it might be said that',
    modelBody1Mid: 'Some people believe that',
    modelBody2Open: 'However, we should not ignore the drawback that',
    modelConclusion:
      'To sum up, it seems that health-related subsidies are worth implementing. Thus, this outweighs the possible drawbacks.',
    slots: {
      intro: {
        label: '1. Introduction (Tema Notion + OW tepat + Thesis Agree/Disagree)',
        hint: 'Hindari frasa "Phenomenon" ("has become") dan hindari "outweigh". Gunakan bridging Notion ("It is suggested that" / "It is believed that") dan jawab tegas "agree/disagree"!',
        placeholder: 'It is suggested that the healthy-pursuit subsidy provided by companies can enhance employees’ productivity...',
      },
      body1Open: {
        label: '2a. Body 1 Opening — Your Argument (Bukan RV!)',
        hint: 'Hapus "Regarding the benefits" / "it might be said". Gunakan penanda alasan langsung penulis ("Perhaps one major reason for this is that").',
        placeholder: 'Perhaps one major reason for this is that',
      },
      body1Mid: {
        label: '2b. Body 1 Mid Connector — Hapus POV Pihak Ketiga!',
        hint: 'Pada soal Agree/Disagree, hindari frasa "Some people believe that" karena menandakan POV pihak ketiga. Ganti dengan bridging langsung atau gaya impersonal penulis ("Moreover," / "Furthermore, it is evident that").',
        placeholder: 'Moreover,',
      },
      body2Open: {
        label: '2c. Body 2 Opening — Concession Framing',
        hint: 'Ubah dari sekadar "drawbacks" menjadi pola Concession ("I do appreciate the opposing view, which is that").',
        placeholder: 'I do appreciate the opposing view, which is that',
      },
      conclusion: {
        label: '3. Evaluation / Conclusion (Hapus kata "outweighs"!)',
        hint: 'Jangan menulis "this outweighs the possible drawbacks" — nyatakan kembali persetujuan Anda (agree/worth implementing) beserta rangkuman alasan utama.',
        placeholder: 'To sum up, I agree that health-related subsidies are worth implementing because...',
      },
    },
    reference: {
      intro:
        'It is suggested that companies provide healthy-pursuit subsidies to enhance their employees’ productivity. Personally, I agree with this notion for some compelling reasons, which I will elaborate on below.',
      body1Open: 'Perhaps one major reason for this is that',
      body1Mid: 'Moreover,',
      body2Open: 'I do appreciate the opposing view, which is that',
      conclusion:
        'To sum up, it seems to me that I agree these health-related subsidies are worth implementing because of the positive impacts that employees may gain, ranging from improved work-life balance to higher levels of performance.',
      notes: [
        'Tema dikoreksi dari Phenomenon ke Notion ("It is suggested that") dan OW tetap pada "companies provide healthy-pursuit subsidies".',
        'Reporting View ("Some people believe that") dihapus dari Body 1 karena soal Agree–Disagree menuntut argumen langsung penulis (POV: Yours).',
        'Evaluasi "outweighs" diganti total dengan pernyataan persetujuan ("agree") + pola Concession di Body 2 agar tidak off-prompt.',
      ],
    },
  },
  {
    id: 'im_pets_outweigh_to_comb',
    title: 'Children Having a Pet: Outweigh → Discuss & Opinion',
    sourceLabel: 'Evaluation: Outweigh → Combination (Discuss Both Views + Opinion)',
    modelQuestion: 'Today, more and more children have a pet or an animal to look after. Do you think the advantages outweigh the disadvantages?',
    modelAspects: {
      theme: 'Phenomenon',
      owRt: 'OW: children have a pet | RT: Today, more and more, to look after',
      promptType: 'Evaluation – Advantages Outweigh Disadvantages',
      pov: "One Person's POV (Yours)",
    },
    targetQuestion:
      'Some people believe that all children should have a pet or an animal to look after. Other people disagree, however, saying that this depends on a child’s circumstances. Consider these opposing views and give your own opinion.',
    targetAspects: {
      theme: 'Opinion (termasuk restricting term "all" & "should")',
      owRt: 'OW: children have a pet vs disagreement | RT: all, should, depends on a child’s circumstances',
      promptType: 'Evaluation – Combination (Discuss Both Views & Give Your Opinion)',
      pov: "Three People's POV (Side A, Side B & Yours)",
    },
    body1Core:
      'the activity can probably bring various advantages to a child. These range from understanding nutrition to learning about biology and daily routines. {{B1_MID}} the emotional support that children receive from pets means that the child feels more secure and, thus, more confident.',
    body2Core:
      'not all children live in situations where pet keeping is possible, such as in unstable family environments where pets would suffer neglect. In addition, not all young people actually want to keep a pet because their interests lie elsewhere.',
    modelIntro:
      'A strong relationship between humans and animals is currently very close, especially for kids. Despite some probable drawbacks, I feel that the positives from this outweigh the negatives.',
    modelBody1Open: 'As for the advantages,',
    modelBody1Mid: 'Another benefit is that',
    modelBody2Open: 'Regarding the drawbacks,',
    modelConclusion:
      'To a certain extent, I am inclined to believe that these advantages outweigh the disadvantages.',
    slots: {
      intro: {
        label: '1. Introduction (Tema Opinion + Restricting Term "all" + Thesis)',
        hint: 'Masukkan kontras "all children should" vs "depends on circumstances" dan siapkan Thesis Statement untuk Discuss Both Views + Opinion.',
        placeholder: 'It is often said that all children benefit from caring for domestic animals. However, others disagree...',
      },
      body1Open: {
        label: '2a. Body 1 Opening — Side A Reporting View',
        hint: 'Ubah "As for the advantages," menjadi penanda dua sisi + Reporting View pihak pendukung.',
        placeholder: 'On the one hand, those who support the ownership of pets cite that',
      },
      body1Mid: {
        label: '2b. Body 1 Mid Connector — Bridging + RV',
        hint: 'Ganti "Another benefit is that" menjadi kolokasi akademis + Reporting View.',
        placeholder: 'Another argument they emphasize is that',
      },
      body2Open: {
        label: '2c. Body 2 Opening — Side B Reporting View',
        hint: 'Ganti "Regarding the drawbacks," menjadi kontras + Reporting View pihak penentang.',
        placeholder: 'By contrast, opponents of this view point out that',
      },
      conclusion: {
        label: '3. Evaluation / Conclusion (Impersonal Style — Jawab Restricting Term "all"!)',
        hint: 'Jangan menulis "outweighs". Beri evaluasi berimbang yang menjawab kata kunci "all" dan "circumstances"!',
        placeholder: 'Overall, it seems that the decision to keep a pet should be based on a child’s circumstances rather than...',
      },
    },
    reference: {
      intro:
        'It is often said that all children benefit from caring for domestic animals. However, the issue is not entirely straightforward, and others argue that this depends on a child’s circumstances. This essay will discuss both sides of the debate and give a concluding view.',
      body1Open: 'On the one hand, those who support the ownership of pets cite the claim that',
      body1Mid: 'Another argument they put forward is that',
      body2Open: 'By contrast, opponents of this view point out that',
      conclusion:
        'Overall, it seems that the decision to keep a pet should be based on a child’s interests, abilities, and family circumstances rather than on a general view that “all children” should have animals. It would appear that this serves the interests of both the children and the pets involved.',
      notes: [
        'Restricting term "all" dan "circumstances" diangkat langsung ke Introduction dan Conclusion sehingga tidak off-topic.',
        'Collocation & RV di Body 1 dan Body 2 diubah dari "As for advantages/drawbacks" (One POV) menjadi "those who support... cite" & "opponents... point out" (Three POV).',
        'Conclusion menghindari klausa "outweighs" dan memakai Impersonal Style ("It seems that...", "It would appear that...").',
      ],
    },
  },
];
