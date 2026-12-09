#!/usr/bin/env node
/**
 * Daily 06:00 HKT Current Affairs Updater for go2secondary
 * Fetches HK / China / World Traditional Chinese RSS feeds, filters & scores
 * topics suitable for Hong Kong P6 -> S1 admission interviews, optionally polishes
 * with Gemini API (if GEMINI_API_KEY is set), and maintains up to 7 daily editions
 * in data/daily-news.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'data', 'daily-news.json');
const MAX_EDITIONS = 7;
const FETCH_TIMEOUT_MS = 10000;
const GEMINI_TIMEOUT_MS = 25000;

const REGION_META = {
  hk: { key: 'hk', label: '香港' },
  china: { key: 'china', label: '中國' },
  world: { key: 'world', label: '世界' }
};

const RSS_FEEDS = {
  hk: [
    {
      url: 'https://rthk.hk/rthk/news/rss/c_expressnews_clocal.xml',
      fallbackSource: '香港電台'
    },
    {
      url: 'https://news.google.com/rss/search?q=%E9%A6%99%E6%B8%AF+(%E6%95%99%E8%82%B2+OR+%E7%A7%91%E6%8A%80+OR+AI+OR+%E7%92%B0%E4%BF%9D+OR+%E9%AB%94%E8%82%B2+OR+%E9%9D%92%E5%B0%91%E5%B9%B4+OR+%E6%96%87%E5%8C%96)+when:7d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（香港）'
    }
  ],
  china: [
    {
      url: 'https://rthk.hk/rthk/news/rss/c_expressnews_cgreaterchina.xml',
      fallbackSource: '香港電台'
    },
    {
      url: 'https://news.google.com/rss/search?q=(%E4%B8%AD%E5%9C%8B+OR+%E5%85%A7%E5%9C%B0+OR+%E5%A4%A7%E7%81%A3%E5%8D%80)+(%E8%88%AA%E5%A4%A9+OR+%E7%A7%91%E6%8A%80+OR+AI+OR+%E7%92%B0%E4%BF%9D+OR+%E6%96%B0%E8%83%BD%E6%BA%90+OR+%E6%96%87%E5%8C%96+OR+%E6%95%99%E8%82%B2+OR+%E9%AB%98%E9%90%B5)+when:7d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（中國）'
    }
  ],
  world: [
    {
      url: 'https://rthk.hk/rthk/news/rss/c_expressnews_cinternational.xml',
      fallbackSource: '香港電台'
    },
    {
      url: 'https://news.google.com/rss/search?q=(%E5%9C%8B%E9%9A%9B+OR+%E5%85%A8%E7%90%83+OR+%E4%B8%96%E7%95%8C)+(AI+OR+%E6%B0%A3%E5%80%99+OR+%E7%92%B0%E4%BF%9D+OR+%E6%95%99%E8%82%B2+OR+%E7%A7%91%E6%8A%80+OR+%E9%9D%92%E5%B0%91%E5%B9%B4+OR+%E5%A4%AA%E7%A9%BA)+when:7d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（國際）'
    }
  ]
};

const HARD_EXCLUSION_KEYWORDS = [
  '兇殺', '謀殺', '自殺', '輕生', '性侵', '強姦', '色情', '斬人', '槍擊',
  '屍體', '毒品', '販毒', '賭博', '六合彩', '馬經', '緋聞', '股價',
  '恒指收市', '期指', '虛擬幣', '綁架', '縱火', '虐殺', '車禍亡', '斃命'
];

const THEME_BUCKETS = [
  {
    tag: '科技與AI',
    keywords: ['AI', '人工智能', '機械人', '創科', 'STEAM', '數碼', '太空', '航天', '衛星', '晶片', '網安', '社交媒體', '手機', '科技', '演算法', '智慧'],
    enQuestion: 'How can young students use new technology or AI responsibly in their daily studies?',
    zhQuestion: '你認為這項科技發展對中學生日常學習帶來什麼好處與需要注意的地方？',
    interviewAngle: '考官常透過科技新知觀察同學對 AI、數碼素養及獨立思考的態度。',
    pros: '提升解決問題與學習效率，開拓創意思維，並協助人類完成重複或高難度工作。',
    cons: '過度依賴容易削弱獨立思考，亦需關注私隱保障、資訊真確性與使用時間管理。',
    myView: '科技是輔助工具而非主角，我們應該保持好奇心去學習，同時堅守誠信與獨立判斷。',
    actionReflection: '作為準中學生，我會先自己思考動手，再善用數碼工具查證與改良作品。'
  },
  {
    tag: '環保與氣候',
    keywords: ['環保', '走塑', '減廢', '回收', '氣候', '碳中和', '新能源', '電動車', '生態', '保育', '熊貓', '海洋', '綠化', '節能', '太陽能', '可持續'],
    enQuestion: 'What small eco-friendly habit can students practise every day to help protect our planet?',
    zhQuestion: '面對這項環保或生態議題，你認為小學生和學校可以怎樣出一分力？',
    interviewAngle: '環保與可持續發展是升中面試必考主題，重點在於將宏觀議題連結到個人日常行動。',
    pros: '減少資源浪費與碳排放，保護生態多樣性，讓城市與地球保持可持續發展。',
    cons: '部分綠色措施初期需要市民適應生活習慣改變，推行成本與配套亦需時間完善。',
    myView: '雖然起步時需要一點適應與耐性，但為了下一代的居住環境，這是非常值得支持的方向。',
    actionReflection: '我會堅持自備水樽與餐具、珍惜食物不浪費，並鼓勵家人一起實踐垃圾分類。'
  },
  {
    tag: '教育與成長',
    keywords: ['教育', '學校', '學生', '閱讀', '校園', '書展', '圖書館', '青少年', '學習', 'STEM', '交流', '老師', '課程', '品德'],
    enQuestion: 'What kind of school activity helps students grow best outside regular textbooks?',
    zhQuestion: '如果這項教育或校園新措施在你的中學推行，你最期待參與哪部分？為什麼？',
    interviewAngle: '教育類新聞最能展現同學的學習熱情、跨科探索精神及個人成長反思。',
    pros: '打破傳統課本限制，培養自主學習、團隊協作及解難能力，讓學習更貼近生活。',
    cons: '若活動或功課安排過多，可能增加學生時間管理壓力，需注意學習與休息平衡。',
    myView: '我很認同讓學生在實踐中學習的理念，因為親身體驗往往比單純背誦更深刻。',
    actionReflection: '升中後我會主動訂立時間表，積極參與課外閱讀與學會活動，發掘個人潛能。'
  },
  {
    tag: '身心健康',
    keywords: ['健康', '精神健康', '運動', '體育', '啟德體育園', '奧運', '睡眠', '視力', '醫療', '飲食', '心理', '全運會', '減壓'],
    enQuestion: 'How do you balance busy schoolwork with physical exercise and rest?',
    zhQuestion: '在面對學業壓力或轉變時，你認為保持運動和身心健康有什麼重要性？',
    interviewAngle: '中學重視抗逆力與身心健康管理，考官會留意同學如何舒緩壓力與關顧情緒。',
    pros: '強健體魄並釋放學習壓力，促進同儕交流與團隊精神，令專注力更持久。',
    cons: '部分青少年可能因沉迷電子屏幕或功課繁重而忽略睡眠及恆常運動。',
    myView: '身心健康是一切學習的基礎，有充足休息與運動，思考才會更清晰有活力。',
    actionReflection: '我會每天安排適量運動與遠望休息時間，遇到壓力時主動與父母或師長分享。'
  },
  {
    tag: '社區與文化',
    keywords: ['文化', '博物館', '故宮', '非遺', '社區', '長者', '共融', '義工', '旅遊', '盛事', '交通', '高鐵', '大灣區', '保育', '歷史', '藝術'],
    enQuestion: 'Why is it important for young people to learn about local culture and serve the community?',
    zhQuestion: '這項社區或文化發展如何令城市更有溫度？年輕人可以扮演什麼角色？',
    interviewAngle: '透過社區共融、交通基建或文化傳承題材，展現同理心、公民意識與視野。',
    pros: '連繫不同世代與地域交流，保育珍貴文化記憶，同時提升市民生活便利度與歸屬感。',
    cons: '發展過程中須平衡保育與現代化需求，並確保長者及弱勢社群同樣受惠。',
    myView: '城市進步不單靠高樓大廈，更在於人與人之間的關懷及對自身文化根源的尊重。',
    actionReflection: '我期待參加學校義工服務與文化導賞活動，多關心身邊長者及鄰里需要。'
  }
];

const CURATED_BANK = {
  hk: [
    {
      title: '香港中小學加速推動 AI 數碼素養教育，鼓勵「先思考、後查證」',
      categoryTag: '科技與AI',
      sourceName: '升中熱門精選（教育科技）',
      summary: '多間香港中小學於常識、科學及電腦課引入生成式 AI 工具教學，指導學生如何撰寫精準提問並核實資料真確性，培養負責任的數碼公民。',
      interviewAngle: '非常高頻的直資與官津面試必問題材：考驗學生對 AI 輔助學習的誠信態度與批判思維。',
      sampleQuestions: [
        '如果你有功課不懂做，你會用 AI 直接找答案還是用其他方法？為什麼？',
        'Do you think AI will replace teachers in the future? Explain your view.'
      ],
      pros: 'AI 能因應學生程度提供即時解說與練習靈感，打破學習時間和地點限制，照顧不同學習需要。',
      cons: '直接抄襲會令同學失去思考與解題訓練，亦容易誤信 AI 偶爾出現的錯誤資訊。',
      myView: '我支持在老師和家長指引下善用 AI，把它當作「思考教練」而不是「代做功課機器」。',
      actionReflection: '我使用數碼工具時會堅持先自行擬定大綱，並養成查閱多一個可靠來源核對資料的習慣。',
      keywords: ['AI教育', '獨立思考', '數碼素養']
    },
    {
      title: '啟德體育園啟用帶動香港體育盛事與校園運動熱潮',
      categoryTag: '身心健康',
      sourceName: '升中熱門精選（本地盛事）',
      summary: '啟德體育園落成並舉辦多項大型國際賽事及文化活動，成為香港新地標，同時推動全城關注青少年體育發展與場地配套。',
      interviewAngle: '結合本地大型基建、體育精神與香港「盛事之都」定位，容易連結個人運動經歷作答。',
      sampleQuestions: [
        '香港舉辦更多大型國際體育或音樂盛事，對香港和青少年有什麼好處？',
        'Which sport do you enjoy most, and what has it taught you about teamwork?'
      ],
      pros: '吸引海外旅客帶動經濟與城市活力，亦讓本地青年有更多機會觀賞高水平比賽並愛上運動。',
      cons: '大型活動期間周邊交通人流管理須妥善安排，亦要兼顧票價親民與社區日常開放需要。',
      myView: '新場館不但提升香港國際形象，更重要的是能凝聚市民在場邊打氣的歸屬感與團隊精神。',
      actionReflection: '我會每週保持至少三次戶外運動，並學習運動員在比賽中尊重對手與永不放棄的態度。',
      keywords: ['啟德體育園', '盛事經濟', '體育精神']
    },
    {
      title: '管制即棄膠餐具持續深化，社區與校園推行綠色自備習慣',
      categoryTag: '環保與氣候',
      sourceName: '升中熱門精選（環保社區）',
      summary: '香港持續推進「走塑」及減廢政策，愈來愈多食肆及學校鼓勵市民與學生自備可重用飯盒、水樽及餐具，減少堆填區壓力。',
      interviewAngle: '經典環保時事題，考官最看重小六學生能否說出「不便背後的原因」及日常實踐。',
      sampleQuestions: [
        '推行「走塑」初期有些市民覺得不太方便，你認為值得繼續推行嗎？',
        'How can your school reduce single-use plastic during lunch and school events?'
      ],
      pros: '大幅減少即棄塑膠流入海洋和堆填區，減低微塑膠對生態與人體健康的長遠影響。',
      cons: '初期替代品耐用度或成本令部分市民及小商戶感到適應困難，外出用餐需多作準備。',
      myView: '環保往往需要跨出習慣舒適圈，只要配套逐步改善，整體對香港長遠發展利大於弊。',
      actionReflection: '我每天書包都長備環保水樽與小手帕，購買食物時亦會主動拒絕不必要的膠袋與餐具。',
      keywords: ['走塑減廢', '綠色校園', '自備餐具']
    },
    {
      title: '大熊貓龍鳳胎亮相帶動香港生態保育及親子科普熱',
      categoryTag: '社區與文化',
      sourceName: '升中熱門精選（保育與旅遊）',
      summary: '居港大熊貓家族與一對龍鳳胎寶寶備受全城關注，吸引大批市民及旅客到訪認識生物多樣性與動物護理工作，亦帶動社區文創設計。',
      interviewAngle: '貼近生活又富正面價值的熱題，可延伸討論動物保育、旅遊推廣與自然尊重。',
      sampleQuestions: [
        '除了吸引遊客之外，飼養和保育大熊貓對香港青少年有什麼教育意義？',
        'How can we balance promoting tourism and protecting animals’ living spaces?'
      ],
      pros: '讓小朋友近距離了解瀕危物種保育與生命教育，同時為本地文創及旅遊業帶來正能量。',
      cons: '人流增加時必須控制參觀秩序與噪音，避免打擾動物作息，亦不應過度商業化。',
      myView: '大熊貓成為香港開心的共同話題，提醒我們在享受觀賞樂趣時更要懂得愛護自然環境。',
      actionReflection: '參觀動物或郊野公園時我會守規則、不餵飼野生動物，並從科普書了解更多生態知識。',
      keywords: ['動物保育', '生命教育', '社區共融']
    },
    {
      title: '學界關注青少年睡眠與精神健康，推動「放學減壓與實體閱讀」',
      categoryTag: '身心健康',
      sourceName: '升中熱門精選（青少年成長）',
      summary: '多項本地調查指出小六及中學生使用電子屏幕時間偏長且睡眠不足，教育界近年積極推動校園靜觀呼吸、午間運動及少用手機挑戰。',
      interviewAngle: '幾乎每間注重全人發展的中學都會關心學生的作息、情緒管理與抗壓方法。',
      sampleQuestions: [
        '當你面對測驗壓力或成績未如理想時，你通常怎樣放鬆和鼓勵自己？',
        'Why is having enough sleep and screen-free time important for teenagers?'
      ],
      pros: '減低電子屏幕對視力與專注力的影響，充足睡眠有助提升記憶力、情緒穩定與白天的課堂表現。',
      cons: '完全禁止使用電子產品並不現實，因為功課與親子聯絡仍需用到數碼裝置。',
      myView: '關鍵在於培養「自律時間表」而不是逃避科技，做到專心溫習、開心玩樂、準時休息。',
      actionReflection: '我現在練習溫習 40 分鐘便起身遠望及伸展，睡前一小時放下平板改看實體書。',
      keywords: ['精神健康', '時間管理', '健康作息']
    },
    {
      title: '香港社區推動「跨代共融」科技義工，小學生教長者用智慧手機',
      categoryTag: '社區與文化',
      sourceName: '升中熱門精選（公民共融）',
      summary: '多區社區中心舉辦長幼共融活動，邀請中小學生擔任義工教導長者使用網上掛號、地圖導航及視像通話，同時聆聽長輩分享香港舊故事。',
      interviewAngle: '結合服務學習（Service Learning）、同理心與人口高齡化議題，非常符合名校品格要求。',
      sampleQuestions: [
        '教導長者使用新科技時需要什麼態度？你從長輩身上學到什麼寶貴經驗？',
        'If you could design a community project for elderly neighbours, what would you do?'
      ],
      pros: '幫助長者跨越數碼鴻溝減少孤單感，同時讓學生在付出中建立耐性、禮貌與社區責任感。',
      cons: '長者學習節奏較慢或容易忘記步驟，義工需要反覆示範並留意防範網絡詐騙資訊。',
      myView: '這是一個雙向學習的美好活動：我們帶給長者科技便利，長者則教會我們處事的智慧。',
      actionReflection: '在家裡我也會多抽空教爺爺嫲嫲或外公外婆用手機，並耐心陪伴他們散步聊天。',
      keywords: ['長幼共融', '義工服務', '同理心']
    }
  ],
  china: [
    {
      title: '中國航天探索再創里程碑：太空站科普課堂啟發青少年科學夢',
      categoryTag: '科技與AI',
      sourceName: '升中熱門精選（國家創科）',
      summary: '中國載人航天任務持續推進空間站科學實驗，並多次與港澳青少年展開天地連線交流及「天宮課堂」，激發學生對物理、天文與工程的興趣。',
      interviewAngle: '國家科技成就的常考題型，重點在於分享「好奇心、團隊精神與不怕失敗的科學態度」。',
      sampleQuestions: [
        '國家航天員需要具備什麼性格特質，值得我們小學生學習？',
        'What experiment or question would you ask if you could talk to an astronaut?'
      ],
      pros: '推動材料、通訊與生命科學等基礎研究進步，並讓青少年看到堅持科研夢想的榜樣。',
      cons: '航天研發投入龐大且技術風險極高，每一步都需要長年累積與嚴謹安全測試。',
      myView: '太空探索不只是高科技比賽，更代表人類永不止息的好奇心與跨團隊精密合作精神。',
      actionReflection: '我會在科學課多問「為什麼」，遇到實驗失敗時不氣餒，仔細記錄原因再改良。',
      keywords: ['航天科普', '科學精神', '團隊合作']
    },
    {
      title: '中國新能源汽車與太陽能技術領先全球，加速綠色低碳轉型',
      categoryTag: '環保與氣候',
      sourceName: '升中熱門精選（綠色科技）',
      summary: '內地大力發展電動車、風力與太陽能發電等新能源產業，並在多個城市擴大綠色公共交通覆蓋率，減低城市空氣污染與碳排放。',
      interviewAngle: '從科技創新角度切入環保議題，展現學生能把「中國製造」與全球氣候責任連結起來。',
      sampleQuestions: [
        '推廣電動車對改善城市空氣質素有什麼幫助？還需要配合什麼設施？',
        'How can clean energy technologies help fight global climate change?'
      ],
      pros: '減少化石燃料依賴與廢氣排放，令城市空氣更清新，同時推動電池回收與環保產業升級。',
      cons: '偏遠地區充電站配套仍需擴充，舊電池的環保回收與再造技術亦需持續規範。',
      myView: '環保與經濟發展並非對立，綠色創新正證明科技可以為地球帶來更潔淨的未來。',
      actionReflection: '我和家人出行時多乘搭港鐵、巴士等公共交通工具，減低日常碳足跡。',
      keywords: ['新能源', '低碳出行', '綠色轉型']
    },
    {
      title: '大灣區高鐵與跨城交通網絡提速，促進港澳青少年文化交流',
      categoryTag: '社區與文化',
      sourceName: '升中熱門精選（大灣區生活圈）',
      summary: '隨著高鐵班次加密與口岸通關更便利，「大灣區一小時生活圈」讓愈來愈多香港學校能於一天內安排學生前往內地考察科創企業與歷史博物館。',
      interviewAngle: '升中面試常問學生曾否到內地交流或對大灣區發展的看法，着重觀察體驗後的得著。',
      sampleQuestions: [
        '如果學校安排大灣區兩日一夜考察團，你最想參觀科技館還是歷史遺跡？為什麼？',
        'How does faster high-speed rail travel benefit young students in Hong Kong?'
      ],
      pros: '縮短城市間的距離，讓學生更容易親身體驗創科發展、自然地貌及多元文化交流。',
      cons: '假日出行人流密集時需提早規劃行程，跨區溝通與生活習慣差異亦需互相尊重了解。',
      myView: '「讀萬卷書不如行萬里路」，親眼看過課本以外的世界能讓我們視野更開闊、思想更包容。',
      actionReflection: '出外交流時我會主動用禮貌普通話或英語與當地同學溝通，並寫下見聞反思筆記。',
      keywords: ['高鐵網絡', '青少年交流', '拓闊視野']
    },
    {
      title: '中華非物質文化遺產結合現代設計，吸引年輕一代傳承傳統工藝',
      categoryTag: '社區與文化',
      sourceName: '升中熱門精選（文化傳承）',
      summary: '從皮影戲、廣彩、醒獅到故宮文創與古風數碼展覽，內地與香港博物館近年積極以動畫及工作坊形式推廣非遺技藝，令傳統文化「活起來」。',
      interviewAngle: '考官喜愛聽見學生對「傳統文化如何與現代創新並存」有自己真誠的體會。',
      sampleQuestions: [
        '你認為怎樣才能吸引更多年輕人主動認識和喜歡傳統中華文化？',
        'Which traditional festival or craft do you find most meaningful, and why?'
      ],
      pros: '結合故事性與互動科技後更易引起青少年共鳴，有助保護瀕危手藝並培養文化自信。',
      cons: '若只追求打卡外表而忽略背後歷史精神，可能令文化內涵變得表面化。',
      myView: '創新是吸引大家走近的橋樑，但真正打動人的依然是工藝師背後數十年如一日的匠心。',
      actionReflection: '我會多參觀本地及故宮文物展覽，並嘗試參加書法、剪紙或傳統節慶活動體驗。',
      keywords: ['非遺傳承', '文創設計', '匠人精神']
    },
    {
      title: '內地國產 AI 大模型與智慧機器人走進科普校園與生活服務',
      categoryTag: '科技與AI',
      sourceName: '升中熱門精選（人工智創）',
      summary: '內地科技團隊推出的開源大模型與互動機械人於教育、翻譯及醫療輔助領域快速應用，不少中學開設編程與機器人社團鼓勵動手實踐。',
      interviewAngle: '緊貼大熱 AI 與機械人新聞，適合討論人類創造力與同理心為何不可取代。',
      sampleQuestions: [
        '如果將來校園裡出現機械人助教，你希望它幫忙做什麼？哪些事仍必須由人類老師做？',
        'What skills should students focus on learning in the age of smart robots?'
      ],
      pros: '降低科技應用門檻，協助跨語言溝通及提升各行各業工作效率，便利長者與市民生活。',
      cons: '自動化工具有可能改變部分傳統工種，社會需要協助大家持續學習新技能以適應轉變。',
      myView: '機械人懂得運算和執行指令，但只有人類才擁有溫暖的情感、道德判斷與真正創意。',
      actionReflection: '除了學好數理與邏輯思考，我更會培養溝通表達、閱讀理解與關愛他人的能力。',
      keywords: ['智慧機械人', '開源創新', '人機協作']
    },
    {
      title: '內地多省市加強青少年「校園陽光體育」與近視防控措施',
      categoryTag: '教育與成長',
      sourceName: '升中熱門精選（校園新風）',
      summary: '多地中小學推行延長課間休息至 15 分鐘、鼓勵學生走出教室做戶外活動與眼保健操，同時減少無意義機械式抄寫功課，守護學童視力。',
      interviewAngle: '直接扣連小學生的真實校園感受！考官會想聽你對理想校園生活的看法。',
      sampleQuestions: [
        '如果你是校長，你會怎樣安排小息時間，讓同學既開心又更有效率學習？',
        'Why is taking short outdoor breaks between lessons helpful for students?'
      ],
      pros: '讓大腦和雙眼在課堂之間得到真正放鬆，增進同學友誼，亦有助減低近視加深風險。',
      cons: '學校需妥善留意戶外活動安全與操場人流，教師亦需調整堂上教學節奏。',
      myView: '短暫而高質素的休息不是浪費時間，反而能讓我們下一節課更專心投入。',
      actionReflection: '小息時我會盡量離開座位走動和看看遠處綠樹，不一直低頭看書或電子螢幕。',
      keywords: ['陽光體育', '課間休息', '護眼習慣']
    }
  ],
  world: [
    {
      title: '全球多國討論為青少年設「校園手機與社交媒體使用規範」',
      categoryTag: '教育與成長',
      sourceName: '升中熱門精選（國際教育）',
      summary: '繼澳洲立法限制未成年人使用社交媒體及多個歐洲校園推行無手機上課日後，各國教育界與家長持續熱議如何平衡數碼學習與青少年的專注力。',
      interviewAngle: '世界最熱教育議題之一，中英文面試與小組討論極高機率出現的「正反立場題」。',
      sampleQuestions: [
        '你贊成中學生帶手提電話回校但上課時統一保管嗎？請講出正反兩面理由。',
        'Should teenagers under 16 be restricted from using social media? Give your opinion.'
      ],
      pros: '減少課堂分心、網絡欺凌與容貌焦慮，鼓勵同學在下課時間多進行面對面交流。',
      cons: '一刀切禁止可能令家長難以聯絡子女，亦有機會讓部分青少年轉往缺乏監管的平台。',
      myView: '我支持在課堂期間集中管理手機，但同時更重要的是教導青少年認識網絡安全與自律。',
      actionReflection: '我會避免過度比較網上他人生活，並把真實朋友與家人的相處放在第一位。',
      keywords: ['校園無手機', '社交媒體', '專注力']
    },
    {
      title: '聯合國氣候會議聚焦全球極端天氣與青年減碳行動',
      categoryTag: '環保與氣候',
      sourceName: '升中熱門精選（全球氣候）',
      summary: '近年全球多地錄得破紀錄高溫與暴雨，國際氣候峰會呼籲各國加快淘汰高污染能源並支援受影響地區，愈來愈多青年團體提出校園節能倡議。',
      interviewAngle: '國際視野核心題！結合香港夏季颱風暴雨經歷去談全球暖化，說服力即時倍增。',
      sampleQuestions: [
        '極端天氣看似離我們很遠，但其實怎樣影響香港市民的日常生活？',
        'Why do countries around the world need to cooperate on climate change?'
      ],
      pros: '喚起各國對環保與防災基建的重視，促進潔淨科技跨國分享，並令青年更關心地球未來。',
      cons: '不同發展程度國家對減排成本分擔仍有分歧，落實承諾的速度往往追不上暖化速度。',
      myView: '地球沒有國界，極端天氣影響每一個人，只有各國合作加上市民日常改變才能扭轉局面。',
      actionReflection: '在生活中我會留意冷氣設定於環保溫度（約 25.5 度）、隨手關燈並珍惜每一度電和水。',
      keywords: ['全球暖化', '極端天氣', '國際合作']
    },
    {
      title: 'AI 翻譯與多語言學習工具普及，改變全球跨文化溝通模式',
      categoryTag: '科技與AI',
      sourceName: '升中熱門精選（全球科技）',
      summary: '隨著即時語音翻譯與智能對話助手技術飛躍，世界各地旅客與學生能更快跨越語言隔閡，但同時引發「既然有翻譯機，還要努力學英文嗎？」的熱議。',
      interviewAngle: 'EMI 英中面試超喜歡問的思辨題！測試學生學習英語與其他語言的內在動機。',
      sampleQuestions: [
        '既然現在 AI 即時翻譯已經很準確，為什麼我們還要花時間學好英文和其他語言？',
        'With instant AI translators available, is learning foreign languages still necessary?'
      ],
      pros: '在旅行、緊急求助或跨國醫療溝通時非常實用，讓不同背景的人更容易展開對話。',
      cons: '機器翻譯容易遺漏文化語氣、幽默感與真摯情感，在深層溝通上仍難以建立真正互信。',
      myView: '語言不只是傳遞字面意思，更是了解另一種文化與直接用真心交朋友的鑰匙，無法被取代。',
      actionReflection: '我會繼續通過英文閱讀和電影培養語感，同時善用朗讀工具檢查發音讓表達更自然。',
      keywords: ['AI翻譯', '語言學習', '跨文化溝通']
    },
    {
      title: '國際科學界推進深空探測與月球科研站計劃，開拓人類視野',
      categoryTag: '科技與AI',
      sourceName: '升中熱門精選（太空探索）',
      summary: '多國航天機構持續展開月球南極探測、太空望遠鏡觀測及小行星樣本採集，揭示太陽系起源奧秘並推動多項日常科技（如淨水與感應器）進步。',
      interviewAngle: '世界科創熱題，可展現同學對科學探索的好奇心及分析資源分配的平衡思考。',
      sampleQuestions: [
        '有人認為花費巨額資金探索太空不如先解決地球貧窮問題，你怎樣看這個爭論？',
        'What qualities make a good scientist or explorer when facing the unknown?'
      ],
      pros: '太空研究往往衍生出醫療影像、衛星防災、環保太陽能板等造福普通市民的實用技術。',
      cons: '太空任務經費高昂，亦要留意太空垃圾增加對地球軌道衛星通訊安全的威脅。',
      myView: '我們既要腳踏實地關心地球上的弱勢社群，也要仰望星空持續探索未知，兩者可並行不悖。',
      actionReflection: '我喜歡閱讀天文與人物傳記，學習科學家面對多次試錯仍堅持求真的態度。',
      keywords: ['深空探測', '科研應用', '好奇心']
    },
    {
      title: '聯合國教科文組織倡導全球推廣「AI 與媒體資訊真偽辨識」教育',
      categoryTag: '教育與成長',
      sourceName: '升中熱門精選（媒體素養）',
      summary: '面對深度偽造（Deepfake）圖片和短片在網上流傳，國際教育組織呼籲中小學加強學生分辨網絡新聞來源、保護個人資料與拒絕轉發假消息的訓練。',
      interviewAngle: '資訊素養（Information Literacy）是現今升中面試與處境題的大熱主題。',
      sampleQuestions: [
        '如果在同學群組見到一則很震撼但不知真假的「新聞」，你會怎樣處理？',
        'How can students check whether a piece of online information is reliable?'
      ],
      pros: '提高青少年對網絡詐騙與假消息的警覺性，學會用理性查證代替盲目跟風轉發。',
      cons: '現今深偽技術愈來愈逼真，單憑肉眼有時難以分辨，長者與年幼學童更容易受騙。',
      myView: '收到令人驚訝或憤怒的消息時，先停一停、想一想、查一查，是現代數碼公民必備的修養。',
      actionReflection: '我不會隨便在網上公開個人相片與學校資料，轉發任何資訊前一定先向可靠新聞機構求證。',
      keywords: ['媒體素養', '防騙查證', '網絡安全']
    },
    {
      title: '國際體育與海洋減塑倡議結合，多國城市推動「零廢棄大型活動」',
      categoryTag: '環保與氣候',
      sourceName: '升中熱門精選（可持續世界）',
      summary: '近年多個國際大型運動會與馬拉松賽事紛紛採用可重用飲水杯、可回收獎牌及低碳交通接駁，把體育競技精神延伸至保護海洋與減少碳排放。',
      interviewAngle: '把全球體育文化與環保實踐自然結合，回答內容具國際視野又不失生活感。',
      sampleQuestions: [
        '如果學校舉辦陸運會或水運會，你可以建議哪些方法減少當天產生的垃圾？',
        'How can large international sports events inspire people to live more sustainably?'
      ],
      pros: '透過全球轉播的巨大影響力向億萬觀眾示範環保做法，大幅減少大型活動後堆積如山的膠樽。',
      cons: '籌辦可重用杯清洗與分類物流需額外人手支援，亦有賴每位觀眾自覺配合回收。',
      myView: '真正精彩的比賽不應以破壞環境為代價，當大家一起守護場地清潔，勝利會更有意義。',
      actionReflection: '每次參加學校旅行或陸運會後，我都會先檢查自己座位附近確保不留下一件垃圾。',
      keywords: ['零廢棄活動', '海洋保護', '綠色運動']
    }
  ]
};

function getHKDateISO(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return formatter.format(date);
}

function parseCLIArgs(argv) {
  const opts = {
    date: process.env.EDITION_DATE ? process.env.EDITION_DATE.trim() : '',
    offline: false,
    dryRun: false
  };
  for (const arg of argv) {
    if (arg === '--offline') opts.offline = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg.startsWith('--date=')) opts.date = arg.slice('--date='.length).trim();
  }
  if (!opts.date) {
    opts.date = getHKDateISO();
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(opts.date)) {
    throw new Error(`Invalid edition date "${opts.date}". Expected YYYY-MM-DD.`);
  }
  return opts;
}

function decodeHtmlEntities(input) {
  if (!input) return '';
  const named = {
    '&amp;': '&',
    '&lt;': '<',
    '&gt;': '>',
    '&quot;': '"',
    '&#39;': "'",
    '&apos;': "'",
    '&nbsp;': ' ',
    '&ndash;': '–',
    '&mdash;': '—',
    '&hellip;': '…'
  };
  return input
    .replace(/&(amp|lt|gt|quot|apos|nbsp|ndash|mdash|hellip|#39);/gi, m => named[m.toLowerCase()] || m)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function stripCdataAndHtml(raw) {
  if (!raw) return '';
  let text = String(raw).trim();
  text = text.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/i, '$1');
  text = decodeHtmlEntities(text);
  text = text.replace(/<[^>]*>/g, ' ');
  text = decodeHtmlEntities(text);
  return text.replace(/\s+/g, ' ').trim();
}

function extractTag(block, tagName) {
  const re = new RegExp(`<${tagName}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(re);
  return match ? match[1] : '';
}

function parseRssItems(xml, fallbackSource) {
  if (!xml || typeof xml !== 'string') return [];
  const items = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];

  for (const itemXml of itemMatches) {
    const rawTitle = stripCdataAndHtml(extractTag(itemXml, 'title'));
    const rawLink = stripCdataAndHtml(extractTag(itemXml, 'link'));
    const rawDesc = stripCdataAndHtml(extractTag(itemXml, 'description'));
    const rawPubDate = stripCdataAndHtml(extractTag(itemXml, 'pubDate'));
    const rawSource = stripCdataAndHtml(extractTag(itemXml, 'source'));

    if (!rawTitle) continue;

    let cleanTitle = rawTitle;
    let sourceName = rawSource || fallbackSource || '新聞資訊';

    // Google News titles typically end with " - Publisher"
    const publisherSplit = rawTitle.match(/^(.+?)\s+-\s+([^\-]{2,32})$/);
    if (publisherSplit) {
      cleanTitle = publisherSplit[1].trim();
      if (!rawSource) sourceName = publisherSplit[2].trim();
    }

    let cleanDesc = rawDesc;
    if (cleanDesc === cleanTitle || cleanDesc.length < 15) {
      cleanDesc = '';
    }

    let pubTimestamp = Date.now();
    let publishedDate = getHKDateISO();
    if (rawPubDate) {
      const parsed = Date.parse(rawPubDate);
      if (!Number.isNaN(parsed)) {
        pubTimestamp = parsed;
        publishedDate = getHKDateISO(new Date(parsed));
      }
    }

    const safeUrl = /^https?:\/\//i.test(rawLink) ? rawLink : '';

    items.push({
      title: cleanTitle,
      description: cleanDesc,
      sourceName,
      sourceUrl: safeUrl,
      publishedDate,
      pubTimestamp
    });
  }
  return items;
}

function normalizeTitleForDedup(title) {
  return String(title || '')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

function toBigrams(str) {
  const s = normalizeTitleForDedup(str);
  const set = new Set();
  if (s.length < 2) {
    if (s) set.add(s);
    return set;
  }
  for (let i = 0; i < s.length - 1; i++) {
    set.add(s.slice(i, i + 2));
  }
  return set;
}

function titleSimilarity(a, b) {
  const setA = toBigrams(a);
  const setB = toBigrams(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let intersect = 0;
  for (const bg of setA) {
    if (setB.has(bg)) intersect++;
  }
  const union = setA.size + setB.size - intersect;
  return union === 0 ? 0 : intersect / union;
}

function isExcludedForP6(text) {
  const hay = String(text || '');
  return HARD_EXCLUSION_KEYWORDS.some(kw => hay.includes(kw));
}

function classifyAndScore(item, recentTitles, editionDate) {
  const combined = `${item.title} ${item.description || ''}`;
  if (isExcludedForP6(combined)) {
    return null;
  }

  let bestTheme = THEME_BUCKETS[4]; // default 社區與文化
  let bestHits = 0;
  let totalHits = 0;
  const matchedKeywords = [];

  for (const bucket of THEME_BUCKETS) {
    let hits = 0;
    for (const kw of bucket.keywords) {
      if (combined.toUpperCase().includes(kw.toUpperCase())) {
        hits++;
        totalHits++;
        if (matchedKeywords.length < 3 && !matchedKeywords.includes(kw)) {
          matchedKeywords.push(kw);
        }
      }
    }
    if (hits > bestHits) {
      bestHits = hits;
      bestTheme = bucket;
    }
  }

  // Must match at least one interview-relevant theme keyword OR be non-empty clean educational/community item
  const editionEpoch = Date.parse(`${editionDate}T06:00:00+08:00`) || Date.now();
  const ageHours = Math.max(0, (editionEpoch - item.pubTimestamp) / 3600000);
  const recencyBonus = ageHours <= 72 ? 3 : ageHours <= 144 ? 1 : 0;

  let repeatPenalty = 0;
  for (const oldTitle of recentTitles) {
    if (titleSimilarity(item.title, oldTitle) >= 0.55) {
      repeatPenalty += 8;
      break;
    }
  }

  // Strongly prefer items that hit at least one S1 interview topic bucket
  const score = (bestHits * 4) + (totalHits * 1.5) + recencyBonus - repeatPenalty;
  if (bestHits === 0) {
    return null;
  }

  return {
    ...item,
    theme: bestTheme,
    matchedKeywords,
    score
  };
}

function buildTemplateItem(candidate, regionKey, rank, editionDate) {
  const theme = candidate.theme || THEME_BUCKETS.find(b => b.tag === candidate.categoryTag) || THEME_BUCKETS[4];
  const rawSummary = candidate.description && candidate.description.length >= 24
    ? candidate.description
    : `近期備受關注的${REGION_META[regionKey].label}焦點議題：「${candidate.title}」，與${theme.tag}及青少年日常生活息息相關。`;
  const summary = rawSummary.length > 150 ? `${rawSummary.slice(0, 147)}…` : rawSummary;

  const keywords = candidate.matchedKeywords && candidate.matchedKeywords.length >= 2
    ? candidate.matchedKeywords.slice(0, 3)
    : [theme.tag, REGION_META[regionKey].label, '升中熱門'];

  return {
    id: `dn-${editionDate}-${regionKey}-${rank}`,
    region: regionKey,
    regionLabel: REGION_META[regionKey].label,
    rank,
    title: candidate.title,
    categoryTag: theme.tag,
    publishedDate: candidate.publishedDate || editionDate,
    sourceName: candidate.sourceName || '新聞資訊',
    sourceUrl: candidate.sourceUrl || '',
    summary,
    interviewAngle: theme.interviewAngle,
    sampleQuestions: [theme.zhQuestion, theme.enQuestion],
    pros: theme.pros,
    cons: theme.cons,
    myView: theme.myView,
    actionReflection: theme.actionReflection,
    keywords,
    _isLive: true
  };
}

function selectCuratedItemsForRegion(regionKey, editionDate, neededCount, existingTitles, recentTitles) {
  const bank = CURATED_BANK[regionKey] || [];
  const dateSeed = editionDate.split('-').reduce((acc, part) => acc + parseInt(part, 10), 0);
  const startOffset = (dateSeed * 3 + (regionKey === 'china' ? 1 : regionKey === 'world' ? 2 : 0)) % bank.length;

  const ordered = [];
  for (let i = 0; i < bank.length; i++) {
    ordered.push(bank[(startOffset + i) % bank.length]);
  }

  // Prefer items not overlapping existing or recent editions first
  const fresh = ordered.filter(c =>
    !existingTitles.some(t => titleSimilarity(t, c.title) >= 0.55) &&
    !recentTitles.some(t => titleSimilarity(t, c.title) >= 0.55)
  );
  const nonDup = ordered.filter(c => !existingTitles.some(t => titleSimilarity(t, c.title) >= 0.55));
  const pool = [...fresh, ...nonDup, ...ordered];

  const picked = [];
  const usedTitles = new Set();
  for (const c of pool) {
    if (picked.length >= neededCount) break;
    if (usedTitles.has(c.title)) continue;
    usedTitles.add(c.title);
    picked.push(c);
  }
  return picked;
}

async function fetchRssFeed(feed) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(feed.url, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; go2secondary-news-bot/1.0)',
        'Accept': 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const xml = await res.text();
    return parseRssItems(xml, feed.fallbackSource);
  } catch (err) {
    console.warn(`[WARN] Feed failed (${feed.url}): ${err.message}`);
    return [];
  } finally {
    clearTimeout(timeoutId);
  }
}

async function gatherRegionArticles(regionKey, editionDate, recentTitles, offline) {
  let scoredCandidates = [];

  if (!offline) {
    const feeds = RSS_FEEDS[regionKey] || [];
    const results = await Promise.all(feeds.map(fetchRssFeed));
    const allRaw = results.flat();

    for (const item of allRaw) {
      const scored = classifyAndScore(item, recentTitles, editionDate);
      if (scored) scoredCandidates.push(scored);
    }

    scoredCandidates.sort((a, b) => b.score - a.score);
  }

  const chosen = [];
  const usedCategories = new Set();

  // Pass 1: maximize category diversity across the 3 items
  for (const cand of scoredCandidates) {
    if (chosen.length >= 3) break;
    if (chosen.some(c => titleSimilarity(c.title, cand.title) >= 0.55)) continue;
    if (usedCategories.has(cand.theme.tag)) continue;
    usedCategories.add(cand.theme.tag);
    chosen.push(buildTemplateItem(cand, regionKey, chosen.length + 1, editionDate));
  }

  // Pass 2: allow same category if needed to reach 3 live items
  for (const cand of scoredCandidates) {
    if (chosen.length >= 3) break;
    if (chosen.some(c => titleSimilarity(c.title, cand.title) >= 0.55)) continue;
    chosen.push(buildTemplateItem(cand, regionKey, chosen.length + 1, editionDate));
  }

  const liveCount = chosen.length;
  if (chosen.length < 3) {
    const existingTitles = chosen.map(c => c.title);
    const curatedPicks = selectCuratedItemsForRegion(
      regionKey,
      editionDate,
      3 - chosen.length,
      existingTitles,
      recentTitles
    );
    for (const c of curatedPicks) {
      const rank = chosen.length + 1;
      chosen.push({
        id: `dn-${editionDate}-${regionKey}-${rank}`,
        region: regionKey,
        regionLabel: REGION_META[regionKey].label,
        rank,
        title: c.title,
        categoryTag: c.categoryTag,
        publishedDate: editionDate,
        sourceName: c.sourceName,
        sourceUrl: '',
        summary: c.summary,
        interviewAngle: c.interviewAngle,
        sampleQuestions: c.sampleQuestions.slice(),
        pros: c.pros,
        cons: c.cons,
        myView: c.myView,
        actionReflection: c.actionReflection,
        keywords: c.keywords.slice(),
        _isLive: false
      });
    }
  }

  return { items: chosen.slice(0, 3), liveCount };
}

async function enrichWithGeminiIfAvailable(allItems, editionDate) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { enriched: false };

  const liveItems = allItems.filter(it => it._isLive);
  if (liveItems.length === 0) return { enriched: false };

  const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const payloadItems = liveItems.map(it => ({
    id: it.id,
    regionLabel: it.regionLabel,
    title: it.title,
    rawSummary: it.summary
  }));

  const prompt = [
    '你是一位資深香港升中面試（小六升中一）導師。請為以下新聞整理適合香港小六生閱讀和口試練習的內容（使用香港繁體中文）。',
    '請回傳純 JSON 物件，結構為 {"items": [{"id": "...", "title": "精簡清晰標題(不超過32字)", "categoryTag": "科技與AI|環保與氣候|教育與成長|身心健康|社區與文化", "summary": "2-3句簡明新聞重點(60-110字)", "interviewAngle": "1句升中面試考點提示", "sampleQuestions": ["1條中文面試提問", "1 English interview question"], "pros": "正面好處(1-2句)", "cons": "挑戰或關注(1-2句)", "myView": "小六學生適用的平衡立場(1句)", "actionReflection": "連結校園或日常生活的行動建議(1句)", "keywords": ["關鍵詞1", "關鍵詞2", "關鍵詞3"]}]}',
    `期數日期：${editionDate}`,
    `輸入新聞：${JSON.stringify(payloadItems)}`
  ].join('\n');

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.4
        }
      })
    });

    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }

    const json = await res.json();
    const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) throw new Error('Empty Gemini response');

    const parsed = JSON.parse(rawText);
    if (!parsed || !Array.isArray(parsed.items)) {
      throw new Error('Invalid Gemini JSON shape');
    }

    const byId = new Map(parsed.items.map(x => [x.id, x]));
    const allowedTags = new Set(THEME_BUCKETS.map(b => b.tag));

    let applied = 0;
    for (const item of allItems) {
      const g = byId.get(item.id);
      if (!g) continue;
      if (typeof g.title === 'string' && g.title.trim()) item.title = g.title.trim();
      if (typeof g.categoryTag === 'string' && allowedTags.has(g.categoryTag.trim())) {
        item.categoryTag = g.categoryTag.trim();
      }
      if (typeof g.summary === 'string' && g.summary.trim().length >= 20) item.summary = g.summary.trim();
      if (typeof g.interviewAngle === 'string' && g.interviewAngle.trim()) item.interviewAngle = g.interviewAngle.trim();
      if (Array.isArray(g.sampleQuestions) && g.sampleQuestions.length >= 2) {
        item.sampleQuestions = g.sampleQuestions.slice(0, 2).map(q => String(q).trim()).filter(Boolean);
      }
      if (typeof g.pros === 'string' && g.pros.trim()) item.pros = g.pros.trim();
      if (typeof g.cons === 'string' && g.cons.trim()) item.cons = g.cons.trim();
      if (typeof g.myView === 'string' && g.myView.trim()) item.myView = g.myView.trim();
      if (typeof g.actionReflection === 'string' && g.actionReflection.trim()) {
        item.actionReflection = g.actionReflection.trim();
      }
      if (Array.isArray(g.keywords) && g.keywords.length > 0) {
        item.keywords = g.keywords.slice(0, 3).map(k => String(k).trim()).filter(Boolean);
      }
      applied++;
    }

    return { enriched: applied > 0 };
  } catch (err) {
    console.warn(`[WARN] Gemini enrichment skipped (${err.message}); using rule-based template.`);
    return { enriched: false };
  } finally {
    clearTimeout(timeoutId);
  }
}

function readExistingData() {
  if (!fs.existsSync(OUTPUT_PATH)) {
    return { editions: [] };
  }
  try {
    const raw = fs.readFileSync(OUTPUT_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && Array.isArray(parsed.editions) ? parsed : { editions: [] };
  } catch (err) {
    console.warn(`[WARN] Could not parse existing daily-news.json (${err.message}); starting fresh.`);
    return { editions: [] };
  }
}

function getRecentTitles(existingEditions, targetDate) {
  const recent = existingEditions
    .filter(ed => ed.date !== targetDate)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 2);

  const titles = [];
  for (const ed of recent) {
    for (const regionKey of ['hk', 'china', 'world']) {
      const list = ed?.regions?.[regionKey] || [];
      for (const item of list) {
        if (item?.title) titles.push(item.title);
      }
    }
  }
  return titles;
}

async function main() {
  const opts = parseCLIArgs(process.argv.slice(2));
  const existing = readExistingData();
  const recentTitles = getRecentTitles(existing.editions, opts.date);

  const [hkRes, chinaRes, worldRes] = await Promise.all([
    gatherRegionArticles('hk', opts.date, recentTitles, opts.offline),
    gatherRegionArticles('china', opts.date, recentTitles, opts.offline),
    gatherRegionArticles('world', opts.date, recentTitles, opts.offline)
  ]);

  const combinedItems = [...hkRes.items, ...chinaRes.items, ...worldRes.items];
  const totalLive = hkRes.liveCount + chinaRes.liveCount + worldRes.liveCount;

  const geminiResult = await enrichWithGeminiIfAvailable(combinedItems, opts.date);

  // Strip internal _isLive marker before writing JSON
  for (const item of combinedItems) {
    delete item._isLive;
  }

  const sourceMode = totalLive > 0 ? 'live' : 'curated';
  const generator = totalLive === 0
    ? 'curated-bank'
    : geminiResult.enriched
      ? 'rss+gemini'
      : 'rss+template';

  const nowIso = new Date().toISOString();
  const newEdition = {
    date: opts.date,
    releaseTimeHKT: '06:00',
    generatedAt: nowIso,
    sourceMode,
    regions: {
      hk: hkRes.items,
      china: chinaRes.items,
      world: worldRes.items
    }
  };

  const mergedEditions = [
    newEdition,
    ...existing.editions.filter(ed => ed && ed.date && ed.date !== opts.date)
  ]
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, MAX_EDITIONS);

  const output = {
    version: 1,
    timezone: 'Asia/Hong_Kong',
    releaseTimeHKT: '06:00',
    updatedAt: nowIso,
    generator,
    editions: mergedEditions
  };

  if (opts.dryRun) {
    console.log(JSON.stringify({
      editionDate: opts.date,
      generator,
      sourceMode,
      counts: {
        hk: newEdition.regions.hk.length,
        china: newEdition.regions.china.length,
        world: newEdition.regions.world.length
      },
      editionsCount: mergedEditions.length,
      sampleHKTitle: newEdition.regions.hk[0]?.title,
      sampleChinaTitle: newEdition.regions.china[0]?.title,
      sampleWorldTitle: newEdition.regions.world[0]?.title
    }, null, 2));
    return;
  }

  fs.mkdirSync(path.dirname(OUTPUT_PATH), { recursive: true });
  fs.writeFileSync(OUTPUT_PATH, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(`[OK] Updated ${OUTPUT_PATH} for ${opts.date} (${generator}, live=${totalLive}/9, editions=${mergedEditions.length})`);
}

main().catch(err => {
  console.error('[ERROR] Failed to update daily news:', err);
  process.exit(1);
});
