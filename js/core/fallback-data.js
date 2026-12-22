/* ==========================================================================
   Core Fallback & Default Template Datasets
   ========================================================================== */

export const DEFAULT_INTRO_TEMPLATES = {
  zh1: '各位老師早晨！我叫陳一心，今年就讀小六。我的性格開朗而有耐性，平日最喜歡閱讀和彈鋼琴。在學校裡，我曾擔任圖書館理員，協助低年級同學借還圖書，這令我學會了責任感與細心助人。雖然我面對新環境時偶爾會有一點緊張，但我會用深呼吸和充足準備克服。我很欣賞貴校的全人教育和優良校風，希望將來能成為貴校的一份子，多謝老師！',
  zh2: '各位老師早晨！我叫陳一心，今年十一歲，來自香港一間資助小學的小六班。\n\n如果要用兩個詞語形容自己，我會選「好奇心強」和「有耐性」。在學習上，我特別喜歡科學與英文科，平時喜歡看科普故事書，亦會在家裡和爸爸媽媽一起動手做簡單小實驗，探索生活中的科學原理。\n\n在課餘時間，我學習鋼琴已經四年，同時在學校擔任風紀及圖書館小幫手。記得有一次，一位一年級的同學找不到喜歡的圖書而急得快要哭了，我耐心問清楚他想看的動物故事，並帶他到合適的書架找到書本。見到他開心的笑容，我深深明白服務別人帶來的快樂與滿足。\n\n當然，我也知道自己有時做事會追求完美而花多一點時間，所以我現在學會了用時間表規劃功課，提醒自己既要細心也要講求效率。\n\n我很嚮往貴校注重英語語境和全方位學習的校園文化，希望升中後能參與相關學會與服務團隊，與新同學一起成長。多謝各位老師！',
  en1: 'Good morning, teachers. My name is Sum Yee, and I am a Primary Six student. I would describe myself as cheerful, patient, and curious about learning. In my free time, I love reading English storybooks and playing the piano, which both teach me focus and perseverance. At school, I serve as a library prefect, helping younger students discover books they enjoy. Although I sometimes feel a little nervous before big events, practising regularly helps me stay calm. I truly admire your school’s supportive learning environment and look forward to growing here. Thank you!',
  en2: 'Good morning, teachers. My name is Sum Yee, and I am delighted to meet you today. I am currently a Primary Six student who enjoys exploring new ideas and working with others.\n\nAt school, my favourite subjects are English and Science because they help me understand the world from different angles. Outside the classroom, I have been learning the piano for four years and serving as a school library prefect. One memorable moment for me was helping a nervous Primary One student find a picture book on his very first week of school. Seeing his big smile taught me the value of kindness and patience.\n\nLike everyone, I am still learning. Sometimes I spend too much time perfecting small details in my homework, so I am now practising how to manage my time more wisely with a daily checklist.\n\nI am very excited about studying in a supportive EMI secondary school like yours, where I can strengthen my English skills, join exciting clubs, and make lifelong friends. Thank you very much for your time!'
};

export const DEFAULT_HIGHLIGHTS = [
  {
    title: '學校圖書館理員 / 服務團隊',
    detail: '每週當值整理書架，並協助低年級同學尋找適合的課外書，培養耐性與溝通力。',
    followup: '考官可能會問：當遇到有同學不守規則大聲說話時，你怎樣處理？',
    answerPlan: '保持禮貌微笑輕聲提醒，解釋會影響其他同學閱讀；如果對方有困難就主動幫忙，展現關愛與原則。'
  },
  {
    title: '校際朗誦節 / 鋼琴或體藝比賽經驗',
    detail: '堅持每日練習 20 分鐘克服怯場，最終順利上台完成演出並獲良好評語。',
    followup: '考官可能會問：如果在比賽或練習中想放棄，是什麼令你堅持下去？',
    answerPlan: '回想父母與老師的鼓勵，加上把大目標拆分成每日的小進步，讓我明白努力的意義。'
  },
  {
    title: '小組專題研習（環保 / STEAM 主題）',
    detail: '與三位同學合作製作校園減廢海報及模型，負責資料整理與口頭匯報。',
    followup: '考官可能會問：如果組員之間出現意見分歧，你們怎樣達成共識？',
    answerPlan: '先讓每位組員輪流講出想法優點，再把大家最好的點子融合，做到互補分工。'
  }
];

export const DEFAULT_MILESTONES = [
  { id: 'ms-1', title: '直資中學申請與第一輪面試', date: '每年10月 – 翌年1月', desc: '留意匯基（東九龍）、聖道迦南、培基書院等直資學校的開放日、升中講座或資訊日及截止日期。', done: false },
  { id: 'ms-2', title: '中一自行分配學位交表', date: '每年1月上旬', desc: '可報讀最多兩間參加派位的中學（例如銘賢書院、丘佐榮中學），準備成績表及文件。', done: false },
  { id: 'ms-3', title: '資助中學自行分配學位面試高峰期', date: '每年2月 – 3月', desc: '大部分官津中學集中於週末面試，保持充足睡眠與良好狀態！', done: false },
  { id: 'ms-4', title: '自行分配學位「正取生」及直資取錄通知', date: '每年3月下旬 – 4月', desc: '如獲正取通知，學校會以書面及電話通知家長；取錄直資需按期確認學位。', done: false },
  { id: 'ms-5', title: '統一派位（大抽獎）選校交表', date: '每年4月 – 5月初', desc: '根據小朋友性向與區內網位慎重排序志願表。', done: false },
  { id: 'ms-6', title: '升中派位放榜日及註冊', date: '每年7月上旬', desc: '迎接新里程碑！無論派往哪間學校，都值得大大慶祝努力的自己。', done: false }
];

export const DEFAULT_CHECKLIST = [
  { id: 'chk-1', text: '香港身份證／出世紙正本及副本', checked: false },
  { id: 'chk-2', text: '面試通知書（列印本或電子確認信）', checked: false },
  { id: 'chk-3', text: '按中學指引整理成績表、證書及課外活動紀錄（留意部分中學不收取厚重個人檔案）', checked: false },
  { id: 'chk-4', text: '文具（原子筆、鉛筆、橡皮擦，作筆試或記筆記用）', checked: false },
  { id: 'chk-5', text: '暖水樽及紙巾／手帕（潤喉及抹手）', checked: false },
  { id: 'chk-6', text: '儀容檢查（冬季小學校服整潔合身、男生短髮／女生束起長髮、不配戴手鍊戒指或誇張耳環）', checked: false },
  { id: 'chk-7', text: '提早 15–20 分鐘到達校門（預留交通緩衝與去洗手間）', checked: false },
  { id: 'chk-8', text: '面試前一晚早點休息，保持充足睡眠令精神煥發', checked: false }
];

// Minimal fallback dataset ONLY if fetch('./data/*.json') fails
// Note: Daily News fallback lives inside js/tabs/prep-news-fallback.js (owned by Agent 05)
export const FALLBACK_DATA = {
  questions: {
    categories: ['個人成長', '家庭生活', '校園點滴', '朋友與社交', '寵物與動物', '處境解難', '時事創意', '小組討論'],
    questions: [
      {
        id: 'q01',
        lang: 'zh',
        category: '個人成長',
        subtopic: '自我認識',
        question: '請說出自己的一個優點和一個需要改進的地方，並分享你正如何改善這個弱點。',
        suggestedAnswer: '我覺得自己最大的優點是有耐性，例如在學校當小幫手時，我會一步步教低年級同學解決功課上的難題。不過，我認為自己需要改進的地方是有時太追求完美，做功課會花比較多時間。為了改善這一點，我現在每天放學都會先寫好時間表，並用計時器提醒自己專心完成，最近已經比以前有效率得多了！',
        framework: ['優點結合生活例子', '真誠說出一個小缺點', '重點分享你正在實踐的改善方法'],
        tip: '將缺點轉化為「正在進步的故事」，最能展現反思能力。'
      },
      {
        id: 'q10',
        lang: 'en',
        category: '個人成長',
        subtopic: 'Myself',
        question: 'What are your hobbies? What valuable lesson have you learned from your favourite hobby?',
        suggestedAnswer: 'I have several hobbies, and my favourite ones are playing the piano and swimming. I practise the piano every day, and this year I completed my Grade 5 exam. It was challenging at first, but practising regularly taught me patience, discipline, and never to give up easily.',
        framework: ['Name your hobbies clearly', 'Share a challenge or achievement', 'Connect to a positive character trait'],
        tip: 'Smile naturally when talking about what you truly enjoy!'
      }
    ]
  },
  schools: {
    schools: [
      {
        id: 'sch-uccke',
        name: '匯基書院（東九龍）',
        englishName: 'United Christian College (Kowloon East)',
        district: '觀塘區',
        schoolType: '直資・男女（基督教）',
        moi: 'EMI',
        moiNote: '以英語為主要教學語言',
        features: '基督教全人教育、濃厚英語語境、聯課活動與體驗學習、家校合作緊密。',
        interviewFormat: ['個人面試', '小組討論', '家長面談'],
        interviewNotes: '重視學生中英文表達、團隊合作及真誠態度。',
        researchSources: '《中學概覽》、學校網頁、開放日及升中資訊會',
        mottoVision: '基督教全人教育（德、智、體、群、美、靈均衡發展）',
        extracurriculars: '多元化聯課活動、合唱團、英語辯論、體育校隊及特色體驗營會',
        facilities: '校園教學設施完備，設有支援體驗學習及聯課發展的多用途場地',
        teacherStudentRelation: '重視關愛文化與緊密家校合作',
        ethosReligion: '基督教直資男女校，校風積極關愛、重視品格培育',
        whyThisSchool: '欣賞匯基書院（東九龍）的基督教全人教育和英語環境，期待參與多元課外活動。'
      },
      {
        id: 'sch-stcc',
        name: '基督教中國佈道會聖道迦南書院',
        englishName: 'ECF Saint Too Canaan College',
        district: '觀塘區',
        schoolType: '直資・男女（基督教）',
        moi: 'EMI',
        moiNote: '以英語為主要教學語言',
        features: '以「3R」核心價值及基督教愛的教育為本，推動分組小班教學與國際視野。',
        interviewFormat: ['個人面試', '小組活動', '家長面談'],
        interviewNotes: '着重英語溝通自信、小組協作表現及操行。',
        researchSources: '《中學概覽》、學校網頁、升中講座及開放日',
        mottoVision: '以「3R」核心價值及基督教愛的教育為本，培養國際視野',
        extracurriculars: '英語交流計劃、多元學會及海外學習團',
        facilities: '支援初中分組小班教學及英語學習語境之校園設施',
        teacherStudentRelation: '初中推行分組小班教學，老師能更細心照顧每位學生需要',
        ethosReligion: '基督教直資男女校，校園充滿關懷與互信文化',
        whyThisSchool: '喜歡學校的分組小班照顧與英語交流機會，希望在關愛校園成長。'
      },
      {
        id: 'sch-spkc',
        name: '香港神託會培基書院',
        englishName: 'Stewards Pooi Kei College',
        district: '沙田區',
        schoolType: '直資・男女（基督教）',
        moi: 'EMI',
        moiNote: '以英語為主要教學語言',
        features: '「學習無疆界」（LEWOWA）體驗式學習、HKDSE 及 IAL 雙軌課程、重視電子學習。',
        interviewFormat: ['個人面試', '小組面試'],
        interviewNotes: '考驗中英文閱讀理解、個人自信及小組合作能力。',
        researchSources: '《中學概覽》、學校網頁、資訊日及校友分享',
        mottoVision: '鼓勵自主探究與多元發展，推行「培基人未來學院」全人栽培',
        extracurriculars: '「學習無疆界」（LEWOWA）體驗式學習、各類體藝及學術學會',
        facilities: '重視電子學習與探究實踐的現代化教學環境',
        teacherStudentRelation: '強調啟發自主思考，鼓勵師生於實踐中探索',
        ethosReligion: '基督教直資男女校，氣氛開放活潑、重視創意與主動學習',
        whyThisSchool: '嚮往「學習無疆界」的探索機會與多元課程發展。'
      },
      {
        id: 'sch-myc',
        name: '中華基督教會銘賢書院',
        englishName: 'CCC Ming Yin College',
        district: '深水埗區',
        schoolType: '資助・男女（基督教）',
        moi: 'EMI',
        moiNote: '以英語為主要教學語言（Band 1 英中）',
        features: '全人教育、校風純樸嚴謹、設有 AI 創新實驗室與享譽盛名的音樂合唱團隊。',
        interviewFormat: ['個人面試'],
        interviewNotes: '所有自行分配學位申請者皆獲安排面試，著重語文表達及閱讀思考。',
        researchSources: '《中學概覽》、學校網頁、開放日及升中簡介會',
        mottoVision: '秉承基督教全人教育理念，培育德智體群美靈均衡發展',
        extracurriculars: '享譽盛名的合唱團與音樂團隊、校園電視台、創科及學術學會',
        facilities: '設有 AI 創新實驗室及校園電視台等豐富學習設施',
        teacherStudentRelation: '師生重視踏實求學與關愛互助',
        ethosReligion: '基督教資助男女校（Band 1 英中），校風純樸嚴謹',
        whyThisSchool: '欣賞銘賢書院踏實純樸的校風與創科音樂並重的發展。'
      },
      {
        id: 'sch-htyc',
        name: '基督教女青年會丘佐榮中學',
        englishName: 'The Y.W.C.A. Hioe Tjo Yoeng College',
        district: '九龍城區（何文田）',
        schoolType: '資助・男女（基督教）',
        moi: 'EMI',
        moiNote: '以英語為主要教學語言',
        features: '校訓「思明俊德」，方針「嚴中有愛」，英語辯論、戲劇及資優教育表現突出。',
        interviewFormat: ['個人面試', '小組面試'],
        interviewNotes: '著重英語溝通、思維清晰及品格禮貌。',
        researchSources: '《中學概覽》、學校網頁、開放日及校友分享',
        mottoVision: '校訓「思明俊德」，秉持「嚴中有愛」的辦學方針',
        extracurriculars: '英語辯論、英語戲劇、資優教育及全方位學習活動',
        facilities: '支援兩文三語、資優教育及生涯規劃之校園學習空間',
        teacherStudentRelation: '既對學業有要求，亦關心同學品德和全方位成長（「嚴中有愛」）',
        ethosReligion: '基督教資助男女校，校風嚴謹關愛、英語氣氛濃厚',
        whyThisSchool: '認同「嚴中有愛」方針，期待參與英語辯論或戲劇活動鍛鍊自己。'
      }
    ]
  },
  prep: {
    formulaSteps: [
      { step: 1, title: '新聞摘要 (What)', subtitle: '一句話講清事件', guide: '20秒內講出主角與重點。', starterPhrases: ['最近我留意到一則關於……的新聞。'] },
      { step: 2, title: '正反分析與看法 (Why)', subtitle: '多角度思考＋立場', guide: '講出好處、挑戰與個人意見。', starterPhrases: ['一方面……另一方面……'] },
      { step: 3, title: '建議與反思 (Action)', subtitle: '連結日常生活行動', guide: '提出可行小建議。', starterPhrases: ['作為小學生，我可以……'] }
    ],
    currentAffairsTopics: [
      {
        id: 'ca-ai',
        title: 'AI 人工智能輔助學習：機遇與誠信反思',
        tag: '科技與學習',
        summary: '越來越多學生使用 AI 工具輔助查資料與練習語言。',
        pros: '隨時解答疑問、啟發寫作靈感。',
        cons: '過度依賴會減少獨立思考，亦需查證真確性。',
        myView: '把 AI 當作「學習教練」而非「代做機器」。',
        actionReflection: '先自己思考動筆，再用 AI 檢視改良。',
        sampleNote: ''
      }
    ],
    books: [
      {
        id: 'book-1',
        title: '小王子',
        author: '安東尼·聖修伯里',
        lang: '中文',
        memorablePlot: '狐狸教導小王子「真正重要的東西，只有用心才能看得清楚」。',
        recommendReason: '提醒我們珍惜家人與朋友之間真誠的陪伴與責任感。'
      }
    ]
  },
  encouragements: {
    quotes: [
      { id: 'enc-01', author: '媽媽', message: '面試不是要找最完美的小朋友，而是讓老師認識真誠又閃閃發光的你！', tag: '真實最動人' },
      { id: 'enc-02', author: '爸爸', message: '每一次練習開口，都是給自己增加一分勇氣。爸爸為你的努力感到驕傲！', tag: '勇氣加分' }
    ],
    relaxTips: [
      { id: 'tip-1', title: '3-3-3 感官落地法', detail: '看看四周 3 樣綠色物件、聽 3 種聲音、踩實地面，馬上平靜下來。' },
      { id: 'tip-2', title: '鬆肩微笑小動作', detail: '雙肩上提 2 秒再自然放下並微笑，聲音會更溫暖穩定。' }
    ]
  }
};
