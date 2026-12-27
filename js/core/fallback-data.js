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
  { id: 'ms-1', title: '目標中學開放日與簡介會', date: '每年10月 – 翌年1月', desc: '留意港島心儀官津及直資目標中學的開放日、升中簡介會及申請資訊。', done: false },
  { id: 'ms-2', title: '中一自行分配學位交表', date: '2027年1月4日 – 18日', desc: '可報讀最多兩間參加派位的中學（例如從目標港島中學中選出兩間），準備成績表及文件。', done: false },
  { id: 'ms-3', title: '資助中學自行分配學位面試高峰期', date: '每年2月 – 3月', desc: '大部分官津中學集中於週末面試，保持充足睡眠與良好狀態！', done: false },
  { id: 'ms-4', title: '自行分配學位「正取生」及直資取錄通知', date: '2027年3月31日 – 4月', desc: '如獲正取通知，學校會以書面及電話通知家長；取錄直資需按期確認學位。', done: false },
  { id: 'ms-5', title: '統一派位（大抽獎）選校交表', date: '每年4月 – 5月初', desc: '根據小朋友性向與區內網位慎重排序志願表。', done: false },
  { id: 'ms-6', title: '升中派位放榜日及註冊', date: '2027年7月6日（放榜）', desc: '迎接新里程碑！無論派往哪間學校，都值得大大慶祝努力的自己。', done: false }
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

export const DEFAULT_WISHES = [
  {
    id: 'wish-seed-01',
    category: 'prayer_school',
    author: '小六冒險家',
    targetSchool: '匯基書院（東九龍）',
    infoTopic: '',
    content: '祈求天父賜我平安與自信的心，面試當日能夠真誠微笑、從容表達自己的想法！',
    amenCount: 5,
    status: 'open'
  },
  {
    id: 'wish-seed-02',
    category: 'prayer_school',
    author: '努力準備中',
    targetSchool: '香港神託會培基書院',
    infoTopic: '',
    content: '希望英文對答時唔好緊張，可以用清晰流暢的句子分享我的閱讀與校園故事，蒙主引導。',
    amenCount: 4,
    status: 'open'
  },
  {
    id: 'wish-seed-03',
    category: 'admin_info',
    author: '愛提問的我',
    targetSchool: '',
    infoTopic: '目標中學資訊',
    content: '希望爸爸媽媽同我一齊再整理多啲目標中學嘅交通路線、課外活動同面試常見問題！',
    amenCount: 3,
    status: 'open'
  },
  {
    id: 'wish-seed-04',
    category: 'admin_info',
    author: '想多練習',
    targetSchool: '',
    infoTopic: '面試題庫／示範',
    content: '希望爸爸媽媽呢個週末陪我用 8 分鐘計時器練習多兩題處境解難同英文看圖說故事！',
    amenCount: 2,
    status: 'open'
  }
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
            "id": "sch-uccke",
            "name": "匯基書院（東九龍）",
            "englishName": "United Christian College (Kowloon East)",
            "district": "觀塘區",
            "schoolType": "直資・男女（基督教）",
            "moi": "EMI",
            "moiNote": "以英語為主要教學語言",
            "features": "貫徹基督教全人教育，校園英語語境濃厚，著重聯課活動與體驗學習（包括特色住宿／營會生活體驗），強調品格培育及緊密家校合作。",
            "interviewFormat": [
                "個人面試",
                "小組討論",
                "家長面談"
            ],
            "interviewNotes": "重視學生中英文表達、團隊合作及真誠態度，同時會透過家長面談了解家庭對學校理念的認同與支援。",
            "researchSources": "《中學概覽》、學校網頁、開放日及升中資訊會",
            "mottoVision": "基督教全人教育（德、智、體、群、美、靈均衡發展）",
            "extracurriculars": "多元化聯課活動、合唱團、英語辯論、體育校隊及特色體驗營會",
            "facilities": "校園教學設施完備，設有支援體驗學習及聯課發展的多用途場地（可按開放日所見補充）",
            "teacherStudentRelation": "重視關愛文化與緊密家校合作（歡迎記錄開放日或校友分享細節）",
            "ethosReligion": "基督教直資男女校，校風積極關愛、重視品格培育",
            "whyThisSchool": "我很欣賞匯基書院（東九龍）的基督教全人教育和豐富的英語學習環境。聽說學校很重視同學之間的關愛與體驗學習，我希望能在這裡提升英文表達能力、參與多元課外活動，並與同學一起互相學習、快樂成長。"
        },
        {
            "id": "sch-stcc",
            "name": "基督教中國佈道會聖道迦南書院",
            "englishName": "ECF Saint Too Canaan College",
            "district": "觀塘區",
            "schoolType": "直資・男女（基督教）",
            "moi": "EMI",
            "moiNote": "以英語為主要教學語言",
            "features": "以「3R」核心價值及基督教愛的教育為本，推動初中分組小班教學以更細心照顧學生需要；注重英語環境與海外交流計劃，培養國際視野與關懷互信文化。",
            "interviewFormat": [
                "個人面試",
                "小組活動",
                "家長面談"
            ],
            "interviewNotes": "着重英語溝通自信、小組協作表現、操行及家長對子女學習的支援度。",
            "researchSources": "《中學概覽》、學校網頁、升中講座及開放日",
            "mottoVision": "以「3R」核心價值及基督教愛的教育為本，培養國際視野",
            "extracurriculars": "英語交流計劃、多元學會及海外學習團（可按個人興趣補充想參加的活動）",
            "facilities": "支援初中分組小班教學及英語學習語境之校園設施（可按參觀印象補充）",
            "teacherStudentRelation": "初中推行分組小班教學，老師能更細心照顧每位學生需要",
            "ethosReligion": "基督教直資男女校，校園充滿關懷與互信文化",
            "whyThisSchool": "聖道迦南書院注重培養同學的國際視野與品德修養，而分組小班教學能讓老師更了解每一位同學。我很期待在這裡充滿關愛的英語環境中學習，勇於發言並擴闊眼界。"
        },
        {
            "id": "sch-spkc",
            "name": "香港神託會培基書院",
            "englishName": "Stewards Pooi Kei College",
            "district": "沙田區",
            "schoolType": "直資・男女（基督教）",
            "moi": "EMI",
            "moiNote": "以英語為主要教學語言",
            "features": "推行「學習無疆界」（LEWOWA）體驗式學習，高中兼備 HKDSE 及英國 IAL 雙軌課程選擇；結合電子學習與「培基人未來學院」，鼓勵自主探究與多元發展。",
            "interviewFormat": [
                "個人面試",
                "小組面試"
            ],
            "interviewNotes": "考驗學生中英文閱讀理解、個人應對自信及小組溝通合作能力，重視主動思考與創意。",
            "researchSources": "《中學概覽》、學校網頁、資訊日及校友分享",
            "mottoVision": "鼓勵自主探究與多元發展，推行「培基人未來學院」全人栽培",
            "extracurriculars": "「學習無疆界」（LEWOWA）體驗式學習、各類體藝及學術學會",
            "facilities": "重視電子學習與探究實踐的現代化教學環境（可按開放日見聞補充）",
            "teacherStudentRelation": "強調啟發自主思考，鼓勵師生於實踐中探索（可按實際了解補充）",
            "ethosReligion": "基督教直資男女校，氣氛開放活潑、重視創意與主動學習",
            "whyThisSchool": "我十分嚮往培基書院的「學習無疆界」活動和多元課程設計，讓我可以走出課室在實踐中學習。我希望在培基自主學習，並把對閱讀和科學的好奇心帶到中學生活中。"
        },
        {
            "id": "sch-myc",
            "name": "中華基督教會銘賢書院",
            "englishName": "CCC Ming Yin College",
            "district": "深水埗區",
            "schoolType": "資助・男女（基督教）",
            "moi": "EMI",
            "moiNote": "以英語為主要教學語言（Band 1 英中）",
            "features": "創校於1966年，秉承全人教育理念培育德智體群美靈均衡發展；校風純樸嚴謹，學術成績優異，同時設有 AI 創新實驗室、校園電視台及享譽盛名的合唱團與音樂團隊。",
            "interviewFormat": [
                "個人面試"
            ],
            "interviewNotes": "所有自行分配學位申請者均獲安排面試，重點觀察學術基礎、兩文三語表達、品格操行及閱讀思考能力。",
            "researchSources": "《中學概覽》、學校網頁、開放日及升中簡介會",
            "mottoVision": "秉承基督教全人教育理念，培育德智體群美靈均衡發展",
            "extracurriculars": "享譽盛名的合唱團與音樂團隊、校園電視台、創科及學術學會",
            "facilities": "設有 AI 創新實驗室及校園電視台等豐富學習設施",
            "teacherStudentRelation": "師生重視踏實求學與關愛互助（可補充開放日或校友分享）",
            "ethosReligion": "基督教資助男女校（Band 1 英中），校風純樸嚴謹",
            "whyThisSchool": "銘賢書院校風純樸、學業與體藝創科並重，既有深厚的學習氛圍，又有 AI 實驗室和出色的音樂團隊。我很喜歡這種踏實又鼓勵創新的文化，希望可以在銘賢努力求學並發展所長。"
        },
        {
            "id": "sch-htyc",
            "name": "基督教女青年會丘佐榮中學",
            "englishName": "The Y.W.C.A. Hioe Tjo Yoeng College",
            "district": "九龍城區（何文田）",
            "schoolType": "資助・男女（基督教）",
            "moi": "EMI",
            "moiNote": "以英語為主要教學語言（除中文、中史、普通話等科外）",
            "features": "以「思明俊德」為校訓，秉持「嚴中有愛」方針；重視兩文三語（英語早會、英語辯論與戲劇表現突出），推行學業指標計劃、資優教育、全方位學習及生涯規劃。",
            "interviewFormat": [
                "個人面試",
                "小組面試"
            ],
            "interviewNotes": "自行收生重視學業成績、面試表現（約佔30%）、非學術活動及操行；面試著重英語溝通、思維清晰及禮貌自信。",
            "researchSources": "《中學概覽》、學校網頁、開放日及校友分享",
            "mottoVision": "校訓「思明俊德」，秉持「嚴中有愛」的辦學方針",
            "extracurriculars": "英語辯論、英語戲劇、資優教育及全方位學習活動",
            "facilities": "支援兩文三語、資優教育及生涯規劃之校園學習空間（可按參觀印象補充）",
            "teacherStudentRelation": "既對學業有要求，亦關心同學品德和全方位成長（「嚴中有愛」）",
            "ethosReligion": "基督教資助男女校，校風嚴謹關愛、英語氣氛濃厚",
            "whyThisSchool": "我很認同丘佐榮中學「嚴中有愛」的教學態度，既對學業有要求，也關心同學品德和全方位成長。學校的英語辯論和戲劇活動非常精彩，我希望日後能參與其中，鍛鍊膽量與思考。"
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
        id: "book-1",
        title: "小王子",
        author: "安東尼·聖修伯里 (Antoine de Saint-Exupéry)",
        publisher: "（可填寫自己所讀版本之出版社）",
        lang: "中文",
        memorablePlot: "小王子在地球上遇見狐狸，狐狸告訴他：「真正重要的東西，用眼睛是看不見的，只有用心才能看得清楚。」並讓他明白他之所以愛那朵玫瑰，是因為他為玫瑰花費了時間和心血。",
        recommendReason: "這本書文字溫柔但充滿哲理，提醒我們在追求學業分數之外，更要珍惜家人、朋友之間真誠的陪伴和責任感，讓我學會用心對待身邊每一個人和每一件事。",
        keyTakeaway: "愛與友誼需要時間與責任去建立；平日我要多主動關心家人和同學的感受。"
      },
      {
        id: "book-2",
        title: "Wonder",
        author: "R.J. Palacio",
        publisher: "Knopf Books for Young Readers",
        lang: "English",
        memorablePlot: "Auggie, a boy born with a facial difference, enters mainstream school for the first time in fifth grade. Despite facing unkind stares, he stays brave and gradually wins true friendship through kindness and humour.",
        recommendReason: "I would recommend Wonder because its famous quote 'When given the choice between being right or being kind, choose kind' teaches us empathy and inclusion—especially important as we enter a new secondary school community.",
        keyTakeaway: "True courage comes from staying kind and welcoming classmates who may feel different or shy."
      },
      {
        id: "book-3",
        title: "城南舊事",
        author: "林海音",
        publisher: "（可填寫自己所讀版本之出版社）",
        lang: "中文",
        memorablePlot: "小時候的英子在北京城南遇見許多不同經歷的大人和孩子，她以純真友善的眼睛看待別人的傷心與離別，最後在畢業時聽著驪歌慢慢學會長大。",
        recommendReason: "作者的文字細膩溫暖，讓我明白不要急著用外表去判斷一個人，要多用同理心去聆聽他人的故事，也學會珍惜與家人和朋友相處的時光。",
        keyTakeaway: "懷著善良與同理心觀察世界，每次道別也是邁向成熟成長的禮物。"
      },
      {
        id: "book-4",
        title: "十萬個為甚麼（新世紀少年版）",
        author: "少年兒童出版社編輯部",
        publisher: "少年兒童出版社",
        lang: "中文",
        memorablePlot: "書裡用淺白有趣的問題解答日常科學奧秘，例如「為甚麼天空是藍色的？」「飛機那麼重為甚麼能飛起來？」，每次翻閱都有新發現。",
        recommendReason: "這本書讓我愛上發問和觀察生活，很多科學題目和香港小學科學科及 STEM 專題息息相關，面試被問到興趣時也很有話題！",
        keyTakeaway: "保持好奇心、敢於問「為甚麼」，就是探索科學與世界的第一步。"
      },
      {
        id: "book-5",
        title: "Charlotte's Web",
        author: "E.B. White",
        publisher: "HarperCollins",
        lang: "English",
        memorablePlot: "When Wilbur the pig discovers he may be turned into food, his clever friend Charlotte, a tiny spider, weaves words like \"Some Pig\" and \"Humble\" into her web to save his life.",
        recommendReason: "I would recommend this classic because it shows that even someone very small can make a huge difference through loyalty, intelligence, and selfless friendship.",
        keyTakeaway: "True friendship means standing by your friends and using your strengths to help others."
      },
      {
        id: "book-6",
        title: "The Boy Who Harnessed the Wind (Young Readers Edition)",
        author: "William Kamkwamba & Bryan Mealer",
        publisher: "Dial Books",
        lang: "English",
        memorablePlot: "Facing a severe drought in his village in Malawi, young William could not afford school fees. He kept reading library science books and built a working windmill from scrap bicycle parts to bring water and light home.",
        recommendReason: "This true story is deeply inspiring because it proves that curiosity, perseverance, and STEM problem-solving can change lives even with very limited resources.",
        keyTakeaway: "Never underestimate curiosity and grit—keep learning and turning ideas into helpful action."
      }
    ]
  },
  encouragements: {
      "quotes": [
          {
              "id": "enc-01",
              "author": "媽媽",
              "message": "面試不是要找最完美的小朋友，而是讓老師認識真實、真誠又閃閃發光的你！慢慢講，媽咪永遠支持你。",
              "tag": "真實最動人",
              "illustration": "assets/encouragements/enc-01.webp",
              "illustrationAlt": "可愛耿鬼閃耀著金星與愛心，提醒你做最真實又閃閃發光的自己"
          },
          {
              "id": "enc-02",
              "author": "爸爸",
              "message": "每一次練習開口表達，都是給自己增加一分勇氣。無論結果如何，你這段時間的努力已經令爸爸非常驕傲！",
              "tag": "勇氣加分",
              "illustration": "assets/encouragements/enc-02.webp",
              "illustrationAlt": "耿鬼沿著紫色與薄荷綠階梯一步步向上登高，收集勇氣星星"
          },
          {
              "id": "enc-03",
              "author": "爸爸媽媽",
              "message": "記住：進入面試室前先做一次深呼吸，把考官當成想了解你故事的新朋友，微笑就是你最棒的開場白。",
              "tag": "微笑迎戰",
              "illustration": "assets/encouragements/enc-03.webp",
              "illustrationAlt": "耿鬼在溫暖發光的拱門前燦爛微笑揮手，迎接面試挑戰"
          },
          {
              "id": "enc-04",
              "author": "媽媽",
              "message": "如果遇到一時想不到的問題，千萬不要慌，大方說一聲「請老師讓我思考幾秒」反而顯得你冷靜有禮！",
              "tag": "從容應對",
              "illustration": "assets/encouragements/enc-04.webp",
              "illustrationAlt": "從容的耿鬼微笑思考，身旁亮起靈感小燈泡"
          },
          {
              "id": "enc-05",
              "author": "爸爸",
              "message": "聲音不用很大，只要清晰、穩定、眼睛帶著笑容望著老師，就已經贏了一半。我們相信你！",
              "tag": "眼神交流",
              "illustration": "assets/encouragements/enc-05.webp",
              "illustrationAlt": "兩隻耿鬼真誠微笑對望，彼此之間閃耀著溫暖的星星橋樑"
          },
          {
              "id": "enc-06",
              "author": "全家人",
              "message": "你只是 11、12 歲，沒有人要求你什麼都懂！真誠分享你喜歡的事物和真實想法，就是最好的答案。",
              "tag": "保持初心",
              "illustration": "assets/encouragements/enc-06.webp",
              "illustrationAlt": "開心的耿鬼抱著喜愛的故事書、畫筆與愛心，保持純真初心"
          },
          {
              "id": "enc-07",
              "author": "媽媽",
              "message": "今晚練習完記得早點休息，喝杯暖水，好睡眠會令第二天的思考更清晰敏捷。",
              "tag": "照顧身心",
              "illustration": "assets/encouragements/enc-07.webp",
              "illustrationAlt": "耿鬼在彎月下安心閉眼休息，旁邊放著一杯冒熱氣的暖飲"
          },
          {
              "id": "enc-08",
              "author": "爸爸",
              "message": "英文回答忘記某個難字不用怕，用簡單易明的字詞換個說法講出來，一樣可以清楚表達你的意思！",
              "tag": "英語小智慧",
              "illustration": "assets/encouragements/enc-08.webp",
              "illustrationAlt": "耿鬼眨眼自信地說著 Hello! 與 ABC，彩虹背後閃爍正能量"
          },
          {
              "id": "enc-09",
              "author": "爸爸媽媽",
              "message": "升中只是人生旅途其中一個小車站，不管去到哪間中學，真正陪伴你走遠的是你的善良、好奇心和努力。",
              "tag": "長遠視野",
              "illustration": "assets/encouragements/enc-09.webp",
              "illustrationAlt": "耿鬼站在星光山坡上，遠眺閃耀著金光的未來之路"
          },
          {
              "id": "enc-10",
              "author": "媽媽",
              "message": "每次錄音重聽聽到自己比昨天流暢一點點，就值得給自己一個大大的擁抱！加油，我的寶貝！",
              "tag": "肯定進步",
              "illustration": "assets/encouragements/enc-10.webp",
              "illustrationAlt": "戴著耳機的耿鬼開心地肯定自己的每一次練習進步"
          },
          {
              "id": "enc-11",
              "author": "爸爸",
              "message": "小組討論時，懂得點頭聆聽別人的意見、適時禮貌補充，比搶著說話更有風度喔！",
              "tag": "團隊風度",
              "illustration": "assets/encouragements/enc-11.webp",
              "illustrationAlt": "三隻小夥伴圍成開心的團隊，一起聆聽、互相支持"
          },
          {
              "id": "enc-12",
              "author": "全家人",
              "message": "面試完結步出校門那一刻，我們先不檢討對錯，一起去吃你最喜歡的美食慶祝你勇敢完成挑戰！",
              "tag": "愛的約定",
              "illustration": "assets/encouragements/enc-12.webp",
              "illustrationAlt": "耿鬼與慶祝蛋糕、彩帶與愛心一起歡呼，兌現愛的約定"
          }
      ],
      "relaxTips": [
          {
              "id": "tip-1",
              "title": "3-3-3 感官落地法",
              "detail": "等候叫名時如果心跳加快，悄悄看看四周 3 樣綠色或溫暖顏色的物件、留意 3 種聲音、動動雙腳感覺踩實地面，馬上回復平靜。"
          },
          {
              "id": "tip-2",
              "title": "鬆肩微笑小動作",
              "detail": "坐定前先把雙肩向上提起 2 秒再自然放下，嘴角輕輕上揚，身體放鬆了，說話的聲線也會變得更溫暖穩定。"
          },
          {
              "id": "tip-3",
              "title": "把緊張轉化為期待",
              "detail": "心理學研究發現，默念「我好期待同老師傾偈」比「唔好緊張」更有效，讓身體把緊張感轉成專注和正能量。"
          },
          {
              "id": "tip-4",
              "title": "黃金停頓兩秒鐘",
              "detail": "聽完題目不要急著搶答，先微笑點頭、心裡默數「1、2」，理順頭一句再開口，回答立刻變得有條理！"
          }
      ]
  }
};
