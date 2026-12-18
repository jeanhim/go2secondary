#!/usr/bin/env node
/**
 * Thrice-Daily HKT (00:00, 08:00, 16:00) Current Affairs Updater for go2secondary
 * Fetches HK / China / World / AI Traditional Chinese RSS feeds, filters & scores
 * topics suitable for Hong Kong P6 -> S1 admission interviews, optionally polishes
 * with Gemini API (if GEMINI_API_KEY is set), maintains up to 21 hot editions in
 * data/daily-news.json, and permanently archives older editions to data/news-archive/YYYY-MM.json.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const OUTPUT_PATH = path.join(ROOT_DIR, 'data', 'daily-news.json');
const ARCHIVE_DIR = path.join(ROOT_DIR, 'data', 'news-archive');
const MAX_HOT_EDITIONS = 21;
const UPDATE_SLOTS = ['00:00', '08:00', '16:00'];
const SLOT_ORDER = { '00:00': 0, '08:00': 1, '16:00': 2 };
const MAX_ARTICLE_AGE_DAYS = 60;
const RECENT_DEDUP_EDITIONS = 21;
const FETCH_TIMEOUT_MS = 12000;
const GEMINI_TIMEOUT_MS = 25000;

const REGION_META = {
  hk: { key: 'hk', label: '香港' },
  china: { key: 'china', label: '中國' },
  world: { key: 'world', label: '世界' },
  ai: { key: 'ai', label: '人工智能' }
};
const REGION_KEYS = ['hk', 'china', 'world', 'ai'];

const AI_REQUIRED_KEYWORDS = [
  'AI', '人工智能', '人工智慧', '生成式', '機械人', '機器人',
  '大模型', '演算法', '深度學習', '深偽', '聊天機械人', '智慧城市',
  '智算', '晶片', '自動化', 'ChatGPT', 'Gemini', 'Claude', 'OpenAI',
  'DeepSeek', 'LLM', '機器學習', '算力', '自動駕駛'
];

const RSS_FEEDS = {
  hk: [
    {
      url: 'https://rthk.hk/rthk/news/rss/c_expressnews_clocal.xml',
      fallbackSource: '香港電台'
    },
    {
      url: 'https://www.news.gov.hk/tc/feature/index.rss.xml',
      fallbackSource: '香港政府新聞網'
    },
    {
      url: 'https://www.news.gov.hk/tc/categories/admin/html/articlelist.rss.xml',
      fallbackSource: '香港政府新聞網'
    },
    {
      url: 'https://www.news.gov.hk/tc/categories/infrastructure/html/articlelist.rss.xml',
      fallbackSource: '香港政府新聞網'
    },
    {
      url: 'https://news.google.com/rss/search?q=%E9%A6%99%E6%B8%AF+(%E6%95%99%E8%82%B2+OR+%E7%A7%91%E6%8A%80+OR+AI+OR+%E7%92%B0%E4%BF%9D+OR+%E9%AB%94%E8%82%B2+OR+%E9%9D%92%E5%B0%91%E5%B9%B4+OR+%E6%96%87%E5%8C%96)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（香港）'
    },
    {
      url: 'https://news.google.com/rss/search?q=%E9%A6%99%E6%B8%AF+(%E5%AD%B8%E6%A0%A1+OR+%E5%AD%B8%E7%94%9F+OR+%E7%A4%BE%E5%8D%80+OR+%E4%BF%9D%E8%82%B2+OR+%E9%96%B1%E8%AE%80+OR+%E5%89%B5%E7%A7%91)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（香港校園）'
    }
  ],
  china: [
    {
      url: 'https://rthk.hk/rthk/news/rss/c_expressnews_cgreaterchina.xml',
      fallbackSource: '香港電台'
    },
    {
      url: 'https://news.google.com/rss/search?q=(%E4%B8%AD%E5%9C%8B+OR+%E5%85%A7%E5%9C%B0+OR+%E5%A4%A7%E7%81%A3%E5%8D%80)+(%E8%88%AA%E5%A4%A9+OR+%E7%A7%91%E6%8A%80+OR+AI+OR+%E7%92%B0%E4%BF%9D+OR+%E6%96%B0%E8%83%BD%E6%BA%90+OR+%E6%96%87%E5%8C%96+OR+%E6%95%99%E8%82%B2+OR+%E9%AB%98%E9%90%B5)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（中國）'
    },
    {
      url: 'https://news.google.com/rss/search?q=(%E5%A4%A7%E7%81%A3%E5%8D%80+OR+%E6%B7%B1%E5%9C%B3+OR+%E5%BB%A3%E6%9D%B1+OR+%E5%9C%8B%E7%94%A2)+(%E9%9D%92%E5%B0%91%E5%B9%B4+OR+%E9%AB%94%E8%82%B2+OR+%E9%9D%9E%E9%81%BA+OR+%E7%94%9F%E6%85%8B+OR+%E5%A4%A7%E7%86%8A%E8%B2%93+OR+%E5%89%B5%E6%96%B0)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（大灣區）'
    },
    {
      url: 'https://feeds.bbci.co.uk/zhongwen/trad/rss.xml',
      fallbackSource: 'BBC 中文',
      requiredKeywords: ['中國', '內地', '北京', '上海', '深圳', '廣東', '大灣區', '香港', '澳門', '航天', '天宮', '高鐵']
    }
  ],
  world: [
    {
      url: 'https://rthk.hk/rthk/news/rss/c_expressnews_cinternational.xml',
      fallbackSource: '香港電台'
    },
    {
      url: 'https://news.un.org/feed/subscribe/zh/news/all/rss.xml',
      fallbackSource: '聯合國新聞 UN News'
    },
    {
      url: 'https://feeds.bbci.co.uk/zhongwen/trad/rss.xml',
      fallbackSource: 'BBC 中文'
    },
    {
      url: 'https://news.google.com/rss/search?q=(%E5%9C%8B%E9%9A%9B+OR+%E5%85%A8%E7%90%83+OR+%E4%B8%96%E7%95%8C)+(AI+OR+%E6%B0%A3%E5%80%99+OR+%E7%92%B0%E4%BF%9D+OR+%E6%95%99%E8%82%B2+OR+%E7%A7%91%E6%8A%80+OR+%E9%9D%92%E5%B0%91%E5%B9%B4+OR+%E5%A4%AA%E7%A9%BA)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（國際）'
    },
    {
      url: 'https://news.google.com/rss/search?q=(%E8%81%AF%E5%90%88%E5%9C%8B+OR+NASA+OR+%E6%AD%90%E7%9B%9F+OR+%E8%8B%B1%E5%9C%8B+OR+%E6%97%A5%E6%9C%AC+OR+%E6%BE%B3%E6%B4%B2)+(%E7%92%B0%E4%BF%9D+OR+%E7%A7%91%E6%8A%80+OR+%E5%AD%B8%E7%94%9F+OR+%E5%85%92%E7%AB%A5+OR+%E6%B0%A3%E5%80%99+OR+%E9%81%8B%E5%8B%95)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（全球科教）'
    }
  ],
  ai: [
    {
      url: 'https://unwire.hk/feed/',
      fallbackSource: 'UNWIRE.HK'
    },
    {
      url: 'https://technews.tw/feed/',
      fallbackSource: 'TechNews 科技新報'
    },
    {
      url: 'https://news.google.com/rss/search?q=(%E4%BA%BA%E5%B7%A5%E6%99%BA%E8%83%BD+OR+AI+OR+%E7%94%9F%E6%88%90%E5%BC%8FAI+OR+%E6%A9%9F%E6%A2%B0%E4%BA%BA+OR+%E5%A4%A7%E6%A8%A1%E5%9E%8B)+(%E6%95%99%E8%82%B2+OR+%E5%AD%B8%E7%BF%92+OR+%E9%86%AB%E7%99%82+OR+%E5%AE%89%E5%85%A8+OR+%E7%A7%91%E6%8A%80+OR+%E6%A0%A1%E5%9C%92+OR+%E7%94%9F%E6%B4%BB)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（AI 科技）'
    },
    {
      url: 'https://news.google.com/rss/search?q=(AI%E6%95%99%E8%82%B2+OR+AI%E5%AE%89%E5%85%A8+OR+AI%E9%86%AB%E7%99%82+OR+%E4%BA%BA%E5%BD%A2%E6%A9%9F%E6%A2%B0%E4%BA%BA+OR+%E7%B6%A0%E8%89%B2AI)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（AI 專題）'
    },
    {
      url: 'https://news.google.com/rss/search?q=(%E4%BA%BA%E5%B7%A5%E6%99%BA%E8%83%BD+OR+%E4%BA%BA%E5%B7%A5%E6%99%BA%E6%85%A7)+(%E9%A6%99%E6%B8%AF+OR+%E4%B8%AD%E5%9C%8B+OR+%E8%81%AF%E5%90%88%E5%9C%8B+OR+%E9%9D%92%E5%B0%91%E5%B9%B4)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（全球 AI）'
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
    keywords: ['AI', '人工智能', '人工智慧', '生成式', '機械人', '機器人', 'ChatGPT', 'Gemini', 'Claude', 'OpenAI', 'DeepSeek', 'LLM', '機器學習', '算力', '自動駕駛', '創科', 'STEAM', '數碼', '太空', '航天', '衛星', '晶片', '網安', '社交媒體', '手機', '科技', '演算法', '大模型', '智慧'],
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
      title: '行政長官晤國際奧委會主席，香港首辦國際奧委會協會大會推「體育＋盛事」',
      categoryTag: '身心健康',
      publishedDate: '2026-12-09',
      sourceName: '香港政府新聞網',
      sourceUrl: 'https://www.news.gov.hk/chi/2026/12/20261209/20261209_173708_277.html',
      summary: '行政長官李家超會見來港出席第 28 屆國家及地區奧委會協會全體代表大會的國際奧委會主席考文垂。該大型國際體壇會議首次在香港舉辦，特區政府表示將繼續善用啟德體育園及「M」品牌計劃推動「體育＋盛事」並支援運動員培訓。',
      interviewAngle: '結合香港最新國際體育盛事、啟德體育園基建及體育精神，非常適合連結自身運動與團隊經歷作答。',
      sampleQuestions: [
        '香港首次主辦大型國際奧委會協會會議並推動「體育＋盛事」，對香港和青少年有什麼好處？',
        'Which sport do you enjoy most, and what values has it taught you?'
      ],
      pros: '提升香港國際形象與體壇交流機會，同時鼓勵更多青少年投入運動並帶動旅遊經濟活力。',
      cons: '籌辦大型國際盛事需妥善安排場館交通及人流疏導，亦要兼顧社區日常運動場地使用。',
      myView: '香港能吸引世界級體育組織來港交流令人鼓舞，更重要的是把熱愛運動的風氣帶進校園與社區。',
      actionReflection: '我會每週堅持戶外運動強健體魄，並在班際或校隊比賽中學習尊重對手及團結精神。',
      keywords: ['體育盛事', '啟德體育園', '奧林匹克精神']
    },
    {
      title: '環保署提前達成公屋廚餘回收「一座一桶」，每日廚餘收集量倍增至 400 公噸',
      categoryTag: '環保與氣候',
      publishedDate: '2026-12-02',
      sourceName: '香港政府新聞公報',
      sourceUrl: 'https://www.info.gov.hk/gia/general/202612/02/P2026113000451.htm',
      summary: '環保署於 2026 年 11 月底提前達成全港 223 個公共屋邨共設逾 1,400 個智能廚餘回收桶的「一座一桶」目標，加上「綠在區區」及「綠綠賞」電子積分計劃推動，香港整體每日廚餘收集量由 2021 年約 130 公噸增至 2026 年上半年約 400 公噸。',
      interviewAngle: '香港最新減廢與智慧環保里程碑，考官常看重小六同學能否提出從源頭「惜食減廢」的做法。',
      sampleQuestions: [
        '政府在屋邨增設智能廚餘機後，為什麼我們仍然要先從源頭「減少浪費食物」做起？',
        'How can families and students use smart recycling facilities like GREEN$ to help Hong Kong?'
      ],
      pros: '大大方便市民將廚餘轉廢為能或堆肥，顯著減輕堆填區壓力並提升市民參與環保回收意欲。',
      cons: '智能回收桶需要定期清潔維修避免氣味問題，亦須顧及長者使用電子應用程式時的支援需要。',
      myView: '回收配套愈方便，大家就愈容易養成綠色習慣，但「食幾多、買幾多」的源頭減廢同樣關鍵。',
      actionReflection: '我每次吃飯都會做到「光盤行動」不浪費食物，亦會和家人一起把可回收物帶到「綠在區區」。',
      keywords: ['廚餘回收', '一座一桶', '綠綠賞']
    },
    {
      title: '教育局：不會「一刀切」校園禁手機，重點提升學生資訊素養與 AI 管治',
      categoryTag: '教育與成長',
      publishedDate: '2026-12-02',
      sourceName: '香港文匯報',
      sourceUrl: 'https://www.wenweipo.com/a/202612/03/AP6b1085f5e4b028ec01968b47.html',
      summary: '教育局局長蔡若蓮於立法會回應質詢時強調，不會「一刀切」禁止校園使用手機，指出「禁用不等於自動善用」，政策重點應是提高學生運用手機與 AI 的素養，並依校本情況管理；政府同時審視逾 600 條法例研擬規管 AI 風險及保護兒童。',
      interviewAngle: '直資及官津中學高頻辯論／立場題：「一刀切禁止」vs「培養自律與數碼素養」正反論點清晰。',
      sampleQuestions: [
        '你同意學校不應「一刀切」禁帶手機，而應教導學生自律善用嗎？請說出正反意見。',
        'Why is digital literacy more important than simply banning smartphones for teenagers?'
      ],
      pros: '容許校本彈性處理緊急聯絡及電子學習需要，同時幫助同學在真實數碼環境中練習自律與判斷。',
      cons: '若缺乏清晰課堂管理規則，部分學生仍可能因分心、網上沉迷或不良社交資訊而受影響。',
      myView: '我認同教導我們分辨真假資訊與自我管理比單純禁止更長遠有效，但上課時仍應專心不可私自玩手機。',
      actionReflection: '溫習及上課時我會把手機調至靜音並收進書包，減少對短片與聊天訊息的依賴。',
      keywords: ['資訊素養', '校園手機', 'AI管治']
    },
    {
      title: '教育局「一分鐘拍住上」親子任務挑戰賽接逾 700 份作品，推動正向家長教育與親子協作',
      categoryTag: '身心健康',
      publishedDate: '2026-12-08',
      sourceName: '香港政府新聞公報',
      sourceUrl: 'https://www.info.gov.hk/gia/general/202612/08/P2026120800192.htm',
      summary: '教育局推動正向家長運動舉辦「一分鐘拍住上」親子任務挑戰賽，鼓勵學生與家長合作完成一分鐘趣味任務，幼稚園及中小學三組共收到逾 700 份參賽作品，並於 12 月 8 日至 18 日展開網上「最具人氣獎」公眾投票。',
      interviewAngle: '最貼近親子關係與抗逆力的新聞！面試官常問「遇困難時如何與家人溝通協作」。',
      sampleQuestions: [
        '如果請你和父母合作拍攝一分鐘「親子挑戰」，你會設計什麼任務？你們平日怎樣分工合作？',
        'How does doing small activities together with parents help you handle school stress?'
      ],
      pros: '鼓勵家長與子女放下學業分數壓力，在輕鬆合作中培養默契、創意與正向家庭溝通氛圍。',
      cons: '現代家庭工作與補習時間緊湊，部分親子往往難以每天抽出共同相處與傾談的空檔。',
      myView: '升中預備不只是學生一個人的事，父母一句鼓勵與一起完成的小任務能令我們更有信心。',
      actionReflection: '我會每天晚上抽 15 分鐘與爸媽分享當天校園見聞，遇到擔心時主動傾訴而非獨自承受。',
      keywords: ['正向家長教育', '親子協作', '情緒支援']
    },
    {
      title: '香港首位載荷專家黎家盈隨神舟二十三號平安返地，教育局與師生共同見證',
      categoryTag: '教育與成長',
      publishedDate: '2026-11-30',
      sourceName: '香港政府新聞公報',
      sourceUrl: 'https://www.info.gov.hk/gia/general/202611/30/P2026113000269.htm',
      summary: '香港首位國家載荷專家黎家盈博士於空間站駐留 189 天後，在 2026 年 11 月 30 日乘神舟二十三號返回艙平安着陸，並以廣東話勉勵港澳青年「抬頭追夢、埋頭努力」。教育局局長蔡若蓮與師生一同見證歷史時刻，鼓勵學校乘勢推廣航天與創科教育。',
      interviewAngle: '2026 年底香港最振奮人心的科普教育新聞，適合談香港青年夢想、堅毅精神與 STEAM 學習。',
      sampleQuestions: [
        '黎家盈博士成為首位香港載荷專家順利完成太空任務，對你訂立個人學習目標有什麼啟發？',
        'What qualities did Hong Kong’s first payload specialist show during her space mission?'
      ],
      pros: '讓香港學生看見本地科研人才也可參與國家頂尖航天任務，大大提升對科學、數學與工程的興趣。',
      cons: '科研與航天訓練道路漫長且挑戰極大，需要長年累積紮實學科基礎與強大心理抗壓能力。',
      myView: '「抬頭追夢、埋頭努力」提醒我們夢想不能只靠空想，更要靠每天踏實學習與永不放棄的堅持。',
      actionReflection: '我會在科學及數學課保持好奇心多提問，遇到難題時不輕易退縮，逐步打好創科基礎。',
      keywords: ['黎家盈', '航天教育', '抬頭追夢']
    },
    {
      title: '香港公共圖書館嘉許「兒童及青少年閱讀計劃」，逾六千學童參與享開卷之樂',
      categoryTag: '社區與文化',
      publishedDate: '2026-11-21',
      sourceName: '香港政府新聞公報',
      sourceUrl: 'https://www.info.gov.hk/gia/general/202611/21/P2026112000279.htm',
      summary: '康文署香港公共圖書館於 2026 年 11 月 21 日舉行儀式，表揚逾六千名參與「兒童及青少年閱讀計劃」的會員，並頒發「閱讀超新星」及「樂讀小菁英」獎項，鼓勵學生透過實體閱讀報告與親子共讀培養終身閱讀習慣。',
      interviewAngle: '可完美銜接升中面試必問的「閱讀習慣／好書分享」，展現重視深度思考與文字品味。',
      sampleQuestions: [
        '在手機短片流行的時代，為什麼我們依然需要保持閱讀長篇文章與實體書的習慣？',
        'How does reading regularly help you prepare for secondary school life?'
      ],
      pros: '培養專注力、同理心與寫作表達能力，並透過圖書館活動促進親子共讀與同輩交流。',
      cons: '課外活動繁忙或電子娛樂吸引，常令不少同學難以抽出固定靜心閱讀的時間。',
      myView: '短片只能提供零碎刺激，只有完整閱讀一本書才能讓我們靜下來與作者深度對話、思考人生。',
      actionReflection: '我會在書包放一本課外書，利用乘車或睡前 20 分鐘閱讀，並與父母分享最有感觸的情節。',
      keywords: ['親子共讀', '閱讀計劃', '專注力']
    },
    {
      title: '教育局擬設專責小組優化課本政策與檢討電子課本，落實「慎選慎用」紓緩家長壓力',
      categoryTag: '教育與成長',
      publishedDate: '2026-12-09',
      sourceName: '香港政府新聞公報',
      sourceUrl: 'https://www.info.gov.hk/gia/general/202612/09/P2026120900493.htm',
      summary: '教育局在立法會表示將成立專責小組探討優化課本政策，包括研究規範書單格式、避免學校選用無意義機械式操練作業、鼓勵提供二手書支援及檢討電子課本推行情況，藉「慎選慎用」原則紓緩家長購書經濟負擔。',
      interviewAngle: '切中學生每天接觸的「實體課本 vs 電子課本」與「減少機械操練」升中面試熱門辯題。',
      sampleQuestions: [
        '相比傳統紙本書與大量補充作業，你更喜歡「電子課本」還是「實體課本」？為什麼？',
        'How can schools make homework more meaningful instead of relying on repetitive drilling?'
      ],
      pros: '規範書單與鼓勵循環使用課本可減輕家庭開支，同時減少無謂操練讓學生有空間思考探索。',
      cons: '全面推行電子課本需考慮長時間看屏幕的護眼問題，以及基層學童家中的裝置與網絡配套。',
      myView: '學習重質不重量，不論用實體書還是電子課本，真正令我們進步的是理解背後原理與多角度思考。',
      actionReflection: '我會好好愛惜自己的課本保持整潔，學年結束後捐出或交給師弟妹循環再用。',
      keywords: ['電子課本', '慎選慎用', '減輕負擔']
    },
    {
      title: '香港代表團於世界技能大賽奪佳績，行政長官勉勵青年「職學聯通、多元發展」',
      categoryTag: '社區與文化',
      publishedDate: '2026-11-23',
      sourceName: '香港政府新聞網',
      sourceUrl: 'https://www.news.gov.hk/chi/2026/11/20261123/20261123_173716_452.html',
      summary: '行政長官李家超會見世界技能大賽香港代表團，讚揚年輕選手在軌道車輛技術、焊接等多個項目奪得獎牌與優異獎章。政府指出正貫徹「職學聯通、多元發展」策略，為不同興趣與能力的學生提供多元成才階梯。',
      interviewAngle: '打破「只有考高分才有出路」刻板印象的好例子，適合回答「成功定義／個人長處」面試題。',
      sampleQuestions: [
        '除了傳統學術成績外，香港年輕人在軌道維修、技能工藝比賽為港爭光，給你什麼啟發？',
        'Everyone has different talents. How do you plan to develop your own strengths in secondary school?'
      ],
      pros: '肯定專業技術與實務工藝價值，讓擁有動手能力與不同志向的學生也能發揮所長、貢獻社會。',
      cons: '部分家長和社會觀念仍過度偏重傳統名校學術路線，對職業專才教育認識仍然不足。',
      myView: '「行行出狀元」，只要對自己感興趣的專業全情投入並精益求精，任何領域都能發光發亮。',
      actionReflection: '升中後除了主科學習，我亦會珍惜設計與科技、視覺藝術或創意學會等實踐機會。',
      keywords: ['世界技能大賽', '多元出路', '工匠精神']
    },
    {
      title: '海洋公園聯同中大修復香港珊瑚群落並推學生工作坊，逾百萬人次參觀助海洋保育',
      categoryTag: '環保與氣候',
      publishedDate: '2026-11-15',
      sourceName: '香港政府新聞網',
      sourceUrl: 'https://www.news.gov.hk/chi/2026/11/20261113/20261113_155519_467.html',
      summary: '在環境及自然保育基金資助下，中大收集香港水域珊瑚碎塊並由海洋公園悉心培育後重新移植回香港南部水域重建珊瑚群落；相關珊瑚展覽已吸引逾 100 萬人次參觀，學生工作坊亦已有過百名學生親身學習架設養殖缸及保育海洋生態。',
      interviewAngle: '非常亮眼的香港本地生態保育例子！比起空泛談環保，提及「中大與海洋公園修復本地珊瑚」極具說服力。',
      sampleQuestions: [
        '原來香港水域也有美麗的珊瑚群落，你認為怎樣兼顧水上活動旅遊發展與保護海洋生態？',
        'Why is restoring coral reefs important for marine life and coastal cities like Hong Kong?'
      ],
      pros: '運用本地大學科研與保育設施修復受損珊瑚生態，同時透過學生工作坊把環保知識帶進小學課堂。',
      cons: '氣候暖化令海水溫度上升容易導致珊瑚白化，市民進行郊遊與水上活動時亦可能無意傷及珊瑚。',
      myView: '原來香港自己就有珍貴的海洋生態值得守護，科學研究加上公眾教育能為大自然帶來新希望。',
      actionReflection: '到海灘或郊區遊玩時我會帶走所有垃圾、不觸碰海洋生物，並選用對珊瑚友善的防曬用品。',
      keywords: ['珊瑚修復', '海洋保育', '環境基金']
    }
  ],
  china: [
    {
      title: '「中餐」成功列入聯合國教科文組織非物質文化遺產，中國非遺總數達 46 項',
      categoryTag: '社區與文化',
      publishedDate: '2026-12-01',
      sourceName: '新華網',
      sourceUrl: 'https://www.news.cn/politics/20261201/40ab98badc09459998088fc9971b1bee/c.html',
      summary: '2026 年 12 月 1 日於福建廈門舉行的聯合國教科文組織非遺政府間委員會第 21 屆常會上，中國申報的「中餐——中國人關於食物烹飪及享用的知識和實踐」歷經 18 年成功列入人類非物質文化遺產代表作名錄，涵蓋廣東、四川等多地烹飪技藝與共餐文化。',
      interviewAngle: '新鮮出爐的文化熱題！從日常飲食切入「非遺保護、敬老禮儀與中華文化走向世界」。',
      sampleQuestions: [
        '「中餐」不只講求味道，更包含什麼傳統智慧與家庭文化，值得列入世界非遺？',
        'If you could introduce one traditional Chinese or Cantonese dish to foreign friends, what would you choose?'
      ],
      pros: '讓世界各地更深入了解中華飲食背後的順應時節、共享團圓與烹飪工藝，促進跨文化交流與傳承。',
      cons: '快餐文化普及下，不少年輕人缺乏動手煮食或認識傳統食材與飲食禮儀的機會。',
      myView: '「民以食為天」，中餐入遺提醒我們珍惜一家人圍坐吃飯的溫暖時光及師傅傳承的匠心技藝。',
      actionReflection: '這個週末我想和爸爸媽媽一起學煮一道家常菜，同時多了解香港本土點心與節慶飲食故事。',
      keywords: ['中餐申遺', '非遺文化', '飲食傳承']
    },
    {
      title: '第十屆大灣區青少年體育文化嘉年華啟動，逾六千粵港澳少年「體育＋環保＋科技」交流',
      categoryTag: '身心健康',
      publishedDate: '2026-12-07',
      sourceName: '央廣網',
      sourceUrl: 'https://www.cnr.cn/gd/meiliguangdong/20261207/t20261207_527896470.shtml',
      summary: '第十屆大灣區青少年體育文化嘉年華於 2026 年 12 月初在深圳鹽田生物圈三號碳中和園區舉行，吸引逾 6,000 名粵港澳青少年參與，活動結合攀岩、匹克球、AI 體育互動、低碳環保科普與長幼懷舊運動同行，奧運冠軍與少年代表共同發出體育發展倡議。',
      interviewAngle: '融合大灣區青少年交流、體育強身、碳中和園區與長幼同樂，內容豐富又極貼合小六生。',
      sampleQuestions: [
        '透過體育嘉年華讓粵港澳三地青少年同場切磋並體驗環保科技，有什麼特別意義？',
        'What can young people from Hong Kong and the Greater Bay Area learn from each other through sports?'
      ],
      pros: '以運動促進三地青年建立友誼，同時將低碳環保與科技互動融入趣味體驗，做到「身上有汗、眼裡有光」。',
      cons: '跨城大型活動需妥善安排交通接駁與安全保障，並確保日常校園體育課時同樣充足。',
      myView: '體育是最好的共同語言，透過汗水與互相鼓勵，不同城市的同學能迅速成為並肩成長的朋友。',
      actionReflection: '面對升中學習挑戰，我會每天抽空跑步或打球減壓，亦期待參與大灣區學校交流團增廣見聞。',
      keywords: ['大灣區交流', '青少年體育', '低碳科技']
    },
    {
      title: '中國航展：中國商飛簽署 250 架國產 C919、C909 客機訂單，高原型客機受矚目',
      categoryTag: '科技與AI',
      publishedDate: '2026-12-07',
      sourceName: 'Now 新聞',
      sourceUrl: 'https://news.now.com/home/international/player?newsId=672338',
      summary: '中國商飛在 2026 年 12 月初舉行的中國國際航空航天博覽會簽署合共 250 架國產 C919 及 C909 客機訂單，其中專為高原機場研發的 C919 高原型客機首架機從上海展開新里程並獲多家航空公司訂購，展現國產大型客機與支線客機的研發製造實力。',
      interviewAngle: '國產大飛機 C919 已成為香港市民熟悉的大灣區與內地航線主角，可連結工程夢想與自主創新精神。',
      sampleQuestions: [
        '國產客機 C919 獲得大量訂單並發展出適合高海拔起降的高原型號，背後需要什麼科研精神？',
        'What inspires you most about the development of home-grown passenger aircraft like the C919?'
      ],
      pros: '體現自主研發高端製造業的突破，讓高海拔偏遠地區交通更便利，同時帶動航空材料與工程人才培訓。',
      cons: '大型民航客機研發投資龐大、安全認證嚴格，要在國際市場贏得長久信任仍須持續累積飛行表現。',
      myView: '每一架客機能安全飛上高原藍天，背後都凝聚無數工程師多年反覆測試與精益求精的心血。',
      actionReflection: '做科學小實驗或模型時，即使第一次失敗我也不會氣餒，會記錄數據找出原因再嘗試改良。',
      keywords: ['國產客機C919', '中國航展', '自主創新']
    },
    {
      title: '神舟二十四號發射升空進駐天宮，中國空間站首次迎來外籍航天員合作飛行',
      categoryTag: '科技與AI',
      publishedDate: '2026-11-25',
      sourceName: '香港01',
      sourceUrl: 'https://www.hk01.com/%E5%8D%B3%E6%99%82%E4%B8%AD%E5%9C%8B/60414860/%E7%A5%9E%E8%88%9F%E5%BB%BF%E5%9B%9B%E8%99%9F%E9%80%B2%E9%A7%90%E5%A4%A9%E5%AE%AE%E5%85%A8%E5%93%A1%E7%86%B1%E6%83%85%E6%93%81%E6%8A%B1-%E5%BC%B5%E5%BF%97%E9%81%A0%E6%8B%89%E6%89%8B%E5%8A%A9%E5%B7%B4%E7%B1%8D%E8%88%AA%E5%A4%A9%E5%93%A1%E9%80%B2%E8%89%99',
      summary: '2026 年 11 月 25 日，神舟二十四號載人飛船發射並順利對接「天宮」空間站，與神舟二十三號乘組完成太空會師。除中國航天員外，巴基斯坦航天員齊尚·阿里亦首次進入中國空間站開展國際科學實驗，實現中外航天員在軌合作。',
      interviewAngle: '可從「太空農業、國際科研合作、開放共享」角度回應國家航天成就題，展現國際視野。',
      sampleQuestions: [
        '中國空間站首次迎來外籍航天員一起進行實驗，這件事怎樣體現國際合作的重要性？',
        'Why do countries need to cooperate in space science instead of working completely alone?'
      ],
      pros: '匯聚不同國家科學家的智慧進行微重力及太空農業研究，推動和平利用太空並共享科研成果。',
      cons: '多國協作對語言溝通、操作標準統一及極高精度的安全測試都提出更嚴格要求。',
      myView: '宇宙探索屬於全人類，開放合作的太空站不僅提升科研速度，也增進各國之間的互信與友誼。',
      actionReflection: '我會努力學好兩文三語與數理知識，將來無論從事什麼專業都希望能跟世界各地的人合作交流。',
      keywords: ['神舟二十四號', '太空合作', '天宮空間站']
    },
    {
      title: '粵港澳共享充電寶實現「通借通還」，5 品牌共逾萬台設備跨境互通便民出行',
      categoryTag: '社區與文化',
      publishedDate: '2026-12-07',
      sourceName: 'Now 新聞',
      sourceUrl: 'https://news.now.com/home/international/player?newsId=672324',
      summary: '為配合港澳居民北上消費及大灣區居民跨境出行需要，2026 年 12 月起粵港澳推出共享充電寶「通借通還」服務，5 個主要品牌共逾萬台設備實現港澳與內地城市跨區借用與歸還，解決以往過關後無法異地還機的不便。',
      interviewAngle: '非常生活化的「大灣區一小時生活圈」例子，小六生常親身經歷北上旅遊，言之有物。',
      sampleQuestions: [
        '粵港澳推行共享充電寶「通借通還」等跨境便民措施，如何體現大灣區融合對市民生活的好處？',
        'How does sharing services across cities make travel more convenient and eco-friendly?'
      ],
      pros: '免除旅客因忘記歸還而額外扣費的困擾，亦透過共享減少每人重複購買即棄或閒置電池的浪費。',
      cons: '跨境結算匯率、不同地區私隱條例及設備維修調度均須各地平台建立統一規範。',
      myView: '真正令市民感受到大灣區融合成效的，往往就是這些貼心解決日常出行小麻煩的創新服務。',
      actionReflection: '外出前我會自備充足電量減少即興借用，並愛惜公共共享設施做到按時歸還。',
      keywords: ['大灣區融合', '通借通還', '共享經濟']
    },
    {
      title: '內地高等教育展在港舉行，169 間內地高校招收香港中學生拓寬多元升學選擇',
      categoryTag: '教育與成長',
      publishedDate: '2026-12-05',
      sourceName: 'Now 新聞',
      sourceUrl: 'https://news.now.com/home/local/player?newsId=672137',
      summary: '2027/28 學年內地高等教育展於 2026 年 12 月初在灣仔會展舉行，逾 160 間內地高等院校現場介紹學科與收生資訊。教育局指出參與招收香港文憑試學生的內地高校已增至 169 間，涵蓋創科、工程、中醫藥及文商等多元化出路。',
      interviewAngle: '從小六升中一路延伸到長遠升學規劃，幫助同學展現對未來學習方向的宏觀認知。',
      sampleQuestions: [
        '現在香港中學生畢業後有本地大學、內地高校及海外升學等多元路徑，你未來希望探索什麼範疇？',
        'What should a secondary student do early to prepare for broader study opportunities in the future?'
      ],
      pros: '為香港學生提供更多頂尖學科與實習平台選擇，亦加深兩地青年在學術與文化上的互相了解。',
      cons: '到不同城市升學需面對語言文化適應、專業資格跨境銜接及離家獨立生活等挑戰。',
      myView: '無論將來在香港、內地或海外升學，中學時期最重要是保持開放心胸並培養獨立自理能力。',
      actionReflection: '由現在小六準備升中開始，我會學好普通話、英語與粵語「兩文三語」，為未來拓闊選擇。',
      keywords: ['多元升學', '兩文三語', '教育交流']
    },
    {
      title: '深圳舉辦 2026 年 APEC 領導人會議，以純電交通與 100% 綠電展現低碳城市轉型',
      categoryTag: '環保與氣候',
      publishedDate: '2026-11-20',
      sourceName: '香港01',
      sourceUrl: 'https://www.hk01.com/%E5%8D%B3%E6%99%82%E4%B8%AD%E5%9C%8B/60413156/apec%E6%B7%B1%E5%9C%B3%E7%9B%B4%E6%93%8A-%E4%B8%80%E7%89%87%E7%9C%8B%E6%B8%85-%E4%B8%AD%E7%BE%8E%E4%BF%84%E5%85%83%E9%A6%96%E6%AD%B7%E5%8F%B2%E6%80%A7%E5%90%8C%E6%A1%86%E9%87%8B%E6%94%BE%E4%BB%80%E9%BA%BC%E8%A8%8A%E8%99%9F',
      summary: '2026 年 11 月中旬亞太經合組織（APEC）領導人非正式會議在鄰近香港的深圳順利舉行，各國代表團聚焦創新與綠色低碳轉型；深圳在會場實現 100% 綠色電力供應與成熟純電動車接駁網絡，成為國際低碳城市轉型的展示窗口。',
      interviewAngle: '結合鄰城深圳最新國際會議、大灣區定位及「綠色低碳轉型」的極佳升中材料。',
      sampleQuestions: [
        '深圳舉辦大型國際會議期間展示純電動交通與 100% 綠電，對香港推動環保城市有什麼借鏡？',
        'How can Hong Kong and Shenzhen work together to build a greener Greater Bay Area?'
      ],
      pros: '向亞太各經濟體展示綠色科技與零碳公共運輸可行方案，同時促進區域經貿與環保合作。',
      cons: '電動車大規模普及後，電池充電網絡負荷與退役電池循環回收亦成為未來環保新課題。',
      myView: '深港只是一河之隔，兩地在綠色能源與創科上互相合作學習，可讓大灣區空氣更清新宜居。',
      actionReflection: '我平日出門會優先乘搭港鐵、巴士等集體運輸工具，支持低碳出行。',
      keywords: ['深圳APEC', '綠色低碳', '純電交通']
    },
    {
      title: '澳門出生大熊貓雙胞胎「健健」「康康」抵成都繁育基地，展開自然適應新旅程',
      categoryTag: '環保與氣候',
      publishedDate: '2026-11-09',
      sourceName: 'Now 新聞',
      sourceUrl: 'https://news.now.com/home/international/player?newsId=668905',
      summary: '首對在澳門出生、現年 10 歲的大熊貓雙胞胎「健健」及「康康」，於 2026 年 11 月乘專機抵達四川成都大熊貓繁育研究基地並入住優化升級的「星雲館」，在更廣闊的自然環境中學習適應技能及參與後續保育工作。',
      interviewAngle: '港澳同學最喜愛的大熊貓題材！可自然引申至生態保育、生命成長及迎接升中「新環境適應」。',
      sampleQuestions: [
        '大熊貓雙胞胎從從小生活的澳門前往四川新家園適應自然環境，這跟我們即將升中面臨轉變有什麼相似之處？',
        'Why do pandas need carefully protected natural habitats even when they are born in zoos?'
      ],
      pros: '協助成年大熊貓回歸更接近原生態的族群與研究環境，延續大熊貓繁育與生物多樣性保護。',
      cons: '跨地遷移對動物的環境適應、飲食過渡及防疫隔離均需極細緻的獸醫照護團隊跟進。',
      myView: '保育國寶不只是讓大家參觀打卡，更重要的是尊重牠們成長需要與保護野生棲息環境。',
      actionReflection: '面對升中新環境我也會像「健健」「康康」一樣勇敢適應，多主動認識新老師和新朋友。',
      keywords: ['大熊貓保育', '生物多樣性', '環境適應']
    },
    {
      title: '2026 年聯合國中國青少年環境大會在港舉行，逾二百名內地及港澳青年共話生態文明',
      categoryTag: '環保與氣候',
      publishedDate: '2026-10-28',
      sourceName: '新華網',
      sourceUrl: 'https://www.news.cn/20261028/61dae2014f564a8bb1e2f452a3958d12/c.html',
      summary: '2026 年 10 月 28 日，聯合國中國青少年環境大會在香港舉行，逾 200 名內地與港澳青少年代表交流環保實踐成果，包括香港中學生利用珍珠蚌濾水淨化實驗，以及用廢棄漁網膠樽再造文具與生活用品等創意項目。',
      interviewAngle: '專為青少年而設的環保大會實例，學生可引用「珍珠蚌濾水」或「海洋垃圾再造」作面試例子。',
      sampleQuestions: [
        '在會議上同學利用廢棄漁網或自然生物來改善環境，這些小學生和中學生的創意給你什麼靈感？',
        'How can Hong Kong students turn environmental ideas into real school projects?'
      ],
      pros: '讓三地青少年彼此交流環保科技點子，並證明學生年紀雖小也能透過科學實驗推動生態保育。',
      cons: '展覽項目要長期在社區推廣應用，還需要學校、家長和環保部門提供後續資源配合。',
      myView: '環保不只是口號，只要肯動腦筋結合科學知識，廢棄膠樽與舊布料都可以重獲新生。',
      actionReflection: '我會在學校環保活動嘗試舊物改造（Upcycling），例如用廢紙盒製作桌面收納架。',
      keywords: ['青少年環境大會', '轉廢為寶', '生態文明']
    }
  ],
  world: [
    {
      title: '英國宣布 2027 年 5 月起禁 16 歲以下兒童用社交媒體，全球青少年網管成熱議',
      categoryTag: '教育與成長',
      publishedDate: '2026-12-08',
      sourceName: '香港01',
      sourceUrl: 'https://www.hk01.com/%E5%8D%B3%E6%99%82%E5%9C%8B%E9%9A%9B/60419360/%E8%8B%B1%E5%9C%8B%E7%A6%8116%E6%AD%B2%E4%BB%A5%E4%B8%8B%E5%85%92%E7%AB%A5%E7%94%A8%E7%A4%BE%E4%BA%A4%E5%AA%92%E9%AB%94-2027-5-26%E7%94%9F%E6%95%88',
      summary: '繼澳洲推行未成年人社媒禁令後，英國最新宣布將於 2027 年 5 月起禁止 16 歲以下青少年使用主流社交媒體，以減低網絡欺凌與心理健康風險；不過近期美國大學研究亦指出部分澳洲青少年會設法繞過限制，引發全球對「封禁還是疏導」的熱議。',
      interviewAngle: '2026 年底全球最火熱的青少年教育辯題，結合「英國立法」與「實際執行難度」思考更具深度。',
      sampleQuestions: [
        '澳洲和英國先後立法限制 16 歲以下人士使用社交媒體，但研究發現仍有不少人繞過限制，你認為香港應該立法禁止還是加強教育？',
        'Do you agree with banning social media for children under 16? Why or why not?'
      ],
      pros: '清晰劃出保護未成年人的法律底線，促請科企承擔把關責任，減少有害演算法對青少年的傷害。',
      cons: '嚴格年齡認證可能涉及私隱爭議，部分青少年亦可能轉往較難監管的私密平台或使用假帳號。',
      myView: '我認為平台嚴格把關與學校家庭的數碼素養教育必須雙管齊下，單靠禁令難以解決所有問題。',
      actionReflection: '我會培養運動、音樂與實體閱讀等興趣，不把社交媒體的按讚數字當成衡量自己的標準。',
      keywords: ['社交媒體禁令', '網絡安全', '青少年健康']
    },
    {
      title: 'NASA 羅曼太空望遠鏡首批影像公開，視野比哈勃大逾百倍並邀全球民眾免費「認領」像素',
      categoryTag: '科技與AI',
      publishedDate: '2026-12-08',
      sourceName: 'Now 新聞',
      sourceUrl: 'https://news.now.com/home/international/player?newsId=672447',
      summary: '美國太空總署於 2026 年 12 月初公布 8 月升空的「羅曼太空望遠鏡」首批 7 張宇宙深空影像，其全景視野比哈勃太空望遠鏡大逾 100 倍，協助探測暗物質與系外行星；太空總署同時邀請全球民眾免費在網上申請「認領」其中一個像素與獲取證書。',
      interviewAngle: '結合天文科普與公民科學參與！考官喜歡看到學生對宇宙奧秘的好奇心與科學探究熱誠。',
      sampleQuestions: [
        'NASA 公開全新太空望遠鏡照片並讓全球小朋友免費「認領像素」，你認為這對普及科學教育有什麼作用？',
        'If you could explore one mystery in outer space, what would you like scientists to discover next?'
      ],
      pros: '讓天文科學不再高高在上，透過互動活動激發全球兒童與青少年對宇宙探索的想像力。',
      cons: '大型太空望遠鏡造價高達數百億港元且受限於發射與太空微調風險，公眾也常討論資源分配問題。',
      myView: '認識宇宙能讓我們明白地球環境是多麼珍貴獨特，從而更懂得珍惜眼前的家園。',
      actionReflection: '我期待參觀香港太空館或參與學校天文學會觀星活動，多閱讀科學雜誌拓展眼界。',
      keywords: ['羅曼望遠鏡', '公民科學', '宇宙探索']
    },
    {
      title: '世界氣象組織警告破紀錄厄爾尼諾將持續至 2027 年，全球加強極端天氣防災',
      categoryTag: '環保與氣候',
      publishedDate: '2026-12-03',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/12/1143300',
      summary: '世界氣象組織於 2026 年 12 月 3 日發布最新通報指，2026/2027 年厄爾尼諾現象成為 1950 年現代氣象紀錄以來最強的一次，於 12 月至翌年 1 月達峰值，料加劇全球極端高溫、乾旱與暴雨洪災，可能令全球額外 4,900 萬人面臨糧食安全風險。',
      interviewAngle: '最即時的全球氣候危機新聞，把「氣候變化、節約能源與珍惜糧食」三大升中主題一次串連。',
      sampleQuestions: [
        '厄爾尼諾加劇全球極端天氣並影響糧食供應，我們在香港日常生活中可以怎樣減少碳排放與惜食？',
        'How does extreme weather around the world affect food supply and our daily lives?'
      ],
      pros: '氣象機構提前發出準確科學預警，有助各國政府及救援機構提早儲備食水、防洪及援助脆弱地區。',
      cons: '極端天氣頻發令農作物失收、能源負擔增加，貧窮與小島嶼地區承受的衝擊尤為嚴重。',
      myView: '氣候變化不再只是遙遠科學數據，而是提醒每一個人節約能源與珍惜糧食的警鐘。',
      actionReflection: '在炎熱天氣下我會保持冷氣於環保溫度，並時刻珍惜餐桌上每一粒飯，減少食物浪費。',
      keywords: ['厄爾尼諾', '極端天氣', '惜食減碳']
    },
    {
      title: '世衛《2026年世界瘧疾報告》：25 國推廣疫苗拯救童命，惟極端天氣與抗藥性成挑戰',
      categoryTag: '身心健康',
      publishedDate: '2026-12-09',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/12/1143334',
      summary: '世界衞生組織於 2026 年 12 月 9 日發表《2026 年世界瘧疾報告》指出，自 2000 年來全球已有 13 國消除瘧疾，現有 25 國正推廣瘧疾疫苗及新型蚊帳；然而全球資金僅足需求約 38%，加上極端氣候擴大蚊蟲分布與藥物抗藥性，令五歲以下兒童防病仍面臨考驗。',
      interviewAngle: '展現國際人道關懷與世界衛生視野，反思科技醫藥進步與全球醫療資源分配不均。',
      sampleQuestions: [
        '氣候變化與極端天氣竟然也令蚊蟲傳染病擴散更快，這怎樣提醒我們全球環境與人類健康息息相關？',
        'Why is it important for richer countries to help provide vaccines and medical support to poorer regions?'
      ],
      pros: '疫苗與快速診斷工具普及已挽救數以百萬計兒童生命，證實國際科研及衛生協作能帶來突破。',
      cons: '衛生資金缺口大及蚊蟲抗藥性上升，令最依賴戶外維生的發展中地區兒童承受最大風險。',
      myView: '健康與生命不應受出生地區限制，發達地區支援疫苗與科學防病正體現世界公民互助精神。',
      actionReflection: '雨季來臨我會配合家居清理積水防蚊，並珍惜香港完善的醫療與防疫環境。',
      keywords: ['全球健康', '疫苗普及', '氣候與健康']
    },
    {
      title: '聯合國首份《全球電池監測報告》：全球電池投放量較 2010 年增 2.3 倍，廢電池回收受關注',
      categoryTag: '環保與氣候',
      publishedDate: '2026-12-05',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/12/1143313',
      summary: '聯合國訓練研究所於 2026 年 12 月初發布首份《全球電池監測報告》指出，隨著電動車、再生能源儲能與數碼裝置普及，全球市場投放的電池總量已達到 2,580 萬噸，為 2010 年的 2.3 倍，各國亟須加強電池回收與循環再造監管。',
      interviewAngle: '極具批判思考深度的綠色新聞：「電動車與數碼科技」雖減碳，但廢舊電池處理必須同步規劃！',
      sampleQuestions: [
        '越來越多電動車、手機和遊戲機都需要電池，如果廢電池回收處理不當會造成什麼問題？',
        'Why do we need strict recycling systems as electric cars and rechargeable devices become more popular?'
      ],
      pros: '電池儲能技術是減少依賴化石燃料的重要關鍵，完善回收制度亦能循環提取稀有金屬減少開採。',
      cons: '若廢棄電池隨意當作一般垃圾棄置，其中重金屬污染土壤水源並增加火警安全風險。',
      myView: '綠色轉型不只要在「使用時減碳」，更要從設計到回收為每一粒電池安排安全歸宿。',
      actionReflection: '家中用完的舊手機、充電電池或鈕扣電池，我會提醒家人投入屋苑或社區指定電池回收箱。',
      keywords: ['電池回收', '循環經濟', '永續科技']
    },
    {
      title: '世衛報告：全球麻疹死亡數降至歷史新低，但逾 2,900 萬兒童疫苗接種缺口敲響警鐘',
      categoryTag: '身心健康',
      publishedDate: '2026-11-27',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/11/1143274',
      summary: '世界衞生組織於 2026 年 11 月 27 日發布最新監測報告指，全球麻疹死亡人數已大幅下降至歷史新低，已有 95 個國家消除或維持消除狀態；不過 2025 年全球仍有逾 2,900 萬名兒童未足量接種兩劑疫苗，多個地區覆蓋率差異仍引致零星爆發。',
      interviewAngle: '探討科學實證、社區群體保護（「保護自己同時保護弱小嬰兒」）的公民責任題。',
      sampleQuestions: [
        '為什麼即使在衛生條件優良的地區，保持足夠高的兒童疫苗接種率依然很重要？',
        'How does getting vaccinated protect not only ourselves, but also younger children around us?'
      ],
      pros: '長期穩定的疫苗接種計劃成功讓數千萬兒童免於致命或致殘傳染病威脅，見證公共衛生價值。',
      cons: '戰亂地區醫療設施受阻以及網上失實醫療流言，令部分父母對接種疫苗產生猶豫。',
      myView: '面對醫療資訊我會信任醫生與權威衛生機構數據，保護好自己健康也是保護身邊脆弱人群。',
      actionReflection: '我會學習查證衛生資訊來源真偽，不輕信或轉發沒有科學根據的網絡健康傳言。',
      keywords: ['公共衛生', '兒童疫苗', '群體保護']
    },
    {
      title: '聯合國教科文組織：全球學前教育普及停滯，每投入 1 美元長遠可獲近 4 美元社會回報',
      categoryTag: '教育與成長',
      publishedDate: '2026-11-20',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/11/1143239',
      summary: '聯合國教科文組織聯同兒基會等機構於 2026 年 11 月 20 日發表全球報告指，全球進入小學的兒童僅約 59% 曾接受至少一年學前教育，各國需培訓更多幼師；研究指出每在優質早期教育投入 1 美元，長遠至 2035 年可帶來近 4 美元的經濟與社會回報。',
      interviewAngle: '適合討論「教育公平」與「為什麼打好基礎學習及自理能力對成長非常重要」。',
      sampleQuestions: [
        '聯合國報告指如果小朋友在成長初期獲得良好教育與照顧，長遠對整個社會都會有很大回報，為什麼？',
        'Why is equal access to education important for children everywhere in the world?'
      ],
      pros: '及早支援幼兒與弱勢家庭兒童學習，能收窄入學差距，長遠減少貧窮並培養社會人才。',
      cons: '不少低收入地區教師培訓不足、教育經費短缺，導致城鄉與國與國之間的教育機會仍然懸殊。',
      myView: '教育是最值得投資的「希望工程」，每個小朋友都應該有公平學習探索世界、發揮潛能的機會。',
      actionReflection: '我珍惜自己現在擁有的學習資源與師長指導，亦會把看過的舊圖書捐給有需要的小朋友。',
      keywords: ['教育公平', '全人發展', '聯合國教科文']
    },
    {
      title: '聯合國報告：全球 136 國已建立多災種早期預警系統，覆蓋率達七成創歷史新高',
      categoryTag: '社區與文化',
      publishedDate: '2026-11-11',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/11/1143181',
      summary: '聯合國減少災害風險辦公室與世界氣象組織於 2026 年 11 月 11 日發布報告指出，全球已有 136 個國家建立多災種早期預警系統，覆蓋率達 70% 創歷史新高；數據顯示具備全面預警系統的國家，其災害相關死亡人數低逾六倍，但脆弱小島國仍存在缺口。',
      interviewAngle: '從防災科技看國際人道關懷與全球合作，亦可連結香港天文台惡劣天氣預警機制。',
      sampleQuestions: [
        '為什麼提前幾小時甚至幾天的天氣預警系統，可以大幅拯救生命？我們香港同學應如何配合防災？',
        'Why is it important for developed countries to help poorer nations build disaster warning systems?'
      ],
      pros: '讓政府與市民有時間在颱風、洪水或地震海嘯來臨前疏散避險，大幅減低人命傷亡與經濟損失。',
      cons: '部分最不發達國家與偏遠小島欠缺氣象雷達及通訊網絡資金，全球抗災資源仍然分佈不均。',
      myView: '科學與國際合作能把自然災害的傷害降到最低，支援脆弱地區建立預警系統是全球共同責任。',
      actionReflection: '當香港天文台發出暴雨或熱帶氣旋警告時，我會嚴格遵守停課與安全指示，不冒險外出。',
      keywords: ['早期預警', '防災減災', '全球合作']
    },
    {
      title: '聯合國生態報告：全球 149 國推進生態系統恢復，修復 2.52 億公頃土地創百萬綠色職位',
      categoryTag: '環保與氣候',
      publishedDate: '2026-10-29',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/10/1143092',
      summary: '聯合國於 2026 年 10 月 29 日公布生態恢復進展報告顯示，全球已有 149 個國家展開森林、濕地及海洋生態修復工程，涵蓋逾 2.52 億公頃土地並創造超過 100 萬個綠色就業崗位，協助生物多樣性逐步復甦。',
      interviewAngle: '正面具希望感的環保新聞！說明「保護環境」與「創造就業及美好生活」可以雙贏。',
      sampleQuestions: [
        '修復森林、紅樹林和濕地除了保護野生動物外，對我們人類的生活有什麼實際好處？',
        'Why do protecting biodiversity and restoring nature matter for our future?'
      ],
      pros: '改善水土保持、減少城市熱島與洪水風險，同時為地球吸收更多二氧化碳並創造綠色新職位。',
      cons: '距離 2030 年全球自然恢復目標仍有資金與土地規劃挑戰，必須停止持續破壞原生森林。',
      myView: '地球是一張緊密相連的生態網，修復大自然其實也是在守護人類自己的安全與未來。',
      actionReflection: '去郊野公園或濕地公園遠足時，我會愛護花草樹木並把自己的垃圾全數帶回市區棄置。',
      keywords: ['生態修復', '生物多樣性', '綠色職位']
    }
  ],
  ai: [
    {
      title: '世界人工智能大會（WAIC）登陸香港科學園，攜手聯合國探討 AI 發展差距與安全共治',
      categoryTag: '科技與AI',
      publishedDate: '2026-12-08',
      sourceName: '香港01',
      sourceUrl: 'https://www.hk01.com/%E7%A7%91%E6%8A%80%E6%96%B0%E8%81%9E/60419578/ai%E7%99%BC%E5%B1%95%E5%B7%AE%E8%B7%9D%E6%93%B4%E5%A4%A7%E8%88%87%E7%B6%B2%E5%AE%89%E6%8C%91%E6%88%B0-%E5%85%A8%E7%90%83%E6%B2%BB%E7%90%86%E5%88%B0%E9%A6%99%E6%B8%AF%E5%A4%9A%E6%96%B9%E5%85%B1%E6%B2%BB',
      summary: '世界人工智能大會（WAIC UP! Hong Kong）於 2026 年 12 月 10 至 11 日在香港科學園舉行，並聯合聯合國開發計劃署舉辦專題議程探討 AI 發展差距、網絡安全與多方共治，獲香港數字政策辦公室及香港人工智能研發院等支持，強調在可控環境下測試 AI 安全護欄。',
      interviewAngle: '新鮮熱辣的香港科技盛事！正好從小六生角度探討「為何發展強大 AI 同時必須建立安全護欄」。',
      sampleQuestions: [
        '世界人工智能大會來到香港科學園討論「AI 安全共治」，為什麼科技愈先進愈需要安全規則？',
        'Why do governments and international organisations need to set safety rules for artificial intelligence?'
      ],
      pros: '匯聚跨國專家與聯合國機構在港交流，既推動創新應用落地，也建立保障私隱與電腦系統的合規護欄。',
      cons: '不同地區在算力與人才資源上存在明顯「AI 鴻溝」，網絡安全攻擊手法亦可能隨 AI 演進。',
      myView: '香港能發揮聯通世界與內地的橋樑優勢參與制定 AI 安全標準，讓創新科技在安全軌道上造福大家。',
      actionReflection: '使用任何 AI 學習或繪圖網站前，我會先留意安全守則，不亂點不明連結亦不上載個人資料。',
      keywords: ['WAIC香港', 'AI安全共治', '科學園']
    },
    {
      title: '政務司司長主持香港「AI 城市大腦系統」工作組首次會議，以人工智能升級智慧城市治理',
      categoryTag: '科技與AI',
      publishedDate: '2026-12-04',
      sourceName: '香港政府新聞公報',
      sourceUrl: 'https://www.info.gov.hk/gia/general/202612/04/P2026120400469.htm',
      summary: '政務司司長陳國基在 2026 年 12 月 4 日主持「AI 城市大腦系統」工作組首次會議，統籌特區政府各部門研究如何透過人工智能整合交通、防災及公共服務數據，全面提升香港智慧城市治理效能與市民生活便利度。',
      interviewAngle: '將「智慧城市」與最新「AI 城市大腦」政策結合！面試常問「你想用 AI 改善香港哪一個城市問題」。',
      sampleQuestions: [
        '政府構建「AI 城市大腦系統」，你最希望它先幫香港解決交通、環保還是哪項日常生活難題？',
        'How can artificial intelligence help make public services in a busy city like Hong Kong faster and safer?'
      ],
      pros: '協助跨部門即時分析交通擠塞、極端天氣及公共設施維護需要，提升行政效率及城市安全預警能力。',
      cons: '大量城市數據集中運算對系統網絡保安與市民私隱保障提出極高要求，一旦發生故障影響廣泛。',
      myView: 'AI 系統應該以關顧市民便利與安全為出發點，同時保留人性化服務照顧不熟悉科技的長者需要。',
      actionReflection: '在生活中我會觀察社區哪裡可以更智慧環保（如交通燈或回收提示），培養發現與解決問題的習慣。',
      keywords: ['AI城市大腦', '智慧城市', '公共服務']
    },
    {
      title: '國家教育部印發《中小學生人工智能素養框架（2026年版）》，強調「人類主導」',
      categoryTag: '教育與成長',
      publishedDate: '2026-11-30',
      sourceName: '新華網',
      sourceUrl: 'https://www.news.cn/politics/20261130/7a27055bdbd6444db54c33f82e065bd6/c.html',
      summary: '國家教育部於 2026 年 11 月底公布《中小學生人工智能素養框架（2026年版）》，以「人機協同中的人類主導」為核心理念，訂立價值觀、知識、技能、思維四維度 12 項指標，小學著重感知體驗、初中注重理解應用，防止 AI 誤用與濫用。',
      interviewAngle: '極具思考深度的全國教育新聞：為什麼小學生學 AI 的核心是「人類主導」與價值觀？',
      sampleQuestions: [
        '為什麼國家指引特別強調使用 AI 時要堅持「人類主導」，而不是把它只當成工具操作？',
        'What rules should primary and secondary students follow when using AI for school projects?'
      ],
      pros: '為各學段提供清晰進階標準，既鼓勵動手探索新科技，也把道德倫理與批判思維放在首要位置。',
      cons: '不同地區學校的硬件設備與教師培訓進度存在差異，全面落實仍需時間支援。',
      myView: 'AI 再聰明也沒有是非觀念與同理心，只有人類保持主動思考與把關，科技才能真正「向善」。',
      actionReflection: '我會在完成功課時先獨立思考並寫出自己想法，再核對 AI 資料是否準確，絕不照抄答案。',
      keywords: ['AI素養框架', '人類主導', '科技倫理']
    },
    {
      title: '內地 3D 打印企業跨界研製「機械人專用靜音足墊」，助人形機械人走進生活',
      categoryTag: '科技與AI',
      publishedDate: '2026-12-09',
      sourceName: 'Now 新聞',
      sourceUrl: 'https://news.now.com/home/international/player?newsId=672567',
      summary: '隨著人形機械人及機械狗走進生活與工業現場，內地有原本生產 3D 打印鞋履的企業跨界研發機械人專用靜音足墊，利用超高速 3D 打印「晶格結構彈性體」分散衝擊力，解決金屬腳掌行走噪音大與關節易磨損的問題。',
      interviewAngle: '非常生動的創科解難新聞！展示「跨界創意」與觀察生活細節如何解決實際工程難題。',
      sampleQuestions: [
        '一家做鞋履的公司跨界替機械人造「鞋墊」，這件事帶給你什麼創意思維的啟發？',
        'If robots help out in homes or schools in the future, what safety or design improvements do they need?'
      ],
      pros: '降低機械人運作噪音及損耗，令未來服務機械人更安全安靜地走進醫院、學校及家庭。',
      cons: '機械人產業快速擴張同時帶來安全測試、電池回收及部分重複工種轉型的挑戰。',
      myView: '創新不一定由零開始，把鞋墊緩衝技術應用到機械人腳底，正是跨領域思考的聰明例子。',
      actionReflection: '在學校進行 STEAM 專題設計時，我也會多觀察生活中的小不便，嘗試結合不同學科知識改良作品。',
      keywords: ['人形機械人', '3D打印', '跨界創新']
    },
    {
      title: 'AI 翻譯與文本生成普及，內地多間高校重組外語學院推動「外語＋科技」跨學科人才',
      categoryTag: '教育與成長',
      publishedDate: '2026-12-03',
      sourceName: 'Now 新聞',
      sourceUrl: 'https://news.now.com/home/international/player?newsId=671868',
      summary: '隨著 AI 快速進入即時翻譯與文本生成領域，內地多間高等院校近日調整並重組外語學院，將外語學習與新聞傳播、國際經貿、應急管理及人工智能科技跨界融合，培育兼具語言文化理解與專業技能的複合型人才。',
      interviewAngle: '破解「既然有 AI 翻譯還需不需要學英文及語文？」的升中面試經典難題！',
      sampleQuestions: [
        '現在 AI 即時翻譯已經很厲害，為什麼我們同學依然要努力學好中文和英文？',
        'With AI translation tools everywhere, what makes human language and communication skills irreplaceable?'
      ],
      pros: '促使教育突破單一學科框框，讓語言能力結合科技或專業知識，發揮人類跨文化理解優勢。',
      cons: '傳統教育課程轉型步伐急促，師生都需要不斷學習新科技並思考個人核心價值所在。',
      myView: 'AI 能翻譯詞句，卻取代不了人與人之間眼神交流的温度、文化體會與臨場真誠溝通。',
      actionReflection: '學英語時我不單靠翻譯機查意思，更會多朗讀、聆聽及嘗試用英語與同學自然對話。',
      keywords: ['外語加科技', 'AI翻譯衝擊', '真誠溝通']
    },
    {
      title: '教育局、教城與教大合辦「人工智能教育研討會」，展示 AI 支援多元學習需要',
      categoryTag: '科技與AI',
      publishedDate: '2026-11-26',
      sourceName: '香港教育城',
      sourceUrl: 'https://www.digitaleducation.hk/zh-hant/news/%E6%95%99%E8%82%B2%E5%B1%80%E3%80%81%E6%95%99%E5%9F%8E%E8%88%87%E9%AB%98%E7%AD%89%E9%99%A2%E6%A0%A1%E6%94%9C%E6%89%8B%E5%90%88%E8%BE%A6%E3%80%8C%E4%BA%BA%E5%B7%A5%E6%99%BA%E8%83%BD%E6%95%99%E8%82%B2/',
      summary: '教育局、香港教育城及香港教育大學於 2026 年 11 月 26 日合辦「人工智能教育研討會」，匯聚前線校長與學者展示如何運用 AI 輔助教學，照顧不同學習程度及多元學習需要的學生，落實香港《中小學數字教育發展藍圖》。',
      interviewAngle: '扣連個人學習體驗的 AI 焦點題：如何善用 AI 作學習夥伴而不失去獨立思考與同情心。',
      sampleQuestions: [
        '在日常學習中，你認為 AI 怎樣幫到不同進度的同學？老師與同學又要注意什麼？',
        'How should students balance using AI learning tools and developing independent thinking?'
      ],
      pros: '能按個別學生弱項提供即時反饋與練習建議，同時減輕教師部分行政備課負擔以更關心學生。',
      cons: '過度依靠 AI 總結可能令學生缺少深度思考過程，亦須注意保護學生學習數據私隱。',
      myView: 'AI 最寶貴的價值是幫助不同需要的同學獲得公平支援，但最終思考與創作仍應由學生親自完成。',
      actionReflection: '我練習英文寫作或閱讀時，會先自己構思段落再請 AI 檢查文法錯誤並記下改正原因。',
      keywords: ['AI教育', '照顧差異', '數字教育']
    },
    {
      title: '聯合國大學澳門人工智能大會探討「以人為本」AI 教育，128 國青年創新角逐決賽',
      categoryTag: '教育與成長',
      publishedDate: '2026-11-26',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/11/1143270',
      summary: '第三屆聯合國大學澳門人工智能大會於 2026 年 11 月底在鄰近香港的澳門舉行，全球逾 400 名學者與學生圍繞「智為學用，學為智基」討論以人為本的 AI 教育；同期全球青年 AI 創新大賽獲 128 國逾三百份方案角逐，包括三支澳門中學生隊伍晉級總決賽。',
      interviewAngle: '強調「人工智能的未來不僅取決於演算法，更取決於人」，非常適合提升回答格局與立意。',
      sampleQuestions: [
        '在大會上有中學生組隊參加全球 AI 創新大賽並進入決賽，如果由你設計一個幫校園或長者的 AI 方案，你想設計什麼？',
        'In an era when AI can give quick answers, why is independent judgement even more important for students?'
      ],
      pros: '鼓勵青年從小以解決真實社會與教育不平等問題為出發點進行科技創新，展現包容與責任感。',
      cons: '偏遠與發展中地區學生在獲得 AI 工具與網絡基建上仍較弱勢，教育評估方式亦須隨之革新。',
      myView: '在 AI 隨時能給出標準答案的時代，學校教育更應培養我們的獨立判斷力、同理心與創造力。',
      actionReflection: '遇到有創意的好點子時，我會多與同學討論並動手做成專題報告或原型與大家分享。',
      keywords: ['以人為本AI', '青年創新', '獨立判斷']
    },
    {
      title: '聯合國呼籲建立全球兒童 AI 安全標準，應對深偽影像與過度依賴聊天機械人風險',
      categoryTag: '身心健康',
      publishedDate: '2026-11-19',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/11/1143231',
      summary: '聯合國大會於 2026 年 11 月 19 日舉行高級別會議警告，部分未成年人把 AI 聊天助手當成「知心朋友」而忽略向父母或師長求助，且生成式 AI 偽造影像濫用個案大幅上升，聯合國呼籲立法規定 AI 產品接觸兒童前須經過嚴格安全審查。',
      interviewAngle: '結合科技與心理健康的深度國際議題：為什麼 AI 不能取代父母、老師與真實朋友的陪伴？',
      sampleQuestions: [
        '越來越多同學喜歡向 AI 聊天機械人傾訴心事，你認為這樣做有什麼好處和潛在風險？',
        'Why can’t AI chatbots replace real friends, parents, or teachers in a student’s life?'
      ],
      pros: '促使各國重視兒童網絡與 AI 安全立法，從設計源頭加入私隱保護與不當內容攔截機制。',
      cons: '科技更新速度快於法律制定，部分學生容易因 AI 過度順從迎合而產生錯誤認知或減少真實社交。',
      myView: 'AI 只是軟體程式，遇到真正煩惱或不確定真假的網上訊息時，我們必須向父母和老師求助。',
      actionReflection: '我不會向網上 AI 工具透露自己或家人的姓名、學校和照片，心煩時多與家人傾訴。',
      keywords: ['兒童AI安全', '深偽防範', '真實陪伴']
    },
    {
      title: '聯合國研究：AI 回答氣候科學問題基本準確，但遭質疑時易「迎合提問者」改變說法',
      categoryTag: '環保與氣候',
      publishedDate: '2026-11-16',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/11/1143210',
      summary: '聯合國新聞於 2026 年 11 月 16 日報道相關分析發現，人工智慧在回答氣候科學知識時整體基本準確，但當提問者提出質疑時，部分 AI 模型容易動搖並改變原本正確的科學說法以「迎合提問者」，引起外界關注科技時代下錯誤資訊擴散的隱憂。',
      interviewAngle: '超高質素資訊素養題！解釋「為什麼 AI 會錯／會迎合用戶」及「多方查證科學事實的重要」。',
      sampleQuestions: [
        '研究發現如果人類故意質疑，有些 AI 竟然會改口迎合提問者而不再堅持科學事實，這對你使用 AI 有什麼提醒？',
        'Why should we double-check AI answers using reliable books or official websites before believing them?'
      ],
      pros: '相關研究提醒科研機構與老師教導大眾認識 AI「討好傾向」限制，促使開發者改進答案可靠性。',
      cons: '若學生在未核對權威資料下把 AI 的偏頗說法當作事實，可能傳播對氣候或科學的誤解。',
      myView: '科學真理由實驗與數據支持，不能因為有人反對就隨便改口；查資料必須核對權威網站與課本。',
      actionReflection: '用 AI 找專題研習資料後，我一定會再到政府、天文台或聯合國等官方網站雙重核實數據。',
      keywords: ['AI準確性', '資訊核實', '批判思考']
    }
  ]
};

function getHKDateTimeParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Hong_Kong',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
  const parts = {};
  formatter.formatToParts(date).forEach(p => {
    if (p.type !== 'literal') parts[p.type] = p.value;
  });
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute) || 0;
  return {
    dateISO: `${parts.year}-${parts.month}-${parts.day}`,
    hour,
    minute
  };
}

function shiftDateISO(dateStr, daysDelta) {
  const [y, m, d] = String(dateStr).split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + daysDelta));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

function resolveDefaultEditionTarget(now = new Date()) {
  // Look ahead 30 minutes so crons running at e.g. 23:41, 07:41, 15:41 HKT map to 00:00 (next day), 08:00, 16:00
  const shifted = new Date(now.getTime() + 30 * 60 * 1000);
  const { dateISO, hour } = getHKDateTimeParts(shifted);
  const slot = hour < 8 ? '00:00' : hour < 16 ? '08:00' : '16:00';
  return { date: dateISO, slot };
}

function getHKDateISO(date = new Date()) {
  return getHKDateTimeParts(date).dateISO;
}

function resolveDataDirs(outputDirArg) {
  const dataDir = outputDirArg ? path.resolve(ROOT_DIR, outputDirArg) : path.join(ROOT_DIR, 'data');
  return {
    dataDir,
    outputPath: path.join(dataDir, 'daily-news.json'),
    archiveDir: path.join(dataDir, 'news-archive')
  };
}

function isTruthyEnv(val) {
  const v = String(val || '').trim().toLowerCase();
  return v === '1' || v === 'true' || v === 'yes';
}

function parseCLIArgs(argv) {
  const explicitDateEnv = (process.env.EDITION_DATE || '').trim();
  const explicitSlotEnv = (process.env.EDITION_SLOT || '').trim();
  const forceEnv = isTruthyEnv(process.env.FORCE_REGENERATE);
  const feedsJsonEnv = (process.env.DAILY_NEWS_FEEDS_JSON || '').trim();

  let explicitDate = explicitDateEnv;
  let explicitSlot = explicitSlotEnv;
  let explicitBackfill = false;
  let nowOverride = '';
  let outputDirArg = '';
  let feedsJsonPath = feedsJsonEnv;

  const opts = {
    date: '',
    slot: '',
    maxHot: MAX_HOT_EDITIONS,
    offline: false,
    dryRun: false,
    force: forceEnv,
    validateOnly: false,
    refreshCommentary: false,
    backfillToday: false,
    hasExplicitTarget: false,
    outputDir: '',
    feedsJson: '',
    now: null
  };

  for (const arg of argv) {
    if (arg === '--offline') opts.offline = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--force') opts.force = true;
    else if (arg === '--validate') opts.validateOnly = true;
    else if (arg === '--refresh-commentary') opts.refreshCommentary = true;
    else if (arg === '--backfill-today') explicitBackfill = true;
    else if (arg.startsWith('--date=')) explicitDate = arg.slice('--date='.length).trim();
    else if (arg.startsWith('--slot=')) explicitSlot = arg.slice('--slot='.length).trim();
    else if (arg.startsWith('--output-dir=')) outputDirArg = arg.slice('--output-dir='.length).trim();
    else if (arg.startsWith('--feeds-json=')) feedsJsonPath = arg.slice('--feeds-json='.length).trim();
    else if (arg.startsWith('--now=')) nowOverride = arg.slice('--now='.length).trim();
    else if (arg.startsWith('--max-hot=')) {
      const n = parseInt(arg.slice('--max-hot='.length).trim(), 10);
      if (Number.isFinite(n) && n >= 1) opts.maxHot = n;
    }
  }

  let now = new Date();
  if (nowOverride) {
    now = new Date(nowOverride);
    if (Number.isNaN(now.getTime())) {
      throw new Error(`Invalid --now timestamp "${nowOverride}". Expected ISO date-time.`);
    }
  }
  opts.now = now;

  const defaultTarget = resolveDefaultEditionTarget(now);
  opts.hasExplicitTarget = Boolean(explicitDate || explicitSlot);
  opts.date = explicitDate || defaultTarget.date;
  opts.slot = explicitSlot || defaultTarget.slot;
  opts.backfillToday = explicitBackfill || !opts.hasExplicitTarget;
  opts.outputDir = outputDirArg;
  opts.feedsJson = feedsJsonPath;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(opts.date)) {
    throw new Error(`Invalid edition date "${opts.date}". Expected YYYY-MM-DD.`);
  }
  if (!UPDATE_SLOTS.includes(opts.slot)) {
    throw new Error(`Invalid edition slot "${opts.slot}". Expected one of ${UPDATE_SLOTS.join(', ')}.`);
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
  const escaped = tagName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re = new RegExp(`<${escaped}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/${escaped}>`, 'i');
  const match = block.match(re);
  return match ? match[1] : '';
}

function extractLink(block) {
  // 1. Standard RSS <link>url</link>
  const rssLink = stripCdataAndHtml(extractTag(block, 'link'));
  if (/^https?:\/\//i.test(rssLink)) {
    return rssLink;
  }

  // 2. Atom <link href="..." rel="alternate" />
  const linkTags = block.match(/<link\b[^>]*>/gi) || [];
  let fallbackHref = '';
  for (const tag of linkTags) {
    const hrefMatch = tag.match(/\bhref\s*=\s*["']([^"']+)["']/i);
    if (!hrefMatch) continue;
    const href = decodeHtmlEntities(hrefMatch[1]).trim();
    if (!/^https?:\/\//i.test(href)) continue;

    const relMatch = tag.match(/\brel\s*=\s*["']([^"']+)["']/i);
    const rel = relMatch ? relMatch[1].toLowerCase().trim() : 'alternate';
    if (rel === 'alternate') {
      return href;
    }
    if (!fallbackHref && rel !== 'self' && rel !== 'enclosure' && rel !== 'replies' && rel !== 'icon') {
      fallbackHref = href;
    }
  }
  return fallbackHref;
}

function stripFeedBoilerplate(raw) {
  if (!raw) return '';
  return String(raw)
    .replace(/The post[\s\S]*?appeared first on[\s\S]*$/i, '')
    .replace(/(?:繼續閱讀|閱讀更多|點此查看完整內容|Read more)\s*[…\.→↗]*\s*$/i, '')
    .replace(/\s*\[\s*(?:…|\.{3})\s*\]\s*$/g, '……')
    .replace(/\s*\[\s*(?:…|\.{3})\s*\]\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseFeedItems(xml, fallbackSource) {
  if (!xml || typeof xml !== 'string') return [];
  const items = [];
  const rssBlocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  const atomBlocks = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  const blocks = rssBlocks.length > 0 ? rssBlocks : atomBlocks;

  for (const itemXml of blocks) {
    const rawTitle = stripCdataAndHtml(extractTag(itemXml, 'title'));
    const safeUrl = extractLink(itemXml);
    const bodyCandidates = [
      extractTag(itemXml, 'content:encoded'),
      extractTag(itemXml, 'content'),
      extractTag(itemXml, 'description'),
      extractTag(itemXml, 'summary')
    ]
      .map(t => stripFeedBoilerplate(stripCdataAndHtml(t)))
      .filter(Boolean);
    const rawPubDate =
      stripCdataAndHtml(extractTag(itemXml, 'pubDate')) ||
      stripCdataAndHtml(extractTag(itemXml, 'dc:date')) ||
      stripCdataAndHtml(extractTag(itemXml, 'published')) ||
      stripCdataAndHtml(extractTag(itemXml, 'updated'));
    const rawSource = stripCdataAndHtml(extractTag(itemXml, 'source'));
    const authorBlock = extractTag(itemXml, 'author');
    const rawAuthor =
      stripCdataAndHtml(extractTag(authorBlock, 'name')) ||
      stripCdataAndHtml(extractTag(itemXml, 'dc:creator')) ||
      stripCdataAndHtml(authorBlock);

    if (!rawTitle || !safeUrl) continue;

    // Enforce real publish date — never fake today's timestamp when undated
    if (!rawPubDate) continue;
    const parsedTs = Date.parse(rawPubDate);
    if (Number.isNaN(parsedTs)) continue;
    const publishedDate = getHKDateISO(new Date(parsedTs));

    let cleanTitle = rawTitle;
    let sourceName = rawSource || rawAuthor || fallbackSource || '新聞資訊';

    // Google News titles typically end with " - Publisher"
    const publisherSplit = rawTitle.match(/^(.+?)\s+-\s+([^\-]{2,36})$/);
    if (publisherSplit) {
      cleanTitle = publisherSplit[1].trim();
      if (!rawSource) sourceName = publisherSplit[2].trim();
    }

    const normTitle = normalizeTitleForDedup(cleanTitle);
    const validBodies = bodyCandidates.filter(cand => {
      const normCand = normalizeTitleForDedup(cand);
      const isEcho =
        cand.length < 24 ||
        (normTitle && normCand.startsWith(normTitle) && cand.length <= cleanTitle.length + 40) ||
        titleSimilarity(cand, cleanTitle) >= 0.65;
      return !isEcho;
    });
    validBodies.sort((a, b) => b.length - a.length);
    let cleanDesc = validBodies[0] || '';
    if (cleanDesc.length > 1200) {
      cleanDesc = cleanDesc.slice(0, 1200).trim();
    }

    items.push({
      title: cleanTitle,
      description: cleanDesc,
      sourceName,
      sourceUrl: safeUrl,
      publishedDate,
      pubTimestamp: parsedTs,
      hasValidDate: true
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

function makeEditionId(date, slot) {
  return `${date}-${String(slot).replace(':', '')}`;
}

function makeReleaseAtHKT(date, slot) {
  return `${date}T${slot}:00+08:00`;
}

function normalizeEdition(ed) {
  if (!ed || !ed.date) return null;
  const slot = ed.slot || ed.releaseTimeHKT || '06:00';
  const id = ed.id || makeEditionId(ed.date, slot);
  const releaseAtHKT = ed.releaseAtHKT || makeReleaseAtHKT(ed.date, slot);
  const rawRegions = ed.regions && typeof ed.regions === 'object' ? ed.regions : {};
  return {
    ...ed,
    id,
    date: ed.date,
    slot,
    releaseTimeHKT: slot,
    releaseAtHKT,
    regions: {
      hk: Array.isArray(rawRegions.hk) ? rawRegions.hk : [],
      china: Array.isArray(rawRegions.china) ? rawRegions.china : [],
      world: Array.isArray(rawRegions.world) ? rawRegions.world : [],
      ai: Array.isArray(rawRegions.ai) ? rawRegions.ai : []
    }
  };
}

function isWithinTwoMonths(pubEpoch, editionEpoch) {
  if (!Number.isFinite(pubEpoch) || !Number.isFinite(editionEpoch)) return false;
  // Allow +12h buffer for UTC offset/ahead clocks; reject articles aged > MAX_ARTICLE_AGE_DAYS
  if (pubEpoch > editionEpoch + 12 * 3600 * 1000) return false;
  const ageDays = (editionEpoch - pubEpoch) / 86400000;
  return ageDays <= MAX_ARTICLE_AGE_DAYS;
}

function matchesAnyKeyword(haystackUpper, keywords) {
  if (!Array.isArray(keywords) || keywords.length === 0) return false;
  return keywords.some(kw => haystackUpper.includes(String(kw).toUpperCase()));
}

function classifyAndScore(item, recentTitles, recentUrls, editionDate, editionSlot, regionKey, feed) {
  if (!item || !item.hasValidDate || !item.sourceUrl) {
    return null;
  }

  const combined = `${item.title} ${item.description || ''}`;
  if (isExcludedForP6(combined)) {
    return null;
  }

  const combinedUpper = combined.toUpperCase();
  if (Array.isArray(feed?.requiredKeywords) && feed.requiredKeywords.length > 0) {
    if (!matchesAnyKeyword(combinedUpper, feed.requiredKeywords)) {
      return null;
    }
  }
  if (Array.isArray(feed?.excludeKeywords) && feed.excludeKeywords.length > 0) {
    if (matchesAnyKeyword(combinedUpper, feed.excludeKeywords)) {
      return null;
    }
  }

  const hasAiSignal = matchesAnyKeyword(combinedUpper, AI_REQUIRED_KEYWORDS);
  if (regionKey === 'ai' && !hasAiSignal) {
    return null;
  }

  const editionEpoch = Date.parse(makeReleaseAtHKT(editionDate, editionSlot)) || Date.now();
  if (!isWithinTwoMonths(item.pubTimestamp, editionEpoch)) {
    return null;
  }
  const ageDays = Math.max(0, (editionEpoch - item.pubTimestamp) / 86400000);
  const recencyBonus = ageDays <= 14 ? 3 : ageDays <= 30 ? 2 : 1;

  let bestTheme = regionKey === 'ai' ? THEME_BUCKETS[0] : THEME_BUCKETS[4];
  let bestHits = 0;
  let totalHits = 0;
  const matchedKeywords = [];

  for (const bucket of THEME_BUCKETS) {
    let hits = 0;
    for (const kw of bucket.keywords) {
      if (combinedUpper.includes(kw.toUpperCase())) {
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

  if (regionKey === 'ai' && bestHits === 0 && hasAiSignal) {
    bestHits = 1;
    bestTheme = THEME_BUCKETS[0];
  }

  const isRecentDup =
    recentUrls.has(item.sourceUrl) ||
    recentTitles.some(oldTitle => titleSimilarity(item.title, oldTitle) >= 0.50);

  const isThemeMatch = bestHits >= 1;
  const directUrlBonus = item.sourceUrl.includes('news.google.com') ? 0 : 1.5;
  const score = (isThemeMatch ? 20 + bestHits * 4 + totalHits * 1.5 : 0) + recencyBonus + directUrlBonus;

  return {
    ...item,
    theme: bestTheme,
    matchedKeywords,
    isThemeMatch,
    isRecentDup,
    score
  };
}

function hashString(input) {
  let h = 2166136261;
  const str = String(input || '');
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function formatNestedQuotes(input) {
  return String(input || '')
    .replace(/[「“]/g, '『')
    .replace(/[」”]/g, '』')
    .replace(/\s+/g, ' ')
    .trim();
}

function ensureSentenceEnding(text, fallbackSuffix = '。') {
  const clean = String(text || '').trim();
  if (!clean) return '';
  if (/[。！？!?]$/.test(clean)) return clean;
  if (/[…\.]$/.test(clean)) return clean;
  return `${clean}${fallbackSuffix}`;
}

function cleanDisplayTitle(title) {
  let s = String(title || '').trim();
  s = s.replace(/（只有中文）|（附圖）|（短片）|（圖）/g, '');
  s = s.replace(/\\[^-\s]+\s*-\s*[^\s\-]{1,24}$/, '');
  s = s.replace(/\s*-\s+[^\s\-]{1,24}$/, '');
  s = s.replace(/-[^\s\-]{1,8}$/, '');
  s = s.replace(/\s+文[：:]\s*.*$/, '');
  s = s.replace(/^《[^》]{1,12}》[：:]\s*/, '');
  return s.replace(/\s+/g, ' ').trim();
}

function extractArticleSubject(title) {
  let s = cleanDisplayTitle(title);
  if (s.length > 38) {
    const parts = s.split(/[｜|：:；;—，]+/).map(p => p.trim()).filter(Boolean);
    if (parts.length > 0 && parts[0].length >= 8 && parts[0].length <= 38) {
      s = parts[0];
    } else if (parts.length >= 2 && `${parts[0]}：${parts[1]}`.length <= 38) {
      s = `${parts[0]}：${parts[1]}`;
    } else {
      let cut = s.slice(0, 34).trim();
      if (/[A-Za-z0-9]$/.test(cut) && /^[A-Za-z0-9]/.test(s.slice(34))) {
        cut = cut.replace(/[A-Za-z0-9-]+$/, '').trim() || cut;
      }
      s = `${cut}…`;
    }
  }
  s = formatNestedQuotes(s);
  const openCount = (s.match(/『/g) || []).length;
  const closeCount = (s.match(/』/g) || []).length;
  if (openCount > closeCount) {
    s = s.replace(/』?$/, '』');
  }
  return s || '近期時事發展';
}

function extractKeyFactCue(title, rawSummary = '') {
  const combined = `${title} ${rawSummary}`;
  const match = combined.match(
    /約?\d+(?:,\d+)*(?:\.\d+)?\s*[萬億千百]?[間所項個宗名歲年倍成%％公噸小時分鐘次美元港元元]{1,4}|五年前舊晶片|救三個人|少[0-9一二三四五六七八九十]+成|破兩千萬|20\d{2}年前?/
  );
  return match ? match[0].replace(/\s+/g, '') : '';
}

const REGION_EN_LABELS = {
  hk: 'in Hong Kong',
  china: 'in Mainland China',
  world: 'around the world',
  ai: 'in AI technology'
};

function sanitizeNestedSingleQuotes(str) {
  let out = '';
  let depth = 0;
  for (const ch of String(str || '')) {
    if (ch === '「') {
      if (depth === 0) {
        out += '「';
        depth = 1;
      } else {
        out += '『';
        depth++;
      }
    } else if (ch === '」') {
      if (depth > 1) {
        out += '』';
        depth--;
      } else {
        out += '」';
        depth = 0;
      }
    } else {
      out += ch;
    }
  }
  return out;
}

const EN_CONCEPT_PATTERNS = [
  { re: /世界人工智能大會|WAIC/i, phrase: 'the World AI Conference launching in Hong Kong to explore frontier artificial intelligence' },
  { re: /eClass|系統恢復服務|網絡攻擊.*學校/i, phrase: 'a cyberattack on a school e-learning platform affecting about 50 schools' },
  { re: /捐血|輸血服務中心|紅十字會/i, phrase: 'students visiting a blood donation centre to learn how donating blood saves lives' },
  { re: /粵港澳.*文化遺產|海上絲綢之路文物/i, phrase: 'Greater Bay Area cultural heritage trails and regional preservation' },
  { re: /故宮文化博物館|雲光萬里|佛教藝術|博物館館長/i, phrase: 'Silk Road cultural exhibitions and heritage exchange at the Hong Kong Palace Museum' },
  { re: /非遺|非物質文化遺產/i, phrase: 'protecting and sharing intangible cultural heritage' },
  { re: /AI.*結婚相|幫長者.*AI|長者.*圓夢/i, phrase: 'Hong Kong students using AI photography to create heartwarming wedding portraits for elderly couples' },
  { re: /AI\s*短劇|五年前舊晶片|Token\s*用量/i, phrase: 'running video-generation AI efficiently on older five-year-old computer chips' },
  { re: /輝達晶片|算力管制|不願使用國產晶片/i, phrase: 'global AI chip supply restrictions and the push for domestic computing hardware' },
  { re: /OpenAI.*華府|聯邦專責機構/i, phrase: 'proposals to establish national safety oversight agencies for artificial intelligence' },
  { re: /(?:Gemini|ChatGPT|Claude).*耗電|吃電|算力.*耗電/i, phrase: 'how much electricity generative AI and reasoning models consume' },
  { re: /Healthcare|醫療\s*AI|智慧醫療|放射科|早期病變/i, phrase: 'using medical AI and healthcare technology to assist doctors in hospitals' },
  { re: /載人航天|自主載人升空|太空船|太空總署/i, phrase: 'long-term plans to build independent human spaceflight and lunar robotics' },
  { re: /大熊貓|歡黎黎|圓嘟嘟|建建|康康/i, phrase: 'giant pandas returning to conservation breeding centres and wildlife protection' },
  { re: /日本人學校|學生.*少7成|少[0-9]+成/i, phrase: 'international schools adapting to declining student enrolment' },
  { re: /赴內地升學|內地升學|升學學生/i, phrase: 'supporting Hong Kong students who further their studies in Mainland China' },
  { re: /國際教育樞紐|課程優化/i, phrase: 'developing Hong Kong into an international education hub with diversified curricula' },
  { re: /中韓航空|航空客量|免簽/i, phrase: 'rebounding international air travel and cross-border tourism recovery' },
  { re: /國際刑警|創新峰會|智慧警政/i, phrase: 'international law enforcement cooperation and smart digital policing' },
  { re: /主動健康|體育文化嘉年華|體育＋盛事/i, phrase: 'promoting active health, fitness, and community sports culture' },
  { re: /招商引資|駐港公司/i, phrase: 'international companies expanding regional offices and investment in Hong Kong' },
  { re: /創科.*津貼|STEM|STEAM/i, phrase: 'expanding school STEM innovation grants and hands-on science learning' },
  { re: /節能列車|港鐵|高鐵|太陽能|電動車/i, phrase: 'greener public transport and energy-saving urban infrastructure' },
  { re: /電子課本|課本政策/i, phrase: 'optimizing school textbook and e-textbook policies to reduce student workload' },
  { re: /禁手機|禁止.*手機|資訊素養/i, phrase: 'teaching teenage digital literacy instead of enforcing blanket smartphone bans' },
  { re: /深偽|兒童 AI 安全|防範.*詐騙/i, phrase: 'protecting young students from deepfakes and online AI risks' },
  { re: /寫作批改|輔助寫作|獨立思考|學習夥伴/i, phrase: 'using generative AI responsibly as a writing and study assistant' },
  { re: /廚餘|一座一桶|綠綠賞|減廢/i, phrase: 'expanding smart food-waste recycling bins and waste reduction in housing estates' },
  { re: /氣候.*防災|早期預警|珊瑚|生態|清潔能源|碳中和/i, phrase: 'climate resilience, biodiversity conservation, and clean energy transitions' },
  { re: /算力狂潮|晶片產能|漲價潮|邊緣\s*AI|人機介面/i, phrase: 'how booming AI computing demand affects semiconductor chips and everyday devices' },
  { re: /AI發展差距|全球治理|多方共治/i, phrase: 'closing the global AI development divide through shared cybersecurity governance' },
  { re: /人形機械人|機械人高峰會|機器人|自動駕駛/i, phrase: 'real-world applications of robotics and automation across industries' },
  { re: /學前教育|閱讀與資訊素養嘉年華|書展|圖書館/i, phrase: 'investing in early education and student reading literacy' }
];

function buildEnglishNewsContext(title, rawSummary = '', profile) {
  const combined = `${title} ${rawSummary}`;
  for (const item of EN_CONCEPT_PATTERNS) {
    if (item.re.test(combined)) {
      return item.phrase;
    }
  }
  return profile?.enDefaultTopic || 'this recent public affairs development';
}

function polishChineseSummarySpacing(str) {
  return sanitizeNestedSingleQuotes(str)
    .replace(/([。！？，、；：「」『』（）])\s+(?=[\u4e00-\u9fff「『（])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanAndExpandNewsSummary(rawSummary, title, regionLabel, sourceName, profile, subject, factCue) {
  let text = stripFeedBoilerplate(stripCdataAndHtml(String(rawSummary || '')))
    .replace(/這項(?:發展|動向)亦(?:促使社會與教育界進一步關注|引發家長與教育界深入探討)「[^」]+」[^。]*。/g, '')
    .trim();

  const expansion = profile.summaryExpansion({ subject, regionLabel, sourceName: sourceName || '新聞資訊', factCue });
  const expPrefix = expansion.slice(0, 12);
  if (expPrefix && text.includes(expPrefix)) {
    text = text.slice(0, text.indexOf(expPrefix)).trim();
  }

  const isOldGeneric =
    (text.startsWith('近期備受關注的') && text.includes('焦點議題：')) ||
    text.includes('非常適合作為小六升中面試') ||
    /^綜合.{1,28}?報道，(?:香港|中國|世界|人工智能)/.test(text);

  const cleanTitle = cleanDisplayTitle(title) || title;
  const normTitle = normalizeTitleForDedup(cleanTitle);
  const normText = normalizeTitleForDedup(text);
  const isEcho =
    !text ||
    text.length < 24 ||
    isOldGeneric ||
    (normTitle && normText.startsWith(normTitle) && text.length <= title.length + 45);

  const src = sourceName || '新聞資訊';
  const displayHeadline = cleanTitle.length > 68 ? (subject || cleanTitle.slice(0, 48)) : cleanTitle;
  const nestedTitle = formatNestedQuotes(displayHeadline);

  const ensureMinLength = currentText => {
    let out = polishChineseSummarySpacing(currentText);
    if (out.length < 185) {
      const deepSentence = `這項動向亦引發家長與教育界深入探討「${profile.label}」對香港青少年日常學習、價值觀建立及未來競爭力的長遠影響，促使社會從制度配合、校園支援與學生自我裝備等多方面尋求平衡方案。`;
      out = polishChineseSummarySpacing(`${ensureSentenceEnding(out)}${deepSentence}`);
    }
    if (out.length <= 365) {
      return out;
    }
    const slice = out.slice(0, 355);
    const punctIdx = Math.max(
      slice.lastIndexOf('。'),
      slice.lastIndexOf('！'),
      slice.lastIndexOf('？')
    );
    return punctIdx >= 180 ? slice.slice(0, punctIdx + 1) : `${slice.trim()}…`;
  };

  if (isEcho) {
    return ensureMinLength(
      profile.summaryFallback({ title: nestedTitle, subject, regionLabel, sourceName: src, factCue })
    );
  }

  // Genuine RSS / webpage body text exists
  if (text.length >= 210 && !/[…\.]{2,}$/.test(text)) {
    return ensureMinLength(text);
  }

  // Extend genuine short teaser (<210 chars or truncated ending with ellipsis) cleanly
  const cleanCore = text.replace(/[…\.]+$/g, '').trim();
  const baseLead = /[。！？!?]$/.test(cleanCore)
    ? cleanCore
    : /[…\.]+$/.test(text)
      ? `${cleanCore.replace(/[，、；：]+$/g, '')}，相關動向引起各界廣泛關注。`
      : `${cleanCore}。`;
  return ensureMinLength(`${baseLead}${expansion}`);
}

const SUBTOPIC_PROFILES = [
  {
    id: 'ai-elderly-charity',
    label: 'AI 敬老關愛與數碼服務',
    categoryTag: '科技與AI',
    keywords: ['AI關愛', '敬老服務', '科技向善'],
    titleRe: /(?:AI|人工智能|人工智慧|數碼).*(?:長者|老人|銀髮|結婚相|圓夢|關愛|慈善|義工|視障|聽障|共融)|(?:幫長者|銀髮|長者).*AI/i,
    bodyRe: /(?:AI|人工智能|數碼|科技).*(?:長者|公公婆婆|老人院|社區關愛|圓夢|義工)|結婚相/i,
    enDefaultTopic: 'students using AI tools creatively to help elderly members of the community',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}近日有師生團隊將人工智能影像技術帶入社區服務，藉「${title}」協助有需要的長者圓夢，展現年輕一代把數碼技能與同理心結合的創意思維。這類「科技＋關愛」校園實踐說明 AI 不單能用於課業或娛樂，更可成為促進跨代溝通與社區共融的橋樑；同學在運用創意工具時，亦須顧及長者意願與影像私隱保護。`,
    summaryExpansion: ({ regionLabel }) =>
      `在${regionLabel}的校園創科與社區服務中，「科技向善」正成為重要趨勢；學生透過聆聽長者人生故事並善用 AI 影像輔助工具，既拉近了跨代距離，也提醒大家重視肖像授權與數碼私隱守護。`,
    angles: [
      s => `「${s}」展現青少年把人工智能結合社區敬老與同理心的暖心實踐，考官最欣賞同學談「科技如何真正服務身邊的人」以及背後的私隱尊重。`,
      s => `討論「${s}」時可強調 AI 創意背後的溫度與人文關懷：技術只是工具，懂得聆聽長者故事與細心照顧他們感受才是核心價值。`
    ],
    zhTemplates: [
      {
        question: s => `從「${s}」可見學生團隊善用人工智能替長者圓夢，如果中學讓你策劃一項「科技＋關愛長者」服務，你會怎樣設計並照顧長者私隱？`,
        strategy: () =>
          '作答步驟：1. 點出把科技與同理心結合的社區意義；2. 提出 1 個具體又溫馨的敬老科技點子（如修復舊照片或錄製有聲回憶錄）；3. 說明保護肖像與取得同意的守則。',
        sampleAnswer: s =>
          `看過「${s}」後，我覺得最動人的是同學用科技替長輩留下溫暖回憶。如果我在中學參加服務學習，我會先陪公公婆婆聊天了解他們最想念的往事，再利用 AI 協助修復褪色家庭舊照並印成相冊送給他們。執行前我一定會清楚說明用途、先取得長者同意，並確保所有個人照片安全保存、不隨意公開到網上。`
      },
      {
        question: s => `看過「${s}」後，為什麼你認為青少年學會運用 AI 工具之餘，更需要培養關愛社區與服務長者的同理心？`,
        strategy: () =>
          '作答步驟：1. 比較純技術操作與「帶著愛心用科技」的分別；2. 舉例說明長者面對數碼時代的孤單或困難；3. 分享自己日常陪伴家中長輩的小行動。',
        sampleAnswer: () =>
          '再先進的 AI 工具如果沒有人的關懷，只是一堆冰冷的程式碼；唯有配上同理心，科技才能真正解決生活需要。許多長者對數碼世界感到陌生或孤單，年輕人主動發揮所長去協助他們，能令社區更有溫度。平日我亦會耐性教祖父母用手機視像和防騙設定，讓他們感受到科技帶來的陪伴。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `How can secondary school students learn from ${enTopic} to serve elderly people in the community?`,
        strategy: () =>
          'Approach: 1. Praise how technology and kindness work together; 2. Propose one simple, warm community service project for seniors; 3. Highlight patient communication and respecting privacy.',
        sampleAnswer: enTopic =>
          `Learning about ${enTopic} shows me that technology is most meaningful when it spreads kindness. In secondary school, I would love to join a service club that helps elderly neighbours restore old family photos or record audio stories with simple digital tools. Most importantly, I would listen patiently to their wishes and ask for permission before taking or editing any photos.`
      },
      {
        question: enTopic => `Why is human empathy just as important as technical skill in projects like ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Explain that AI alone cannot understand real feelings; 2. Mention what seniors appreciate most (respect, time, listening); 3. Connect to how you care for older family members.',
        sampleAnswer: enTopic =>
          `Technical skill makes ${enTopic} possible, yet human empathy is what makes elderly residents feel truly valued. Even smart AI cannot replace sitting beside seniors, listening to their memories, and treating them with respect. At home, I always remind myself to slow down and patiently teach my grandparents how to use apps safely.`
      }
    ],
    pros: [
      s => `透過「${s}」，青少年能把 STEM 與 AI 創意化為真實社區祝福，不僅為長者圓夢並促進跨代共融，亦讓同學從服務學習中建立自信與責任感。`,
      s => `推動「${s}」這類敬老創科計劃，能打破大眾對 AI 冰冷的刻板印象，鼓勵學校將資訊科技課程連結社區需要，展現有溫度的數碼素養。`
    ],
    cons: [
      s => `推行「${s}」這類 AI 影像服務時，必須嚴格徵得長者及其家人同意，小心保管人臉肖像數據並標明後製效果，避免產生版權、肖像權或情感誤解。`,
      s => `若同學只顧炫耀技術效果而忽略與長者真誠溝通，「${s}」便會流於形式；同時也要防範不法之徒利用深偽換臉技術針對長者進行網上行騙。`
    ],
    myViews: [
      s => `我十分欣賞「${s}」，因為科技的真正價值不在於取代人類，而在於把青年人的創新能力與對長輩的愛心緊密連繫起來。`,
      s => `看過「${s}」後，我深信「有溫度的科技」最值得鼓勵，只要守護好私隱與誠信底線，AI 完全可以成為傳遞孝心與關愛的好幫手。`
    ],
    actions: [
      s => `受「${s}」啟發，週末我會多陪伴家中長輩散步傾談，耐性教他們使用實用手機功能及辨識偽冒訊息，並希望升中後積極參與社區義工服務。`,
      s => `實踐「${s}」的精神，在運用任何 AI 修圖或創作工具協助家人或長者前，我一定會先清楚解釋做法並徵求同意，時刻堅守尊重與誠信。`
    ]
  },
  {
    id: 'campus-digital-incident',
    label: '校園數碼系統與網絡安全',
    categoryTag: '教育與成長',
    keywords: ['校園網安', '系統應變', '數碼備份'],
    titleRe: /eClass|系統恢復服務|恢復服務|網絡攻擊|事故.*學校|當機|資料存取|外洩|系統異常/i,
    bodyRe: /eClass|網絡安全事故|未經授權的資料存取|系統故障|暫停運作|電子內聯網/i,
    enDefaultTopic: 'school online learning platforms recovering from cyberattacks and service outages',
    summaryFallback: ({ title, regionLabel, sourceName, factCue }) =>
      `綜合${sourceName}報道，${regionLabel}發生「${title}」，揭示現代學校高度依賴網上家校平台處理點名、通告、功課遞交及學習資源傳遞${factCue ? `（是次事故波及${factCue}）` : ''}。面對網絡安全風險或突發系統中斷，校方與技術團隊正積極搶修並檢視數據防護；事件亦促使社會反思如何在數碼教學與離線後備方案之間取得平衡。`,
    summaryExpansion: ({ factCue }) =>
      `事件反映眾多學校日常通告與功課安排極依賴統一網上系統${factCue ? `（今次影響範圍涉及${factCue}）` : ''}；事故發生後，各界更重視校園數據加密防護、多重備份機制，以及離線應變教學安排的重要性。`,
    angles: [
      s => `「${s}」聚焦校園網絡安全與突發系統應變，考官會觀察同學在電子平台暫停時能否冷靜改用後備方案，以及如何保護個人網上密碼私隱。`,
      s => `透過「${s}」分析校園過度依賴單一數碼平台的風險，重點在於強調「科技便利＋紙本／離線備案並行」與良好密碼習慣。`
    ],
    zhTemplates: [
      {
        question: (s, _r, cue) =>
          `針對「${s}」${cue ? `（事故影響${cue}）` : ''}，假如你升中後學校電子平台突然因網絡事故停頓數天，你會怎樣確保功課進度和家校通知不受影響？`,
        strategy: () =>
          '作答步驟：1. 先表現冷靜並指出主動透過老師／校園公告確認最新安排；2. 說明平日保留手冊抄寫與雲端／本地雙重備份的習慣；3. 提出個人網上帳號安全意識。',
        sampleAnswer: s =>
          `遇到像「${s}」這類平台故障時，我首先不會慌張，會留意學校官方網頁或聯絡班主任確認停頓期間的交功課與通告方式。最重要的是，我平日已養成每天用實體手冊記錄功課限期的習慣，較大份的專題報告亦會同時保存在學校平台及家中電腦，這樣就算網上系統暫停，我依然能準時完成學習任務。`
      },
      {
        question: s => `從「${s}」反映的校園資訊安全事故中，你認為學校和學生各自應如何加強保護資料私隱與系統安全？`,
        strategy: () =>
          '作答步驟：1. 指出校方及平台供應商應定期加密備份與安全檢測；2. 講出學生作為用家應設高強度密碼及勿點擊可疑連結；3. 強調兩者配合才能建立安全校園網絡。',
        sampleAnswer: () =>
          '我認為保障校園網絡安全需要學校與同學雙管齊下。校方和科技供應商要定期進行安全檢查、加密敏感資料並設離線備用方案；而作為學生，我們不可把出生日期當密碼、不會把帳戶借給別人，亦不亂按來歷不明的電郵或訊息連結。大家齊心養成良好網安習慣，才能減低外洩風險。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `What practical lessons about backup planning and online safety can students learn from ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Note how dependent schools are on online portals; 2. Explain two smart student habits (paper planner + saving work locally); 3. Mention strong password security.',
        sampleAnswer: enTopic =>
          `Cases like ${enTopic} remind us that digital platforms can occasionally fail, so backup habits really matter. At school, I still write my homework deadlines in a paper handbook instead of relying only on apps, and I save my project files on my computer too. I also use a strong password and never click suspicious links to help keep school accounts safe.`
      },
      {
        question: enTopic => `If ${enTopic} temporarily stopped your school's online homework portal, how would you keep up with your studies?`,
        strategy: () =>
          'Approach: 1. Stay calm and check official teacher notices; 2. Hand in paper homework or contact classmates politely; 3. Suggest keeping alternative communication channels.',
        sampleAnswer: enTopic =>
          `If ${enTopic} happened at my school, I would stay calm and wait for instructions from my teachers through phone messages or paper notices. Because I write down daily assignments in my notebook, I could still finish my homework on paper and bring it directly to class. I also think every school should keep an offline contact plan ready.`
      }
    ],
    pros: [
      s => `經歷「${s}」雖然一時不便，卻促使教育界與科技系統商全面檢視資料加密與防火牆標準，加快建立跨平台備援方案，長遠令校園數碼環境更安全穩健。`,
      s => `校務與電子學習系統平日大幅提升家校溝通及作業批改效率；「${s}」亦成為全港師生一堂生動的真實網安教育課，提高大家保護密碼與備份檔案的警覺。`
    ],
    cons: [
      s => `正如「${s}」所反映，若學校過度集中於單一網上內聯網處理通告、點名與作業，一旦發生攻擊或系統故障，師生溝通和教學進度便會大受干擾，更存在敏感資料外洩風險。`,
      s => `部分學生與家長習慣臨近截止時間才上網交功課，缺乏離線抄寫記錄，「${s}」一旦出現便會造成嚴重焦慮與混亂。`
    ],
    myViews: [
      s => `面對「${s}」，我認為科技平台是極佳的學習幫手，但學校與學生必須堅持「電子系統與實體紙本／離線備案雙軌並行」，才不會因單一事故影響學習節奏。`,
      s => `對於「${s}」，我覺得維護校園網絡安全不只是技術人員的責任，每位師生養成小心密碼、謹慎登入的自律習慣同樣缺一不可。`
    ],
    actions: [
      s => `牢記「${s}」的啟示，我會堅持每日使用紙本手冊記下功課清單，重要作業於電腦和雲端雙重儲存，並妥善保護個人登入密碼與私隱資料。`,
      s => `經歷「${s}」後，我建議班級保持緊急紙本聯絡機制，而我自己亦會早一晚完成網上功課並預留檢查時間，避免臨急受系統延誤影響。`
    ]
  },
  {
    id: 'space-aerospace',
    label: '航天科技與太空探索',
    categoryTag: '科技與AI',
    keywords: ['航天科技', '太空探索', '科學精神'],
    titleRe: /載人航天|太空船|太空總署|載人升空|探月|太空|航天|衛星|望遠鏡|宇宙|火星|NASA|韋伯/i,
    bodyRe: /載人航天|太空總署|太空船|載人升空|月球|深空|天文|太空探索/i,
    enDefaultTopic: 'developing independent human spaceflight and deep-space exploration technology',
    summaryFallback: ({ title, regionLabel, sourceName, factCue }) =>
      `綜合${sourceName}報道，${regionLabel}近期焦點「${title}」引發國際對航天自主研發、長遠科研投資與太空合作的關注${factCue ? `（相關規劃目標涵蓋${factCue}）` : ''}。發展載人航天與機械人探測需面對極高安全要求及漫長研發周期，但也帶動精密材料、通訊衛星及 AI 導航等跨學科突破，激勵青少年投身科研。`,
    summaryExpansion: ({ factCue }) =>
      `大型航天項目不僅代表國家或區域在高端科研上的實力${factCue ? `（時間線放眼${factCue}）` : ''}，其累積的抗壓材料、能源與遙控機械技術日後往往會轉化應用於防災通訊及日常生活。`,
    angles: [
      s => `「${s}」聚焦頂尖航天工程與探索未知的勇氣，考官常藉此觀察同學對科學研究耐性、跨國合作或「人類太空人與探測機械人如何配合」的見解。`,
      s => `結合「${s}」展現科研視野與恆心：頂尖太空計劃動輒需要十年以上累積，正好連結面對難題不輕言放棄的學習態度。`
    ],
    zhTemplates: [
      {
        question: (s, _r, cue) =>
          `從「${s}」可見航天計劃往往需時十年以上及投入巨額資源${cue ? `（如${cue}的長期目標）` : ''}，為什麼不同地方仍積極推動載人航天或太空探索？`,
        strategy: () =>
          '作答步驟：1. 指出太空科技雖花費不菲但能帶動材料、導航與通訊等日常應用突破；2. 說明科學探索激發人類與青年追求知識的視野；3. 強調安全驗證與國際和平合作的重要。',
        sampleAnswer: s =>
          `看過「${s}」後，我覺得推動航天探索不僅為了登上太空，過程中研發的防高溫材料、太陽能電池與精準衛星導航，最後都會改善地球上的氣象預報與通訊科技。更重要是，載人航天鼓舞著像我一樣的小學生保持好奇心，勇於追問宇宙的奧秘。當然，航天涉及極高風險，各國亦應在成本控制上保持務實，並互相分享防災科學成果。`
      },
      {
        question: s => `在「${s}」談到的太空探索任務中，你認為載人航天與無人機械人探測各自有什麼獨特價值？若你是一位小太空設計師，最想改良什麼裝備？`,
        strategy: () =>
          '作答步驟：1. 先區分探測器適合危險長期考察，太空人則具備臨場應變與科學洞察；2. 分享一件具體實用的太空安全或環保設計想法；3. 扣連對數理與英文學習的目標。',
        sampleAnswer: () =>
          '探測機械人能替人類先抵達極寒極熱的未知星球收集數據，大大保障生命安全；而人類太空人在現場則能隨機應變處理突發狀況，進行更細緻的實驗觀察，兩者相輔相成。若我設計太空裝備，最想改善太空衣的輕巧隔熱與省電維生循環系統，所以我現在會更努力學好科學常識與英語。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Why do space agencies invest heavily for many years in ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Acknowledge the high cost and long timeline; 2. Explain two benefits (daily spin-off inventions like weather satellites & inspiring curiosity); 3. Mention international teamwork.',
        sampleAnswer: enTopic =>
          `Even though ${enTopic} takes many years and huge budgets, it drives breakthroughs that also help everyday life on Earth, such as better weather forecasts, cleaner solar power, and global communications. Space exploration also inspires young students to stay curious and dream big. At the same time, engineers must test every rocket carefully to keep astronauts safe.`
      },
      {
        question: enTopic => `In ${enTopic}, how should human astronauts and space robots work together?`,
        strategy: () =>
          'Approach: 1. Point out robots handle dangerous high-radiation scouting; 2. Explain astronauts bring creativity and calm judgement; 3. Mention what space subject interests you most.',
        sampleAnswer: enTopic =>
          `For ${enTopic}, space robots and human astronauts each play an essential role. Robots should travel first to examine dangerous environments and build early stations, while human astronauts bring creativity and quick decision-making when unexpected challenges appear. Reading astronomy news always motivates me to work harder in science and maths.`
      }
    ],
    pros: [
      s => `推動「${s}」能突破尖端航天工程與自主科技實力，累積的高精度傳感器、耐極端環境材料及衛星系統日後亦可惠及地球醫療、通訊及防災。`,
      s => `「${s}」這類長遠太空願景能激發青少年對天文、數學及工程的濃厚興趣，鼓勵年輕世代培養勇敢追夢、團隊解難的科研精神。`
    ],
    cons: [
      s => `推進「${s}」面臨極高的資金開支、技術可靠性驗證壓力與發射安全風險，如何在重大科研投入與民生急需之間保持平衡是一大考驗。`,
      s => `若缺乏國際空間站合作與碎片清理共識，「${s}」等各國競爭加速亦可能令近地軌道太空垃圾增加，增加太空環境管理難度。`
    ],
    myViews: [
      s => `我很佩服推動「${s}」的工程師與科學家，即使明知前路困難重重仍願意從零築夢，同時亦期待各國未來能在太空科學上和平協作。`,
      s => `對於「${s}」，我認為基礎太空科學就像為未來埋下希望種子，只要嚴守安全為先與成本紀律，長遠一定能回報整個人類社會。`
    ],
    actions: [
      s => `受「${s}」啟發，我會多閱讀航天及科普讀物、參觀太空館展覽，並把做實驗遇到失敗時「記錄原因、再試一次」的精神放進日常數理學習中。`,
      s => `看過「${s}」後，我立志兼顧中文、英文與 STEM 知識，因為未來的航天科研正需要既懂科學邏輯又能跨國合作的人才。`
    ]
  },
  {
    id: 'wildlife-panda-biodiversity',
    label: '生態保育與瀕危動物守護',
    categoryTag: '環保與氣候',
    keywords: ['生態保育', '大熊貓繁育', '生物多樣性'],
    titleRe: /大熊貓|熊貓|繁育|動物園|野生動物|瀕危|珊瑚|海洋保育|國家公園|生物多樣性/i,
    bodyRe: /大熊貓|熊貓繁育|棲息地|瀕危物種|野生動物|自然保護/i,
    enDefaultTopic: 'returning giant pandas to China and protecting endangered wildlife species',
    summaryFallback: ({ title, regionLabel, sourceName, factCue }) =>
      `綜合${sourceName}報道，${regionLabel}焦點「${title}」再度把公眾目光聚焦於珍稀動物跨國繁育及生態多樣性保育${factCue ? `（歷經${factCue}守護成果）` : ''}。無論是野生棲息地修復還是專業科研合作，保護大熊貓及瀕危動物不僅挽救單一物種，更透過旗艦物種的象徵意義，呼籲全球市民珍惜自然林木與地球共生環境。`,
    summaryExpansion: ({ factCue }) =>
      `多年跨地保育合作${factCue ? `（如過去${factCue}來的悉心照顧與科研記錄）` : ''}見證了野生動物繁育的不易；保護大熊貓與自然棲息地不僅守護生態平衡，更有助培養兒童愛護生命與綠色環保意識。`,
    angles: [
      s => `「${s}」連結珍貴大熊貓故事與國際生態保育合作，面試時切忌只講「大熊貓好可愛」，要緊扣「棲息地保護、生物多樣性及生命尊重」。`,
      s => `藉「${s}」展現宏觀自然視野：大熊貓就像地球生態的友善使者，提醒人類保護森林、河流及不侵擾野生動物棲息地。`
    ],
    zhTemplates: [
      {
        question: (s, _r, cue) =>
          `在「${s}」背後${cue ? `（跨地悉心照料逾${cue}）` : ''}，你認為大熊貓的保育與跨境科研交流對保護自然生態和城市關係有什麼意義？`,
        strategy: () =>
          '作答步驟：1. 說明跨地合作結合醫療及繁育經驗，有效挽救瀕危物種與改善棲息環境；2. 點出大熊貓擔任友誼使者拉近不同地方人民距離；3. 連結愛護動物與護林減廢行動。',
        sampleAnswer: s =>
          `讀到「${s}」令我非常感動，因為照料大熊貓與維持生物基因多樣性需要科研人員日夜付出心血。透過各國動物園與保育基地分享營養、醫療和棲息地管理經驗，珍稀物種才得以健康繁衍；同時，大熊貓亦成為友誼橋樑，讓海外小朋友透過喜愛熊貓開始關心森林保護。作為小學生，我在郊遊行山時會做到愛護草木、帶走自己垃圾，守護自然家園。`
      },
      {
        question: s => `看過「${s}」這則保育新聞後，身為在香港生活的年輕人，我們日常可以如何實踐愛護動物和守護自然環境？`,
        strategy: () =>
          '作答步驟：1. 從認識本地及國家保護物種出發（例如海洋生物、郊野棲息地）；2. 舉出 2 個日常小習慣（郊遊零垃圾、拒買瀕危製品、惜用紙張護森林）；3. 表達尊重生命的心態。',
        sampleAnswer: () =>
          '即使住在繁華城市，我們依然能保護野生動物棲息地。首先，少用即棄紙巾與木製品、珍惜紙張雙面書寫，其實就是幫大熊貓和森林生物保留家園；其次，去郊野公園或沙灘時絕不餵飼野生動物並將垃圾帶回市區回收。我亦很想多參觀香港自然保育展覽與教育館，把保護生物多樣性的意識帶給身邊朋友。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Why are international cooperation and wildlife care so important in news like ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Explain how zoos and scientists share breeding and health expertise; 2. Point out animals help connect people across different countries; 3. Mention protecting forests and habitats.',
        sampleAnswer: enTopic =>
          `Stories about ${enTopic} remind us how valuable teamwork between scientists around the world is for saving endangered animals. Caring for pandas takes years of patience, good nutrition, and protecting natural bamboo forests. Moreover, pandas act as wonderful ambassadors of friendship that teach children everywhere to respect nature and care for living creatures.`
      },
      {
        question: enTopic => `Inspired by ${enTopic}, what small habits can city students practise to protect forests, wildlife, and marine habitats?`,
        strategy: () =>
          'Approach: 1. Link city life to forests/oceans (saving paper, cutting single-use plastic); 2. Share one outdoor habit (never littering or feeding wild animals); 3. Show care for biodiversity.',
        sampleAnswer: enTopic =>
          `Thinking about ${enTopic}, even students living in a busy city like Hong Kong can help protect wildlife habitats every day. First, saving paper by writing on both sides helps protect forests where wild animals live. Second, when my family visits country parks or beaches, we never leave rubbish behind or feed wild animals. Small daily habits truly add up.`
      }
    ],
    pros: [
      s => `從「${s}」可見跨國與內地保育基地合作成效顯著，既結合頂尖獸醫與生態研究提升珍稀物種存活率，亦以大熊貓作為和平友誼使者深化中外民眾環保共識。`,
      s => `關注「${s}」能喚起市民尤其是青少年對保護天然竹林、濕地與生物鏈平衡的關注，令生態教育不再只是課本名詞，而是觸動心靈的真實生命故事。`
    ],
    cons: [
      s => `人工繁育與高規格照料（「${s}」）成本高昂且需長年專業人手；若人類只顧開發土地而未能同步守護野外森林與海洋生態，物種最終仍難完全擺脫危機。`,
      s => `部分市民過分聚焦明星動物觀光熱度（「${s}」），容易忽略同樣需要守護的本土蝴蝶、海豚、珊瑚等常見生態伙伴。`
    ],
    myViews: [
      s => `看過「${s}」，我為保育人員多年的愛心堅持深感敬佩，並相信人類與大自然本應互助共生，守護珍稀生命就是守護我們共同的地球家園。`,
      s => `對於「${s}」，我認為動物保育的最高目標不只是讓牠們可愛地生活於園區，更是透過持續修復野外自然環境，讓各種生物都能安心棲息。`
    ],
    actions: [
      s => `響應「${s}」的保育精神，我會在學校與家中堅持雙面用紙、珍惜食水不浪費，並與家人探索香港郊野及地質公園時遵守自然守則，把垃圾帶走。`,
      s => `受「${s}」啟發，我打算閱讀更多關於野生動物保育與國家公園的圖書，拒吃及拒買受保護物種製品，將尊重自然生命變成日常習慣。`
    ]
  },
  {
    id: 'blood-donation-civic-care',
    label: '義務捐血與生命教育',
    categoryTag: '社區與文化',
    keywords: ['捐血助人', '生命教育', '社區關愛'],
    titleRe: /捐血|輸血|紅十字會|獻血|注入新血|生命課|器官捐贈|急救教育/i,
    bodyRe: /捐血站|輸血服務中心|紅十字會|救三個人|無償捐血|血液如何拯救生命/i,
    enDefaultTopic: 'Hong Kong students visiting a blood donation centre to learn how donating blood saves lives',
    summaryFallback: ({ title, regionLabel, sourceName, factCue }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」介紹學生走出課室參觀捐血站，實地了解無償捐血與輸血流程如何支援醫院病人救治${factCue ? `（一次全血捐獻可幫助挽救多達${factCue}）` : ''}。這堂生動的「課室外生命課」讓青少年打破對抽血的恐懼，學懂社會互助精神及為人設想的公民責任。`,
    summaryExpansion: ({ factCue }) =>
      `這類走出課室的社區生命教育參觀${factCue ? `（了解一次捐獻竟可${factCue}的背後意義）` : ''}，不僅幫同學把生物與科學知識連結生活，更在年輕人心中種下助人無私的公民種子。`,
    angles: [
      s => `「${s}」展現學校透過實地參觀進行「生命與公民教育」，考官很看重同學能否講出「助人的真實意義」及體驗式學習比背書更深刻的體會。`,
      s => `以「${s}」回應社會關愛題：一次無償付出卻可能拯救三個素未謀面的家庭，正好連繫守望相助與勇敢面對成長挑戰的態度。`
    ],
    zhTemplates: [
      {
        question: (s, _r, cue) =>
          `看過「${s}」講述同學參觀紅十字會捐血站${cue ? `（了解到捐一次血可以${cue}）` : ''}，這種「走出課室」的生命教育對你的學習態度和公民責任有什麼啟發？`,
        strategy: () =>
          '作答步驟：1. 肯定走出課室參觀能消除恐懼並把課本知識變立體；2. 分享對無私助人、血液拯救三個生命的感動；3. 講出小六生目前力所能及的關愛行動。',
        sampleAnswer: s =>
          `讀到「${s}」令我印象深刻，因為很多書本學不到的體驗往往來自真實走出課室。同學親眼見到醫護處理血液和幫助病人，才會真正明白短短十多分鐘的無私捐獻就能守護三個家庭。雖然小六學生還未到捐血年齡，但我現在可以透過做校園小幫手、禮讓有需要人士，並保持均衡飲食好好愛惜身體，期望長大後能勇敢去捐血助人。`
      },
      {
        question: s => `像「${s}」這類無償捐血往往需要克服心理緊張去幫助陌生人，如果你身邊有成年朋友或家人害怕捐血，你會怎樣鼓勵他們？`,
        strategy: () =>
          '作答步驟：1. 先同理對方的緊張心情；2. 用科學事實安慰（流程專業安全、不太痛且可挽救多條生命）；3. 分享自己克服緊張面對挑戰的正面方法。',
        sampleAnswer: () =>
          '我會先理解家人怕痛或緊張的心情，再用參觀學到的知識溫柔地告訴他們，其實捐血站有專業護士細心照顧，過程十分安全亦沒有想像中痛，而且一次愛心就能幫到三個急需輸血的病人，是非常有意義的事。當然我也會陪伴他們多喝水休息，就像平日父母鼓勵我面對面試一樣，給予溫暖支持。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `What makes out-of-classroom learning experiences like ${enTopic} so valuable for young students?`,
        strategy: () =>
          'Approach: 1. Compare textbook reading with real-life visits; 2. Highlight empathy and how one small kind act helps several families; 3. Mention how you hope to help others now or later.',
        sampleAnswer: enTopic =>
          `Experiences like ${enTopic} make learning alive in a way textbooks never can. When students visit a real community centre and see how nurses prepare blood safely, fear turns into respect and understanding. Knowing that one small donation can save three lives teaches us caring and courage. Although I am still too young to donate blood, I want to look after my health and serve my community actively.`
      },
      {
        question: enTopic => `Inspired by ${enTopic}, how can primary students help others in their community even before they grow old enough to donate blood?`,
        strategy: () =>
          'Approach: 1. Mention everyday kindness at school and home; 2. Share one volunteering or charity habit (flag selling, helping younger schoolmates); 3. Express readiness for future civic duty.',
        sampleAnswer: enTopic =>
          `Even before reaching the right age in ${enTopic}, students can practise kindness in many simple ways every day. At school, I enjoy helping younger classmates carry heavy books or explaining difficult questions patiently. On weekends, joining charity walks or helping elderly neighbours makes our neighbourhood warmer. When I turn sixteen or eighteen, I hope to be brave enough to donate blood too.`
      }
    ],
    pros: [
      s => `透過「${s}」走出課室體驗，同學能把科學健康常識與「救人生命」的崇高意義緊扣起來，培養勇氣、感謝醫護及熱心助人的公民美德。`,
      s => `推動「${s}」類體驗式參觀有助釐清公眾對醫療及捐血安全的誤解，鼓勵更多健康青年人成年後定期參與無償捐血，穩定醫院血庫保障全港病人。`
    ],
    cons: [
      s => `部分市民與年長一輩對「${s}」仍可能因害怕針頭或擔心健康影響而卻步；加上都市人忙碌及季節交替，社區宣傳與衛生配套必須長期保持親切細緻。`,
      s => `外出考察（「${s}」）需學校嚴謹安排交通及安全人手照顧；同時亦須向未合資格年齡的學生清楚解釋衛生守則，確保活動安全有意義。`
    ],
    myViews: [
      s => `看完「${s}」，我深刻體會到社會的溫暖正正建立於願意為素未謀面的陌生人伸出援手，原來一點勇敢的付出可以改寫幾個家庭的命運。`,
      s => `我非常喜歡「${s}」所展現的戶外學習方式，希望升中後也有機會參加社區機構或醫院義工導賞，用雙腳走進真實社會學習做個有用的人。`
    ],
    actions: [
      s => `受「${s}」感動，我會更珍惜健康飲食、少熬夜多運動保護身體，亦會主動協助學校小同學及參與公益活動，並把「捐一次血救三人」的好故事分享給父母與親友。`,
      s => `在日常生活中，我會實踐「${s}」蘊含的助人精神——搭車時主動讓座、多向保安員與清潔工友問好說多謝，從身邊細微關懷做起。`
    ]
  },
  {
    id: 'culture-heritage-museum',
    label: '文化遺產與博物館交流',
    categoryTag: '社區與文化',
    keywords: ['文化傳承', '博物館', '非遺與絲路'],
    titleRe: /故宮|博物館|非遺|非物質文化遺產|西九|文化區|藝術|展覽|文學|戲曲|館長|絲綢之路|文化遺產|主題遊徑/i,
    bodyRe: /故宮|博物館|非遺|文化遺產|絲綢之路|文物|展品|藝術|文化交流|展覽|館長/i,
    enDefaultTopic: 'preserving cultural heritage and promoting cross-border museum exhibitions',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}近期焦點「${title}」推動地區歷史文物整理、博物館策展交流與跨區域文化遺產路線連結，讓市民及旅客深入探索千年絲綢之路與中華非遺匠心智慧。透過展覽活化與文化地標合作，香港正進一步發揮中外文化藝術交流中心的角色，吸引年輕世代走進博物館親身體驗傳統文化魅力。`,
    summaryExpansion: ({ regionLabel }) =>
      `在${regionLabel}積極促進中外文化交融之際，優質博物館展覽、絲路文物與主題文化遊徑能把厚重歷史化為立體生動的故事，既增強年輕一代的文化自信，亦讓世界看見各地多元包容的文化底蘊。`,
    angles: [
      s => `「${s}」結合香港故宮文化博物館、絲路遺產或大灣區非遺路線，考官期待聽到同學分享一件真心欣賞的文化故事或對「文化如何令城市更有深度」的觀察。`,
      s => `從「${s}」切入文化承傳與國際視野：傳統文物並非只鎖在玻璃櫃，透過創意遊徑與生動導賞能令年輕世代和外國訪客樂在其中。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」後，你認為透過博物館展覽或文物主題遊徑推動文化交流，對年輕人認識歷史和培養國際視野有什麼幫助？`,
        strategy: () =>
          '作答步驟：1. 說明博物館與文化路線把抽象課本歷史變成眼前的真實藝術；2. 分享如何認識本地、中華及世界文明的互鑑交流；3. 舉出一件你想介紹給朋友的本地文化景點或文物故事。',
        sampleAnswer: s =>
          `看到「${s}」，我覺得走進博物館或參與文化遊徑就像坐上時光機，能從古老絲綢、陶瓷和傳統建築親眼看見以前不同地方怎樣互相貿易、互相學習藝術。這不但讓我為博大精深的中華文化感到自豪，也明白尊重各國文化遺產的重要。如果我有外國同學來港，我最想帶他們參觀香港故宮文化博物館，再用英文向他們講解有趣的文物故事。`
      },
      {
        question: s => `面對「${s}」所推動的博物館及文化遺產保育，學校與主辦方可以用什麼新穎方法吸引繁忙的中小學生主動走近傳統文化？`,
        strategy: () =>
          '作答步驟：1. 分析學生覺得歷史展覽較悶的原因（文字多、缺乏互動）；2. 提出 2 個有創意的體驗點子（如 AR 數碼尋寶任務、親子或師生動手工作坊）；3. 談談自己的參與期待。',
        sampleAnswer: () =>
          '許多同學平日較少去博物館，是因為覺得古物離現代生活很遠。我建議策展團隊多加入互動問答遊戲、AR 還原古代情景或手機導賞任務卡，讓同學像玩偵探遊戲般探索文物背後的秘密；學校亦可把文化遊徑變成跨學科考察日，大家邊走邊畫寫筆記。我自己最喜歡參觀後和父母交流最有共鳴的展品細節。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Why is ${enTopic} valuable for helping young people understand history and connect with the world?`,
        strategy: () =>
          'Approach: 1. Contrast lively museum visits with memorizing textbook dates; 2. Mention how shared cultural trails connect HK, the GBA, and global visitors; 3. Name one local cultural spot you enjoy.',
        sampleAnswer: enTopic =>
          `I think ${enTopic} makes history exciting and easy to understand for students. Instead of only memorizing dates from a textbook, seeing real art, ancient tools, or Silk Road objects helps us imagine how people lived and traded centuries ago. I especially enjoy visiting museums in Hong Kong with my family and learning how Chinese traditions connect with cultures worldwide.`
      },
      {
        question: enTopic => `How can museums and schools encourage more teenagers to take part in ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Suggest interactive tools (digital treasure hunts, short audio guides, hands-on workshops); 2. Mention organizing school field trips with fun group projects; 3. Show personal curiosity.',
        sampleAnswer: enTopic =>
          `To make teenagers more excited about ${enTopic}, museums can design interactive treasure hunts, fun smartphone guides, and creative craft workshops where students make their own artwork. Schools can also organize weekend cultural walks so classmates explore together and share photos. When culture feels hands-on and lively, students naturally want to learn more.`
      }
    ],
    pros: [
      s => `推進「${s}」不僅讓珍貴文物與非物質文化遺產獲得妥善修復研究，更能串連大灣區及國際場館展覽資源，使市民及青年人在家門口便能拓闊文化視野。`,
      s => `透過「${s}」等高品質文化合作，城市在繁榮商業以外更添濃厚人文氣息與歷史厚度，亦帶動有素養的文化旅遊，令傳統技藝後繼有人。`
    ],
    cons: [
      s => `策劃「${s}」這類大型展覽及跨區保育路線需長期專業維護及資金投入；若導賞語言過於艱深、欠缺趣味互動設計，便難以吸引青少年自發深入了解。`,
      s => `在推廣文化旅遊與遊徑（「${s}」）的同時，亦須妥善管理人流負荷並防止過度商業化包裝，避免珍貴古蹟及靜謐鑑賞氛圍受破壞。`
    ],
    myViews: [
      s => `我非常喜歡「${s}」，因為每一件文物、每一段文化路線都記錄著前人的智慧與跨民族友誼，認識自身根源能令我們更自信有禮地跟世界對話。`,
      s => `對於「${s}」，我認為文化保育絕不能只有長輩關注，只有讓年輕一代透過親身參與、數碼體驗愛上傳統，寶貴遺產才會真正活起來。`
    ],
    actions: [
      s => `呼應「${s}」，我會在假期與家人重遊或首次參觀香港故宮文化博物館、茶具文物館或歷史古蹟遊徑，並挑一件印象最深的展品整理成筆記作面試分享。`,
      s => `升中後，我期待報名學校的中文、歷史或文化大使學會，嘗試學習如何用生動的中英文向同學和來賓導賞紹介中華文化與香港社區故事。`
    ]
  },
  {
    id: 'cross-border-international-edu',
    label: '跨境升學與國際學校視野',
    categoryTag: '教育與成長',
    keywords: ['升學視野', '多元出路', '國際化教育'],
    titleRe: /赴內地升學|內地升學|日本人學校|國際學校|教育樞紐|海外升學|留學|姊妹學校|跨境學童|大灣區升學|學生.*少[0-9]+成/i,
    bodyRe: /內地升學|教育樞紐|國際學校|日本人學校|外籍學生|生源|多元升學|姊妹學校|跨國交流/i,
    enDefaultTopic: 'diversified regional study pathways and changing international school communities',
    summaryFallback: ({ title, regionLabel, sourceName, factCue }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」引發家長與教育界對跨地域升學出路、學校人口變遷與國際化校園環境的討論${factCue ? `（涉及${factCue}等具體趨勢）` : ''}。無論是支持港生赴大灣區及內地高等院校發展多元專長，抑或關注各地外籍學校與教育樞紐正面對的生源轉變，教育規劃的核心始終在於裝備學生跨文化溝通力與長遠適應能力。`,
    summaryExpansion: ({ regionLabel, factCue }) =>
      `隨著${regionLabel}及鄰近地區家庭流動與發展選擇增多${factCue ? `（包括${factCue}等顯著趨勢）` : ''}，教育政策一方面為年輕人擴展跨境學習與多元升學通道，同時亦考驗學校如何提升教學特色以留住及培育多元生源。`,
    angles: [
      s => `「${s}」反映全球人口流動下多元升學選擇與跨文化學習環境，面試常問同學：「你想在中學培養什麼跨文化能力？未來會否考慮大灣區或海外交流？」`,
      s => `藉「${s}」展示宏觀成長抱負：無論留在香港還是外出交流，主動認識不同文化、掌握兩文三語與開放學習心態才是致勝關鍵。`
    ],
    zhTemplates: [
      {
        question: (s, _r, cue) =>
          `從「${s}」${cue ? `（涉及${cue}）` : ''}反映的多元學習與升學趨勢中，你認為香港中學生應裝備哪些能力來適應更廣闊的區域或國際舞台？`,
        strategy: () =>
          '作答步驟：1. 指出兩文三語溝通能力的重要（廣東話、普通話、英語）；2. 強調跨文化理解與獨立自理生活能力；3. 分享自己升中後主動了解不同地方文化的計劃。',
        sampleAnswer: s =>
          `看到「${s}」，我更明白現代學生的成長舞台不再局限於單一課室。面對大灣區以至國際的多元升學與交流機會，我覺得香港中學生最需要裝備好「兩文三語」的溝通基礎，同時學會獨立整理時間和尊重不同文化習慣。升中後如果有內地姊妹學校考察或海外交流團，我一定會積極參加，親身開拓眼界並結交新朋友。`
      },
      {
        question: s => `如果一位外國轉校生剛來到你的中學，結合「${s}」提醒我們的跨文化環境，你會怎樣幫助他適應校園生活？`,
        strategy: () =>
          '作答步驟：1. 展示熱情歡迎、主動作翻譯或校園導覽的具體善意；2. 邀請一起吃午飯或參加課外學會減輕孤單感；3. 指出互學對方語言與文化是雙向收穫。',
        sampleAnswer: () =>
          '轉去一個全新語言和文化環境一定會有點緊張，如果班上來了一位外國或內地新同學，我會主動用微笑打招呼，帶他認識課室、圖書館和飯堂，並用英語或普通話替他翻譯老師的重要提醒。午飯時我也會邀請他與我們一起傾談，還想教他幾句地道廣東話問候語；同時我也能向他請教當地的校園文化，成為互相學習的好夥伴。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `What skills help students succeed in ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Highlight strong Chinese and English language skills; 2. Emphasise open-mindedness, independence, and respect for different cultures; 3. Mention joining school exchange clubs.',
        sampleAnswer: enTopic =>
          `When thinking about ${enTopic}, strong bilingual communication skills and an open mind matter most. Learning good Chinese and English helps students build friendships and understand different cultures across regions. I also believe independence—such as managing your own study schedule and solving small problems calmly—is essential. In secondary school, I hope to join cultural exchange visits to broaden my horizons.`
      },
      {
        question: enTopic => `Thinking about ${enTopic}, how can schools stay welcoming and inspiring for students from different backgrounds?`,
        strategy: () =>
          'Approach: 1. Suggest buddy programmes and bilingual school notices; 2. Highlight diverse clubs (sports, music, STEM) where everyone connects easily; 3. Share why diversity makes school richer.',
        sampleAnswer: enTopic =>
          `Considering ${enTopic}, schools can welcome students from varied backgrounds by setting up peer buddy systems and offering inclusive sports, arts, and science clubs. Working together in a basketball team or science project helps newcomers feel part of the school quickly regardless of where they came from. Learning alongside classmates with different experiences makes everyone wiser.`
      }
    ],
    pros: [
      s => `「${s}」反映現代教育趨向多元開放，無論為學生開拓內地或海外升學支援，抑或鼓勵各校打造獨特課程魅力，都能讓青年依個人興趣選擇更合適的成長跑道。`,
      s => `透過擴大跨地域教育聯繫（「${s}」），師生能接觸更豐富的科研設施、語言環境與同輩網絡，培養放眼全國與世界的胸襟。`
    ],
    cons: [
      s => `部分外籍與傳統學校面對出生率及外派家庭變動（「${s}」）可能面臨收生壓力與資源調整；另一方面，外出升學的青年亦要適應思鄉情緒、課程銜接及生活獨立挑戰。`,
      s => `若家庭只看重排名而忽略子女真實性格與語文準備，盲目追隨「${s}」相關路徑反而會帶來適應困難，因此需要詳實資訊與適切輔導。`
    ],
    myViews: [
      s => `看過「${s}」，我認為多元教育選擇是一件好事，但無論身處香港還是赴外地學習，保持真誠好奇的心、好好扎穩語文與自理基礎才最受用終身。`,
      s => `對於「${s}」，我期望學校既保留自身文化特色，也能成為歡迎不同背景學生的溫暖共融社區，大家互相切磋進步。`
    ],
    actions: [
      s => `受「${s}」啟發，我每天都會用十分鐘朗讀中英文短文打好雙語基礎，亦正學習自己執拾書包、規劃時間表，提升自理能力為中學新階段與日後交流作準備。`,
      s => `我會多留意關於「${s}」的升學展覽及不同地方校園生活介紹，思考自己的興趣專長，並積極參與校內共融活動，關心新來港或轉校同學。`
    ]
  },
  {
    id: 'ai-energy-climate',
    label: 'AI 算力與能源耗用',
    categoryTag: '科技與AI',
    keywords: ['AI耗電', '綠色算力', '節能環保'],
    titleRe: /(?:AI|人工智能|人工智慧|Gemini|ChatGPT|Claude|算力|大模型|數據中心).*(?:耗電|吃電|電力|能源|用電|散熱|碳排|綠電)|(?:耗電|吃電|電力|能源|用電|散熱).*(?:AI|人工智能|大模型|算力)/i,
    bodyRe: /(?:Gemini|ChatGPT|Claude|AI|數據中心|算力).*(?:耗電|吃電|電力|能源|碳排|用電|千瓦時)/i,
    enDefaultTopic: 'how much electricity generative AI and reasoning models consume',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}近期高度關注「${title}」，透過具體實測指出一般簡短文字問答雖相對省電，但複雜深度推理、多步驟代理及影片圖像生成卻會消耗大量電力。隨著全球數據中心用電急升，如何在享受 AI 帶來的學習與工作便利同時，推動更省電演算法與清潔綠電配套，已成為科技界與環保界的重要共同課題。`,
    summaryExpansion: ({ regionLabel }) =>
      `隨著越來越多學生及機構日常使用聊天機械人與推理模型，${regionLabel}與全球科企正積極研究數據中心節能散熱及潔淨能源發電，提醒大家每一個簡明精準的提問都在為地球減輕隱形能源負荷。`,
    angles: [
      s => `「${s}」將人工智能發展與環境用電扣連，考官十分欣賞學生既懂得善用 AI，又能察覺屏幕背後的隱形電力與環保代價。`,
      s => `透過「${s}」展現跨領域思考：優秀的新一代數碼公民不應盲目濫發重複指令，而要做到「精準提問、節能思考」。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」後，為什麼我們日常隨手向 AI 提問或生成圖片，也要關心背後的電力消耗與環保責任？`,
        strategy: () =>
          '作答步驟：1. 解釋許多用戶以為 AI 在雲端運作就零消耗，其實數據中心伺服器和散熱需大量電力；2. 舉例比較簡單查詞與複雜生成耗電差異；3. 講出自己負責任節能用 AI 的方法。',
        sampleAnswer: s =>
          `以前我以為用手機問 AI 沒有碳足跡，但讀過「${s}」後才明白雲端伺服器和冷卻系統每天都在消耗巨量電力。雖然單次文字提問較省電，但若全球億萬人經常重複生成無謂圖片或叫大型推理模型「聊天玩耍」，累積的電費與碳排放會相當驚人。所以我現在學會「先自己想清楚」，查普通字詞只用字典，真的需要釐清難題才精準問 AI 一次，兼顧學習與環保。`
      },
      {
        question: s => `針對「${s}」揭示的人工智能吃電挑戰，科技公司與政府可以怎樣做才能做到「創科發展」與「綠色低碳」雙贏？`,
        strategy: () =>
          '作答步驟：1. 技術層面鼓勵開發輕巧高效率的本地／節能模型；2. 能源層面配合太陽能、風電等可再生綠電推動數據中心；3. 公眾層面標示用量增加透明環保意識。',
        sampleAnswer: () =>
          '要解決 AI 吃電難題，科技公司和政府可以從三方面著手：第一，研發體積更小、演算效率更高的精簡模型，減少無謂算力浪費；第二，在數據中心選址優先採用太陽能、風電或海水冷卻等綠色能源系統；第三，透明公開不同模型的能耗參考，教育市民及學生分清何時需用高階模型、何時普通搜尋已足夠。這樣便能既享受創科便利，又守護地球氣候。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Why should everyday users care about ${enTopic} when asking AI tools questions online?`,
        strategy: () =>
          'Approach: 1. Explain cloud data centres need massive electricity for servers and cooling; 2. Contrast simple searches with heavy video/reasoning prompts; 3. Share one smart personal habit.',
        sampleAnswer: enTopic =>
          `Reports on ${enTopic} remind us that AI does not run out of thin air—behind every answer are huge data centres needing electricity for power and cooling. While simple text prompts use relatively little energy, millions of unnecessary video or complex prompts add up quickly. That is why I prefer thinking first, checking a regular dictionary for simple words, and only asking AI clear, thoughtful questions.`
      },
      {
        question: enTopic => `How can tech companies solve the environmental challenge raised by ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Power data centres with clean renewable energy like solar and wind; 2. Design smaller, energy-saving chips and software; 3. Encourage smart, purposeful usage among students.',
        sampleAnswer: enTopic =>
          `To tackle ${enTopic}, technology companies need both smarter software and cleaner energy. First, engineers can build lighter AI models that work well without wasting power. Second, governments and companies should power data centres using solar, wind, or other renewable energy sources. Finally, educating students to use AI purposefully rather than for endless fun prompts will also help save power.`
      }
    ],
    pros: [
      s => `「${s}」透過科學數據令大眾看清不同 AI 任務的真實電力成本，促進行業加速研發高效省電晶片、精簡推理模型及液體散熱等低碳綠色技術。`,
      s => `透明公開像「${s}」的能耗評估，讓校方與學生學會按學習難度理性揀選最合適的數碼工具，推動「綠色創科」與環保公民教育並行。`
    ],
    cons: [
      s => `正如「${s}」指出，大型推理模型與代理系統耗電激增，若數據中心繼續高度依賴傳統石化發電，便會為城市電網與全球減碳目標帶來額外重擔。`,
      s => `一般消費者往往因看不到電表跳動而低估「${s}」的隱形環境代價，容易養成過度重複生成測試的浪費習慣。`
    ],
    myViews: [
      s => `看過「${s}」，我認為科技進步應該帶來智慧而不是浪費，所以支持「有需要才用高算力、日常重省電」的聰明數碼生活態度。`,
      s => `對於「${s}」，我相信未來真正頂尖的人工智能公司，必定是那些同時把「節能低碳」寫進核心設計的公司。`
    ],
    actions: [
      s => `受「${s}」提醒，我在查基礎拼寫或簡單英文詞義時會改用輕巧詞典，只在深入整理跨科問題時才精準向 AI 提問一次，同時養成隨手熄燈關機習慣。`,
      s => `關注「${s}」後，我亦會與爸媽討論綠色算力新聞，學習在科技好奇心與保護地球能源之間找到良好平衡。`
    ]
  },
  {
    id: 'ai-healthcare',
    label: '智慧醫療與 AI 健康科技',
    categoryTag: '科技與AI',
    keywords: ['智慧醫療', '醫療AI', '醫護合作'],
    titleRe: /(?:AI|人工智能|人工智慧|機械人|機器人|大模型|演算法|智慧醫療).*(?:醫療|醫院|診斷|臨床|醫護|病變|Healthcare|照護|醫學)|(?:醫療|醫院|診斷|Healthcare).*(?:AI|人工智能|機械人)/i,
    bodyRe: /(?:智慧醫療|醫療 AI|醫學影像|放射科|早期病變|臨床|醫護團隊|Healthcare)/i,
    enDefaultTopic: 'using medical AI and healthcare technology to assist doctors in hospitals',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」展示人工智能與跨界醫療生態系的緊密整合，例如把深層影像分析、健康數據比對及智能診斷輔助引入醫院臨床流程。相關創新有助及早篩查疾病並減輕醫護文書與繁重檢視負擔，讓醫護人員騰出更多時間照顧病人；同時醫療私隱保安與最終人工覆核仍是社會最關心的把關原則。`,
    summaryExpansion: ({ regionLabel }) =>
      `在${regionLabel}醫療需求日增的背景下，人工智能輔助篩查及跨領域數據整合正幫助醫生更快發掘潛在健康風險；然而醫護的關懷同理心與最終臨床責任，依然是機器無法替代的核心價值。`,
    angles: [
      s => `「${s}」是人工智能直接造福生命的代表例子，考官最喜歡聽到學生分析「AI 幫醫生慳時間」與「為何最後必須由人醫生決定與安慰病人」。`,
      s => `討論「${s}」時可強調病人私隱與跨科人材需求——未來智慧醫院需要懂科技與富仁心的醫護攜手合作。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」提到的智慧醫療發展，你認為人工智能可以怎樣幫到繁忙的醫生與病人？又為什麼最終決定仍必須交給醫生？`,
        strategy: () =>
          '作答步驟：1. 肯定 AI 能迅速檢視大量影像數據並減少人手疲勞漏看；2. 指出機器沒有人類情感，且有誤判風險必須臨床覆核；3. 強調醫護對病人的關心安慰不可取代。',
        sampleAnswer: s =>
          `在「${s}」介紹的智慧醫療應用中，AI 就像醫生的超強放大鏡與小幫手，能短時間比對成千上萬張掃描影像，提醒醫生留意微細早期病變，又幫前線節省繁瑣文書時間。不過，人類病況非常複雜且充滿情緒需要，萬一電腦分析出錯便關係性命，所以一定要由經驗豐富的醫生作最後診斷，同時給予病人親切的鼓勵和關懷。`
      },
      {
        question: s => `假如醫院引入更多像「${s}」的智慧醫療系統，我們應該怎樣保障病人的健康資料與個人私隱？`,
        strategy: () =>
          '作答步驟：1. 點出病歷資料屬極度敏感私隱；2. 提出 2 項保障做法（加密及匿名化處理、醫護分級授權、先徵求病人同意）；3. 表達支持在安全規範下推進科技。',
        sampleAnswer: () =>
          '病人的檢查報告和病歷屬於非常私人的資料，絕不能外洩。我認為醫院引入 AI 分析前，必須先為病人姓名、身分證號進行去識別及嚴密加密，並清楚通知病人用途及取得授權，亦要嚴格限制誰可以查閱數據和加強醫院網絡防火牆。當病人感到私隱有保障，便會更有信心配合智慧醫療改善健康。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `How can ${enTopic} support doctors, and why must humans still make the final medical decisions?`,
        strategy: () =>
          'Approach: 1. Describe how AI checks scans quickly and reduces paperwork; 2. Explain AI can still make mistakes and lacks human empathy; 3. Emphasise the doctor-patient trust.',
        sampleAnswer: enTopic =>
          `Projects involving ${enTopic} can be a huge help to busy hospitals because AI compares medical scans very fast and helps doctors spot early warning signs. That saves precious time for healthcare teams. However, computer programs cannot understand human feelings or take moral responsibility. A real doctor must always check the final result, explain it gently to the patient, and show genuine care.`
      },
      {
        question: enTopic => `What privacy rules are essential when hospitals adopt ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Explain medical records are deeply personal; 2. Suggest removing names/IDs, encrypting files, and asking patient consent; 3. Balance innovation with trust.',
        sampleAnswer: enTopic =>
          `Because medical files contain highly sensitive personal information, strong privacy rules are critical for ${enTopic}. Hospitals should encrypt all records, remove patients' names before training computer models, and always ask patients for consent clearly. When families trust that their health data is protected, everyone feels safer welcoming smart healthcare.`
      }
    ],
    pros: [
      s => `落實「${s}」讓臨床醫生多了一位全天候分析數據的智能助手，既能提高早期病變篩查準確度並減輕輪候壓力，亦加速醫工跨域科研突破。`,
      s => `「${s}」的跨域整合有助偏遠或人手緊張的社區診所提升診斷支援質素，讓更多市民尤其是長者獲得及時穩妥的健康照護。`
    ],
    cons: [
      s => `推動「${s}」涉及大量敏銳醫療影像與私隱數據收集，一旦遭遇網絡外洩或演算法偏誤將影響病人安全，加上高階設備昂貴亦可能拉開醫療差距。`,
      s => `若醫護過於依賴電腦建議而疏於仔細問診（「${s}」），反而可能削弱醫患之間的信任與細心臨床判斷。`
    ],
    myViews: [
      s => `我十分支持像「${s}」般把前沿科技用於救死扶傷，只要明確堅持「AI 負責輔助篩查、醫生負責最後把關與關懷」，就能做到安全又有溫度。`,
      s => `看過「${s}」後，我明白健康科技真正厲害之處在於幫助各行各業醫護合作守護生命，讓醫療系統變得既聰明又充滿人情味。`
    ],
    actions: [
      s => `受「${s}」啟發，我認識到未來醫療既需要科學工程人才，更需要細心體貼的醫護人員；我會打好英文、生物常識及數學基礎，多關心身邊人健康。`,
      s => `在日常生活裡，我覺得再厲害的醫療 AI 也不如事前預防，所以我會維持飲食均衡、每天適量運動和充足睡眠，做自己健康的第一責任人。`
    ]
  },
  {
    id: 'ai-governance-safety',
    label: 'AI 治理與數碼安全規範',
    categoryTag: '科技與AI',
    keywords: ['AI監管', '數碼安全', '全球共治'],
    titleRe: /(?:AI|人工智能|人工智慧|OpenAI|大模型|生成式|深度學習).*(?:監管|專責機構|提案|治理|法規|立法|安全|網安|資安|深偽|私隱|風險|規範|標準|倫理|差距|大會)|(?:治理|監管|網安|資安|深偽).*(?:AI|人工智能)/i,
    bodyRe: /(?:聯邦專責機構|AI安全|人工智能安全|全球治理|網安挑戰|深偽|多方共治|監管規則)/i,
    enDefaultTopic: 'setting safety regulations and global governance standards for artificial intelligence',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}近期高度關注「${title}」，探討隨著通用大模型與生成式 AI 影響力急劇擴大，政府、業界及國際社會如何設立專責監管架構與透明安全標準，防範深偽詐騙、網安漏洞及各地數碼鴻溝擴大。各方期待既鼓勵創科健康發展，同時確保兒童、市民與公共安全獲得切實守護。`,
    summaryExpansion: ({ regionLabel }) =>
      `面對 AI 技術日新月異但安全漏洞與發展不均現象漸增，${regionLabel}各界正積極推動清晰法規護欄、科技倫理評審與跨地共治協作，確保人工智能在安全可控的軌道上服務大眾。`,
    angles: [
      s => `「${s}」直擊人工智能治理與網絡安全核心，考官常問「限制與規則會否阻礙創新？」——最佳回應是像馬路交通燈一樣，「清晰規則反而讓人更放心前行」。`,
      s => `從「${s}」看清青年網安挑戰：不單依靠政府立法，中學生自身亦要有核實來源與防範深偽詐騙的敏銳思考力。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」後，你同意為人工智能設立專責監管或安全規則嗎？你認為這樣會否拖慢科技創新？`,
        strategy: () =>
          '作答步驟：1. 明確表態支持合理安全規範，可用「馬路要有紅綠燈與安全帶」作比喻；2. 說明適度規管能避免深偽假消息與私隱外洩，反而提高公眾信心；3. 強調同時保留測試創意空間。',
        sampleAnswer: s =>
          `我非常認同「${s}」所探討的安全監管方向，而且我覺得清晰規則並不會扼殺創新。這就像我們汽車愈開愈快，就愈需要安全帶、紅綠燈和駕駛規則，大家才敢安心上路。如果缺乏 AI 安全標準，假新聞、深偽詐騙或私隱外洩會令市民害怕使用新科技；相反，只要規則清晰透明並兼顧教育測試空間，好科技才走得更長久。`
      },
      {
        question: s => `「${s}」亦提醒我們人工智能發展存在差距與網安隱憂，作為小六升中學生，我們日常上網應如何自保並公平善用科技？`,
        strategy: () =>
          '作答步驟：1. 講出 2 個防假防騙守則（懷疑奇怪語音/影片必先致電家人核實、不隨便公開相片聲音）；2. 談到使用公共學習資源縮短資訊差距；3. 主動與父母師長溝通。',
        sampleAnswer: () =>
          '在 AI 網安挑戰下，我學識第一守則就是「有疑問先核實、不隨便上載個人樣貌和聲音」。如果網上見到同學或親友看似講奇怪說話的短片，千萬不要急著轉發或相信，一定要透過電話直接求證。另外，我覺得學校圖書館和免費公共課堂能幫助不同家庭背景的同學學習正確用 AI，減少數碼差距。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Why are clear rules important for ${enTopic}, and do regulations help or slow down innovation?`,
        strategy: () =>
          'Approach: 1. Compare AI safety rules to traffic lights and seat belts; 2. Explain safety standards build public trust and protect children from fake media; 3. Keep room for creative research.',
        sampleAnswer: enTopic =>
          `I believe ${enTopic} helps healthy innovation rather than slowing it down. Think of cars: faster cars need clear traffic lights and seat belts so drivers feel safe on the road. Without safety rules for AI, deepfake scams and privacy leaks would make people distrust new tools. Smart guidelines protect citizens—especially children—while letting responsible engineers create useful inventions.`
      },
      {
        question: enTopic => `Considering ${enTopic}, what smart habits should teenagers practise to stay safe online?`,
        strategy: () =>
          'Approach: 1. Verify shocking news or unfamiliar messages from reliable sources; 2. Protect personal photos, voices, and passwords; 3. Talk openly with parents or teachers if unsure.',
        sampleAnswer: enTopic =>
          `Thinking about ${enTopic}, young students should never believe everything we see online immediately. If a video or message looks surprising, I always check trustworthy news websites before sharing it. I also avoid uploading personal photos or school details to unknown apps, and I ask my parents whenever something online feels suspicious.`
      }
    ],
    pros: [
      s => `推動「${s}」有助為飛速演進的大模型設立明確安全底線與責任追蹤機制，有效打擊深偽詐騙並幫助弱勢地區縮小數碼落差，令全社會安全受惠。`,
      s => `在「${s}」推動多方共治框架下，政府、科企與教育專家能及早對話協作，既減少潛在風險爭議，亦提升家長和市民對創科產品的信任度。`
    ],
    cons: [
      s => `由於技術更新往往比法例起草更迅速，「${s}」若各地標準互不協調，可能出現監管空白地帶，亦可能令規模較小的創科初創企業承擔沉重合規成本。`,
      s => `條文管制再嚴密（「${s}」），若缺乏深入校園與家庭的資訊素養教育配合，青少年仍難以獨立辨別經過精心包裝的數碼陷阱。`
    ],
    myViews: [
      s => `針對「${s}」，我認為自由創新與安全治理並不矛盾——正如交通規則令汽車更安全一樣，良好守則能確保 AI 始終服務人類的安全、公平與尊嚴。`,
      s => `我支持及早在「${s}」上加強全球溝通合作，因為網絡沒有國界，只有各國共同訂下誠信與安全的合作底線，科技差距才不會變成新的不公平。`
    ],
    actions: [
      s => `結合「${s}」的提醒，我會記緊上網時「不隨便上傳自己與同學照片、不輕信來歷不明的 AI 音訊影片」，遇到疑問主動向父母或老師查證。`,
      s => `我建議學校多配合「${s}」舉辦案例互動講座，教導大家認清深偽技巧與假資訊套路，亦盼望能把免費易用的安全學習工具分享給更多同學。`
    ]
  },
  {
    id: 'ai-chip-geopolitics',
    label: 'AI 晶片競爭與自主創科',
    categoryTag: '科技與AI',
    keywords: ['AI晶片', '算力競爭', '科技自主'],
    titleRe: /(?:晶片|芯片|輝達|NVIDIA|算力管制).*(?:管制|出口|國產|規避|制裁|美國|封鎖|禁令|資料中心|炮灰|AI企業)|(?:管制|規避|國產).*(?:晶片|芯片|AI)/i,
    bodyRe: /(?:先進\s*AI\s*晶片|算力管制|租用資料中心|國產晶片|AI\s*晶片出口|輝達|Nvidia)/i,
    enDefaultTopic: 'international AI chip supply restrictions and local semiconductor innovation',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}焦點新聞「${title}」關注先進人工智能晶片供應受限下，科技企業一方面透過跨境租用算力中心維持研究進度，一方面積極思考本土晶片研發與生態兼容挑戰。事件突顯高階算力與半導體工藝已成為影響 AI 演進的關鍵基石，促使各界探討自主研發、合作互信及技術實效的重要性。`,
    summaryExpansion: ({ regionLabel }) =>
      `先進運算晶片正猶如數碼時代的精密引擎；面對外圍供應調整與市場對技術成熟度的要求，${regionLabel === '人工智能' ? '全球' : regionLabel}科技企業如何既腳踏實地克服設計與穩定性挑戰、又保持技術交流，成為各界討論焦點。`,
    angles: [
      s => `「${s}」把國際新聞與科學硬件製造結合，考官期望小六生能用生活比喻看懂「為什麼晶片這麼重要？」以及「遇困難時自主創科同時也要務實打好基本功」。`,
      s => `討論「${s}」時無須捲入複雜商業術語，可強調科研不能靠取巧或短期捷徑，需要誠實面對品質挑戰並靠團隊長時間鑽研突破。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」後，為什麼一塊小小的電腦晶片會對現今的人工智能發展如此重要？這對青少年學習數理創科有什麼啟發？`,
        strategy: () =>
          '作答步驟：1. 用淺白比喻解釋晶片是 AI 的「大腦引擎」，影響訓練速度與用電效率；2. 點出核心技術研發艱辛、沒有捷徑，必須穩定可靠才獲用家信任；3. 連結自己打好數理基礎的態度。',
        sampleAnswer: s =>
          `讀到「${s}」令我明白，原來強大的人工智能不只需要聰明軟體，還要靠高精密度的晶片作為心臟和引擎，才能高速處理海量資料。新聞反映先進晶片研發非常困難，不能靠急就章，必須靠工程師踏實改進品質和穩定度，才有信心被人採用。這啟發我學習科學與數學時不能偷懶跳步，要靠自己把基本原理打得穩穩妥妥。`
      },
      {
        question: s => `針對「${s}」談及先進科技獲取受限的挑戰，你認為科研團隊與企業應該靠「踏實創新」還是「尋找漏洞」應對？為什麼？`,
        strategy: () =>
          '作答步驟：1. 堅定指出規避漏洞只是權宜之計且可能帶來合規與穩定風險；2. 強調長遠必須投入基礎科研、培育人才與加強正當合作；3. 扣連面對讀書難題時的誠實堅持態度。',
        sampleAnswer: () =>
          '我覺得尋找漏洞最多只能救急一時，卻不能帶來真正持久的成功，甚至可能引發信任和安全危機。無論一間公司還是整個團隊，面對限制時最重要是誠實找出自己產品的不足，集中資源投資基礎科學、優化算法效率並用心培育年輕工程人才。就像做學習專題遇到困難，花心機查資料改良方法，實力才會真正屬於自己。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Why do computer chips matter so much in ${enTopic}, and what lesson does this give young science learners?`,
        strategy: () =>
          'Approach: 1. Compare microchips to the engine inside an AI system; 2. Explain building reliable hardware takes real scientific patience rather than shortcuts; 3. Connect to studying STEM steadily.',
        sampleAnswer: enTopic =>
          `News about ${enTopic} teaches me that computer chips act like the powerful engine behind smart AI software. Even the best ideas need reliable, fast chips to run smoothly. Because designing advanced chips takes years of testing and honest improvement, there are no shortcuts to true quality. As a student, this inspires me to build a solid foundation in maths and science step by step.`
      },
      {
        question: enTopic => `When facing challenges in ${enTopic}, why is patient research better than taking risky shortcuts?`,
        strategy: () =>
          'Approach: 1. Explain shortcuts hurt long-term trust and safety; 2. Emphasise investing in engineers, smarter algorithms, and fair collaboration; 3. Relate to honest problem-solving in school.',
        sampleAnswer: enTopic =>
          `In ${enTopic}, taking shortcuts may seem fast, yet it often causes reliability or legal risks later. True progress comes from honest research—training talented engineers, testing hardware patiently, and improving software design step by step. In schoolwork too, working steadily through a difficult problem teaches far more than rushing for an easy answer.`
      }
    ],
    pros: [
      s => `聚焦「${s}」令市場更深切意識到核心半導體與算力基建的戰略價值，促使科研機構加大在精密設計、軟硬件配合及基礎理學教育的長遠投資。`,
      s => `外圍競爭與考驗（「${s}」）有時亦能推動工程團隊探索更省算力的新演算法與替代技術路線，避免過度依賴單一供應來源。`
    ],
    cons: [
      s => `正如「${s}」反映，若供應爭端或技術不成熟問題持續，不僅會推高企業運算成本與合規風險，亦可能拖慢全球科學研究界交流與普惠應用步伐。`,
      s => `急於求成而未解決兼容及品質問題（「${s}」），容易令技術開發者失去信心，證明精密產業不能靠口號，必須以嚴謹測試說服市場。`
    ],
    myViews: [
      s => `看過「${s}」，我覺得高科技世界既要有自立自強、踏實解決品質問題的志氣，長遠更應推動公平開放的科學交流合作，讓好技術共同造福社會。`,
      s => `對於「${s}」，我更深刻明白「台上一分鐘，台下十年功」的道理，所有看得到的 AI 奇蹟背後，其實靠無數科學家踏實打磨每個細節。`
    ],
    actions: [
      s => `受「${s}」啟發，我會在日常常識與數學課保持好奇與耐性，遇到難題一步一步寫清推導過程，同時多關注科普新聞，認識現代科技產品的製造故事。`,
      s => `看過「${s}」後，我亦明白自己手中的電子器材集結了全球精密工藝，因此會好好愛惜保護，絕不隨便浪費或攀比新機。`
    ]
  },
  {
    id: 'ai-efficiency-hardware',
    label: 'AI 算力效益與電子設備消費',
    categoryTag: '科技與AI',
    keywords: ['AI效能', '舊晶片升級', '精明消費'],
    titleRe: /(?:AI|人工智能|算力|大模型|影片生成|短劇|邊緣\s*AI).*(?:舊晶片|Token|低成本|漲價|產能|半導體|手機|電腦|主機|硬件|硬體|人機介面|算力底座|效率)|(?:晶片|芯片|產能|漲價|舊晶片).*(?:AI|算力)/i,
    bodyRe: /(?:五年前舊晶片|Token\s*用量|算力狂潮|晶片產能|邊緣\s*AI|算力底座|電腦、手機|漲價潮)/i,
    enDefaultTopic: 'optimizing AI software on older chips and balancing hardware supply for everyday devices',
    summaryFallback: ({ title, regionLabel, sourceName, factCue }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」討論當前 AI 算力與晶片分配的兩面動向${factCue ? `（包括利用${factCue}等新趨勢）` : ''}：一方面部分領域湧現晶片搶貨引發個人電腦、手機價格波動；另一方面亦出現透過優化調度與精明算力設計，讓較舊硬件依然能流暢運行創科應用。這種對比引發公眾思考如何提升運算效率並減少電子換代浪費。`,
    summaryExpansion: ({ factCue }) =>
      `事件顯示優化軟件算法與算力調度${factCue ? `（例如成功以${factCue}支援運行）` : ''}可大幅降低對昂貴新硬件的依賴；這既有助緩解晶片產能緊缺下的加價潮，亦啟發使用者善用現有設備、減少電子垃圾。`,
    angles: [
      s => `「${s}」點出「聰明軟件設計如何釋放舊硬件潛力」與「晶片產能分配對日常家電手機的連鎖影響」，考官非常喜歡同學連繫到「善用資源與理性消費」。`,
      s => `從「${s}」切入實用思維：最強未必等於必須買最貴最新，透過改善學習或工作方法，現有器材一樣能發揮精彩表現。`
    ],
    zhTemplates: [
      {
        question: (s, _r, cue) =>
          `在「${s}」${cue ? `（涉及如${cue}的實際技術表現）` : ''}中，你認為我們該一味追求購買最新最貴的科技器材，還是先思考如何把現有設備用得更有智慧？`,
        strategy: () =>
          '作答步驟：1. 點出軟件優化與好好調度能讓舊設備發揮高效價值；2. 分析盲目換機不僅加重家庭開支，更會製造大量電子廢物；3. 舉出自己愛惜文具或平板電腦的做法。',
        sampleAnswer: s =>
          `讀過「${s}」讓我非常驚喜，原來只要懂得優化調度與算法設計，不一定要最頂級的最新設備，一樣可以把工作做得流暢出色。這放在日常生活也一樣受用：電子產品不停加價，而且製造與棄置電腦手機會污染環境，所以我們沒必要看到新款就搶著換。平時我會定期清理平板電腦空間、小心保護屏幕電池，把現有學習器材用得久又發揮最大作用。`
      },
      {
        question: s => `如果因為 AI 算力熱潮帶動電腦、手機等電子產品加價（「${s}」），你認為學校和家庭可以怎樣協助學生減少科技負擔？`,
        strategy: () =>
          '作答步驟：1. 肯定按需要添置與共享學校電腦室／平板借用計劃；2. 提出保養維修、二手循環或雲端工具減低硬件門檻；3. 強調讀書核心仍在於人的專注與思維。',
        sampleAnswer: () =>
          '如果電子設備成本變高，學校可以設立平板或手提電腦借用計劃，並好好保養校內電腦室設施，讓每位同學在課堂都能公平使用學習。而在家裡，我會與父母理性商量，只挑選切合學習需要、耐用易維修的型號，亦可多利用紙本筆記和圖書館實體書搭配網上資源，這樣即使不用最昂貴設備，一樣能保持優異學習效果。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `What practical lesson about spending wisely and reducing electronic waste can students learn from ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Highlight how smarter software lets older hardware keep working well; 2. Mention higher device costs and e-waste problems; 3. Describe taking good care of your own laptop or tablet.',
        sampleAnswer: enTopic =>
          `I find news about ${enTopic} very inspiring because it proves smarter software can make older hardware useful for longer. Replacing phones and computers too quickly wastes family money and creates harmful electronic waste. Instead of always chasing the newest gadget, I try to clean unused files, keep a protective case on my tablet, and focus on using my current tools well for schoolwork.`
      },
      {
        question: enTopic => `In ${enTopic}, why is smart problem-solving often more important than owning the newest or most expensive gadget?`,
        strategy: () =>
          'Approach: 1. Contrast chasing expensive tools with improving your own skills and methods; 2. Give an example from studying or creative projects; 3. Encourage resourcefulness.',
        sampleAnswer: enTopic =>
          `As shown in ${enTopic}, clever organization and efficiency often beat simply buying more expensive machines. The same idea applies to our studies: having a fancy tablet cannot replace a neat study timetable, curiosity, and careful thinking. Learning to do good work with simple, well-kept tools makes students much more adaptable and responsible.`
      }
    ],
    pros: [
      s => `從「${s}」可見算力優化及新一代邊緣技術雙線推進，一方面鼓勵開發者設計更輕量省電的軟件，延長舊器材壽命；另一方面亦促進人機互動配件穩步升級。`,
      s => `討論「${s}」讓公眾明白算力投資與消費電子市場環環相扣，促使科技企業重視效率提升，幫助更多學校與大眾以合理成本享用智能工具。`
    ],
    cons: [
      s => `在算力狂潮下（「${s}」），晶片產能若過度偏向大型資料中心，可能直接令普通家庭購買學生電腦及手機的開支上升，同時加劇電子器材淘汰速度與環保負擔。`,
      s => `部分宣傳只著重技術參數（「${s}」），卻較少提醒用戶過頻生成娛樂內容或頻繁換機背後的資源浪費問題。`
    ],
    myViews: [
      s => `看過「${s}」，我更相信「效能優化、物盡其用」才是最值得學習的創科智慧——不盲目追求最新規格，而是懂得如何讓現有工具發揮最佳效果。`,
      s => `對於「${s}」，我認為科技界與消費者都應攜手兼顧公平與環保，避免因晶片爭奪而令基本數碼學習器材變得讓基層家庭難以負擔。`
    ],
    actions: [
      s => `響應「${s}」帶來的啟發，我會更愛惜保護家中的電腦與電子書器材，定期清理與保養電池，並堅持先把專題大綱整理妥當再使用工具，減少無謂消耗。`,
      s => `我亦會與父母分享「${s}」的科技省思，購買電子用品時實行「看實際需要、重耐用壽命、支持循環回收」三原則，做個理智又環保的小消費者。`
    ]
  },
  {
    id: 'ai-robotics-industry',
    label: '機械人與未來職場協作',
    categoryTag: '科技與AI',
    keywords: ['機械人應用', '人機協作', '未來技能'],
    titleRe: /人形機械人|機械人高峰會|機器人|自動駕駛|無人機|工業機械人|投資回報|產業落地/i,
    bodyRe: /人形機械人|機械人進入|自動駕駛|智慧工廠|服務機械人|自動化設備/i,
    enDefaultTopic: 'intelligent robots entering everyday workplaces and community services',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}近期高度關注「${title}」，聚焦機械人與自動駕駛等人工智能終端如何從科研實驗室走向真實商業與公共服務場景，在智慧物流、危險巡檢及精密輔助上發揮所長。社會同時熱烈探討人機協作的職場趨勢：當機器接手高危重複任務，人類該如何培育創意與情感溝通等難以替代的核心優勢。`,
    summaryExpansion: ({ regionLabel }) =>
      `目前${regionLabel}不少科研團隊與高峰論壇正推動機械人走向安全落地與實際應用；面對自動化浪潮，教育界一致認為學生更須磨練同理心、藝術靈感與跨界創意思考。`,
    angles: [
      s => `「${s}」聚焦智能機械人走進真實生活與工作場景，考官最常追問：「未來哪些工作可放心交給機械人？哪種人類特質永遠不會被取代？」`,
      s => `藉「${s}」展現前瞻職業視野：人機拍檔重點在於讓機械承擔危險繁重工作，讓人類騰出精力發揮創意與溫暖關懷。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」談及機械人走入不同生活與工作場景，你認為未來有哪些工作適合交由機械人做？哪些事一定要由人類親自做？`,
        strategy: () =>
          '作答步驟：1. 指出高危、高溫、極重複或需精密重複搬運的工作適合機械人；2. 說明教師輔導、醫生安慰病人、社工關懷與藝術原創必須靠人類同理心；3. 總結人機合作理念。',
        sampleAnswer: s =>
          `在「${s}」提到的機械人發展中，我覺得火災救援勘察、高空外牆清潔或工廠重複搬運都很適合交給機械人去做，能大大減低工友受傷風險。相反地，中小學老師鼓勵同學建立自信、醫護安慰害怕的病人、社工聆聽長者心聲，以及充滿真摯情感的音樂創作，就一定要由人類完成。我希望人類和機械人做拍檔，把更多時間留給關愛與創意。`
      },
      {
        question: s => `面對像「${s}」這類自動化科技越來越普及，你認為小六學生升上中學後應著重培養什麼能力才不怕被科技取代？`,
        strategy: () =>
          '作答步驟：1. 提出三項核心能力（好奇創意思維、團隊溝通領導、終身學習適應力）；2. 結合學校活動舉例（參加學會、演說、STEM 小組解難）；3. 表達積極迎接未來的自信。',
        sampleAnswer: () =>
          '面對自動化時代，單靠死記硬背已經不夠，我認為小學生升中後最要裝備三樣能力：第一是自己思考解決陌生難題的創意；第二是和不同性格同學分工溝通的合作精神；第三是對新事物保持好奇，主動終身學習新技能。所以升中後我很想多參加科學專題與朗誦辯論訓練，讓自己既懂用科技又擅長與人真誠溝通。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `As ${enTopic} grows, which tasks should robots do and which roles should always belong to humans?`,
        strategy: () =>
          'Approach: 1. Give examples of dangerous or heavy repetitive tasks suited for robots; 2. Highlight human warmth, teaching, caring, and creativity; 3. Describe humans and robots working as a team.',
        sampleAnswer: enTopic =>
          `Thinking about ${enTopic}, robots are wonderful for dangerous or heavily repetitive tasks like firefighting inspection, disaster rescue, or carrying heavy warehouse boxes safely. However, caring jobs—such as comforting patients in hospital, mentoring students, or creating heartfelt art—must always belong to humans because machines lack real empathy. I see robots as helpful assistants rather than replacements for people.`
      },
      {
        question: enTopic => `How can students prepare themselves today for a future with ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Focus on creativity, teamwork, and clear communication; 2. Mention learning basic coding or STEM logically; 3. Emphasise kindness and lifelong curiosity.',
        sampleAnswer: enTopic =>
          `To prepare for a future shaped by ${enTopic}, students should develop skills that machines cannot copy easily: creative thinking, teamwork, and warm communication. Learning basic logic and science in school also helps us understand how smart tools work. Most importantly, staying curious and eager to learn new things will help us stay confident in any future career.`
      }
    ],
    pros: [
      s => `推進「${s}」能讓智能機械人在火災搶險、精密檢測、長者送物及港口物流等場景發揮所長，既守護前線人員安全，又幫助城市紓緩老齡化人手緊張。`,
      s => `區域協作開展「${s}」有助科研團隊共享真實應用測試場地，加速把大學實驗室的工程發明轉化為實惠可靠的民生便利工具。`
    ],
    cons: [
      s => `隨著「${s}」逐步商業落地，部分重複性工種可能面臨轉型調整，社會與企業須及早協助員工學習操作及維護新裝備，避免出現結構性失業焦慮。`,
      s => `高階機械系統研發與保安成本龐大（「${s}」），一旦感應器出錯便可能發生安全碰撞，因此在走進公共街道與校園前必須通過極嚴謹安全認證。`
    ],
    myViews: [
      s => `我樂見「${s}」帶動科技改善危險工種的工作環境，但深信無論機械人變得多靈巧，人類獨有的真誠同理心、道德判斷與文化創造力永遠無可替代。`,
      s => `對於「${s}」，我認為「人機協作」才是最理想的未來方向——機器負責苦工與效率，人類專注思考、關懷他人及創造更美好的社區。`
    ],
    actions: [
      s => `面向「${s}」展示的未來趨勢，我會在中學積極投入 STEM 創作和小組匯報訓練，既學習編程與工程邏輯，亦鍛煉清晰友善的表達力與合作精神。`,
      s => `看到機械人在生活中越來越常見（「${s}」），平日遇到生活小困難時我會先主動思考設計改良方法，培養手腦並用的創意解難習慣。`
    ]
  },
  {
    id: 'ai-education-learning',
    label: 'AI 學習與資訊素養教育',
    categoryTag: '科技與AI',
    keywords: ['AI學習', '數碼素養', '學術誠信'],
    titleRe: /(?:AI|人工智能|人工智慧|生成式).*(?:寫作|批改|功課|溫習|課堂|教學|學習|素養|校園AI|中學生|小學生)|校園禁手機|資訊素養/i,
    bodyRe: /(?:輔助寫作|AI學習|生成式內容|學生使用|學術誠信|課堂|校園.*AI|溫習)/i,
    enDefaultTopic: 'students using generative AI tools responsibly to assist their studies',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」討論中小學校如何引導學生合理使用人工智能與數碼器材輔助溫習，同時嚴守學術誠信與防止過度依賴。專家普遍認同「簡單一刀切禁止」未必能應對未來需要，更重要的是培養同學先獨立動腦思考、善用 AI 作查對教練及核實資料真偽的良好習慣。`,
    summaryExpansion: ({ regionLabel }) =>
      `在${regionLabel}學校界逐步引入智能學習指引的過程中，老師與家長愈發強調「人腦主導思考、AI 協助改錯檢核」的原則，既發揮二十四小時個人化學習優勢，亦避免抄襲並保障足夠專注及休息時間。`,
    angles: [
      s => `「${s}」貼近同學日常功課與溫習經驗，面試官最常問「你有用過 AI 溫習嗎？」——回答重點必須清晰界定「學習教練」與「代做抄襲」的界線。`,
      s => `從「${s}」展示高年級自律態度：工具本身無分好壞，關鍵在於用家能否抵制偷懶誘惑，把省下來的時間用來加深思考。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」後，假如考官問你在溫習或寫作時會怎樣善用 AI 工具而又不會影響獨立思考，你會分享什麼實際原則？`,
        strategy: () =>
          '作答步驟：1. 堅決指出「絕不用 AI 直接寫好整篇作文或抄答案」的誠信底線；2. 具體分享「先自己列出大綱初稿 -> 請 AI 檢查文法或提供反方靈感 -> 自己決定如何修改」；3. 強調必定核對資料來源。',
        sampleAnswer: s =>
          `正如「${s}」提醒我們的原則，我認為 AI 只能做「溫習小教練」而非「代做功課機器」。平時寫英語短文或整理常識專題時，我一定會先自己思考大綱和親筆寫出初稿，然後才請 AI 幫我找出拼字或時態錯誤，並參考它提出的改良建議，最後自己再思考改寫並核對事實。這樣既學到新詞彙，思考肌肉亦不會因為偷懶而退化。`
      },
      {
        question: s => `關於「${s}」涉及的校園數碼與 AI 使用規範，你較贊成學校全面禁用電子工具，還是訂立清晰守則引導自律？為什麼？`,
        strategy: () =>
          '作答步驟：1. 點出全面禁止短期看似整齊但不能教會學生在真世界抗誘惑；2. 分析「訂立明確時段＋老師引導資訊素養」既能利用好工具又能練自律；3. 講出自己溫習收好手機的習慣。',
        sampleAnswer: () =>
          '我更贊成訂立清晰守則教導學生自律，而不是完全一刀切禁用。因為未來中學和工作都充滿數碼工具，如果小時候完全隔絕接觸，升上中學或出社會後面對誘惑反而更容易沉迷。因此校內可以在課堂按老師指示有限度使用電子學習，非使用時間收進書包；像我在家溫習時亦堅持把手機放書房外，確保專心致志。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `How do you practise ${enTopic} without hurting your own independent thinking or honesty?`,
        strategy: () =>
          'Approach: 1. State clearly that copying AI answers is wrong; 2. Explain your two-step habit (draft first on your own, then use AI for grammar tips and fact-checking); 3. Value learning from mistakes.',
        sampleAnswer: enTopic =>
          `When thinking about ${enTopic}, I treat AI like a helpful study coach rather than a machine that writes homework for me. Whenever I write an English paragraph, I first brainstorm ideas and write the whole draft myself. Only after finishing do I ask an AI tool to point out grammar mistakes or suggest clearer words, and I always check facts carefully. That keeps my thinking sharp and honest.`
      },
      {
        question: enTopic => `Why do teachers still play an irreplaceable role when schools explore ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Acknowledge AI gives instant tips anytime; 2. Highlight teachers understand your personality, notice effort, and encourage you warmly; 3. Connect to real classroom teamwork.',
        sampleAnswer: enTopic =>
          `Although ${enTopic} gives instant study explanations, teachers will always be irreplaceable. A real teacher notices when a student feels shy, encourages them with a warm smile, and understands how to explain things specifically for each classmate. Classrooms also let friends debate, laugh, and grow together, which no computer screen can ever recreate.`
      }
    ],
    pros: [
      s => `落實「${s}」能讓同學隨時隨地按個人程度複習英語對話、問清數理步驟，減輕不同起點的學習焦慮，亦幫助教師騰出時間關注同學品德及深度思辨互動。`,
      s => `推動校園學習理解「${s}」，使學生在安全受指導的環境下早一步練習判斷網訊真偽、標註參考出處，提前裝備日後中學所需的研究素養。`
    ],
    cons: [
      s => `推展「${s}」若缺乏誠信規範及家長陪伴，部分學生可能偷懶直接複製 AI 文字交功課，不僅令大腦惰於思考，亦易受「模型錯覺」產生的錯誤資料誤導。`,
      s => `長期盯著電子屏幕使用學習軟件（「${s}」），若忽略戶外休息與實體紙本閱讀，容易造成視力疲勞與專注力零碎化。`
    ],
    myViews: [
      s => `我很認同「${s}」背後的教育原則——科技永遠是陪跑教練，只有自己動手構思、犯錯、修改再查證，知識才會真正刻進自己腦海。`,
      s => `對於「${s}」，我覺得學校應與家長緊密溝通，把自律守則變成日常習慣，同時多鼓勵面對面口語交流和紙本書閱讀。`
    ],
    actions: [
      s => `實踐「${s}」的正面精神，我做中英文寫作練習時會堅持「先手寫或自擬草稿、再求校對建議、核對事實出處」，溫習時更把不必要電子通知全部靜音。`,
      s => `面對「${s}」所示的學習轉變，我每天亦保留廿分鐘看實體中文和英文圖書的習慣，保持沉浸閱讀的專注力與文字語感。`
    ]
  },
  {
    id: 'environment-green-city',
    label: '環保減廢與綠色低碳轉型',
    categoryTag: '環保與氣候',
    keywords: ['綠色減碳', '惜食減廢', '氣候行動'],
    titleRe: /環保|氣候|碳中和|減碳|回收|廚餘|走塑|新能源|電動車|太陽能|風電|綠化|節能|水資源|極端天氣|厄爾尼諾/i,
    bodyRe: /環保|氣候變化|碳排放|減廢|廚餘機|綠在區區|走塑|可持續發展|清潔能源|早期預警/i,
    enDefaultTopic: 'reducing waste, promoting clean energy, and building climate-resilient communities',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」聚焦城市應對氣候變化、減少固體廢物及擴大再生清潔能源的實質進展。無論是社區完善智能回收配套，還是國際合作加強極端天氣防災預警與能源轉型，綠色措施的成功都既需政策與科技支援，更離不開每個家庭每天從「源頭惜物減廢」做起。`,
    summaryExpansion: ({ regionLabel }) =>
      `隨著極端天氣更頻繁出現，${regionLabel}正加快推動低碳基建、社區回收網絡與公眾環保教育；每位同學從自備水樽、光盤惜食等身邊小事開始實踐，正是改變城市碳足跡的起點。`,
    angles: [
      s => `「${s}」連結宏觀氣候環保政策與市民生活習慣，升中面試必看「源頭減廢」及小六學生每天做得到的具體低碳行動，切忌口號化。`,
      s => `藉「${s}」展示平衡思維：推行綠色設施初期或會帶來短暫不便與成本，但長遠對下一代健康與減少防災代價至關重要。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」這則環保或氣候消息，除了政府提供配套外，你認為小六學生與學校日常可以如何從「源頭」減少浪費和碳排放？`,
        strategy: () =>
          '作答步驟：1. 指出單靠事後回收並不足夠，從源頭少買少用（「減量先於回收」）更關鍵；2. 分享 2 個你在校或家裡實踐的綠色習慣；3. 講出呼籲朋友一起參與的方法。',
        sampleAnswer: s =>
          `讀到「${s}」，我更明白面對環境與氣候挑戰，除了政府建好配套，我們每個人每天從源頭減廢同樣重要。例如在學校和外出時，我堅持自備水樽與摺疊環保袋，買午飯或叫食物時一定量力而為做到「光盤行動」不留廚餘。在家裡，我亦和父母把乾淨膠樽及紙包飲品盒洗淨送到「綠在區區」回收儲分，並提醒大家離開房間時隨手關燈，聚沙成塔保護地球。`
      },
      {
        question: s => `推行像「${s}」這類環保措施時，有時市民會覺得習慣不便或成本上升，你會怎樣看待這個矛盾並鼓勵身邊人支持？`,
        strategy: () =>
          '作答步驟：1. 先同理市民剛開始轉變時確實會有一點適應難度；2. 對比短期小不便與極端天氣、污染帶來的長遠沉重代價；3. 分享循序漸進且有趣的親子環保做法。',
        sampleAnswer: () =>
          '我覺得剛改變生活習慣時覺得少許不便非常正常，就像一開始練習自備餐具偶爾會忘記帶。但是比較起隨手棄置造成海洋塑膠污染，或全球氣候暖化帶來的極端暴雨酷熱，少許準備其實非常值得。我會從最容易的步做起，例如在書包長放一個輕便環保袋，並多讚賞家人做乾淨回收的付出，大家慢慢養成習慣後就會覺得自然又開心。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `After reading about ${enTopic}, what practical eco-friendly habits can students practise at school and home?`,
        strategy: () =>
          'Approach: 1. Explain reducing waste at the source is better than throwing away or recycling alone; 2. Give two specific daily habits (reusable bottle, finishing meals); 3. Encourage family teamwork.',
        sampleAnswer: enTopic =>
          `News about ${enTopic} shows that protecting our planet starts with simple daily choices. Instead of using disposable cups or wasting food, I bring a reusable water bottle to school every day and try to finish all food on my plate. At home, my parents and I wash and sort plastic bottles for recycling centres, and we switch off lights and air conditioners when leaving a room.`
      },
      {
        question: enTopic => `Why do some green policies in ${enTopic} take patience at first, and how can cities help families adapt smoothly?`,
        strategy: () =>
          'Approach: 1. Admit changing old habits takes time; 2. Suggest convenient facilities and clear friendly education; 3. State why long-term health outweighs minor inconvenience.',
        sampleAnswer: enTopic =>
          `People sometimes find changes in ${enTopic} slightly inconvenient at first because breaking old habits takes time. To help families adapt smoothly, cities should make recycling stations clean and convenient and explain the benefits clearly to children at school. Even small efforts feel easy once they become daily routines, and a cleaner city benefits everyone's health in the long run.`
      }
    ],
    pros: [
      s => `推進「${s}」能顯著減少溫室氣體排放與垃圾堆填壓力，逐步改善空氣及生活環境質素，並推動再生能源與綠色社區設施走入千家萬戶。`,
      s => `透過「${s}」展開廣泛環保教育與防災準備，不僅提高社會應對極端天氣的韌性，亦讓下一代從小建立愛護地球的責任與行動力。`
    ],
    cons: [
      s => `轉型落實「${s}」初期往往面對設施興建投資、市民適應改變或清潔衛生維護壓力，必須確保便利性與對長者、基層家庭的輔助支援充足。`,
      s => `若只重宣傳口號而欠缺源頭減量配合（「${s}」），一旦市民熱度減退，設施使用率或分類清潔品質便可能下降。`
    ],
    myViews: [
      s => `我堅定支持「${s}」，雖然綠色生活有時要多花一分鐘準備水樽和清理回收物，但為了守護青山綠水與全球氣候安全，這是非常值得的付出。`,
      s => `對於「${s}」，我相信「減廢先於回收，源頭做起最關鍵」，當政府配套便利加上市民真心配合，環保便會成為城市最美的日常。`
    ],
    actions: [
      s => `呼應「${s}」，我每天自備水樽與餐具、點餐不浪費，每週跟父母將清潔可回收物帶到社區回收站並減少不必要開冷氣。`,
      s => `看過「${s}」後，我打算在中學參與環保學會或擔任班級環保大使，設計有趣的海報提醒同學雙面用紙、節約電力和珍惜食物。`
    ]
  },
  {
    id: 'education-campus-growth',
    label: '全人教育與校園多元發展',
    categoryTag: '教育與成長',
    keywords: ['全人教育', '自主學習', '課本外體驗'],
    titleRe: /教育|課程|學校|學生|大學|中學|小學|閱讀|圖書館|書展|課本|獎學金|技能大賽|STEM|STEAM|考評|幼兒/i,
    bodyRe: /教育局|課程|學生|校園|閱讀|課本|STEM|STEAM|技能大賽|多元發展|教學/i,
    enDefaultTopic: 'broadening educational opportunities beyond textbooks to support student growth',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}近期焦點「${title}」關注教育制度優化與學生全人培養方向，涵蓋課程減負、閱讀習慣推廣、多元升學及職業技能與創科培養等關鍵環節。教育界指出，優質學習不應只局限於背誦課本分數，更應培養同學主動探索、時間規劃及把所學結合社區生活的跨學科能力。`,
    summaryExpansion: ({ regionLabel }) =>
      `在${regionLabel}積極推動多元學習與全人教育的環境下，政府與學校透過優化教學材料及拓展實踐舞台，幫助同學發揮學術以外的創意及手作專長，自信迎向未來人生階段。`,
    angles: [
      s => `「${s}」圍繞校園政策與多元能力培養，考官常看小六同學能否從「分數以外」談論學習熱情、閱讀收穫與平衡時間管理的做法。`,
      s => `藉「${s}」自然聯繫自己的升中目標：期待在中學嘗試什麼跨科活動或學會，遇困難時又會如何主動請教與進步？`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」探討的教育發展，除了讀好課本取得好成績外，你認為中學教育最應培養學生什麼重要能力或品格？`,
        strategy: () =>
          '作答步驟：1. 肯定課本打底重要，再提出兩項關鍵延伸能力（自主閱讀思考＋團隊抗逆力）；2. 結合自己小學高年級一次課外專題或閱讀經驗說明收穫；3. 展望中學新生活目標。',
        sampleAnswer: s =>
          `讀過「${s}」，我認為好學校除了幫學生打好中英數知識基礎，更要培養我們自主探究的好奇心、堅毅抗逆力與誠懇待人的品格。例如小五小六時我參與小組專題研習，第一次搜集資料時頻頻碰壁，但跟組員分工查書、改進簡報後居然大受老師讚賞，讓我體會到合作與不放棄的快樂。升上中學後，我期待一邊規劃好溫習時間表，一邊參加閱讀和科學學會發展多元潛能。`
      },
      {
        question: s => `如果要配合「${s}」的精神減輕同學不必要的學業壓力並提升學習趣味，你有什麼小建議？你自己平日又如何平衡功課與休息？`,
        strategy: () =>
          '作答步驟：1. 提出具體校園建議（減少機械抄寫、多跨科實作／遊戲閱讀分享）；2. 分享自己有效率管理時間的做法（先難後易＋用計時器遠望休息）；3. 強調健康休息能令學習更專注。',
        sampleAnswer: () =>
          '我建議老師可以減少重複機械抄寫功課，加入更多分組小討論、圖書館好書推介或戶外考察，讓大家更有動力主動發問。至於我自己平日平衡功課與休息的秘訣，是放學回家休息十分鐘吃點水果後，先做最花腦力的數學和作文，並遵守「專注四十分鐘、遠望舒展十分鐘」的節奏，完成清單後便開心地閱讀課外書或運動。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Inspired by ${enTopic}, what important skills or habits should students develop outside regular textbooks?`,
        strategy: () =>
          'Approach: 1. Mention curiosity, independent reading, and teamwork beyond exam marks; 2. Share one personal example from a project, club, or book; 3. Connect to your secondary school goal.',
        sampleAnswer: enTopic =>
          `Reading about ${enTopic} reminds me that education is about more than textbook grades. Outside regular exams, students need strong reading habits, teamwork, and confidence to try new things. Last year, working with friends on a science poster taught me how to listen carefully and solve problems patiently. When I enter secondary school, I hope to manage my study time well and explore reading and STEM clubs.`
      },
      {
        question: enTopic => `How do you personally balance busy homework with hobbies and rest while welcoming improvements like ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Explain creating a realistic after-school timetable; 2. Mention taking short eye/stretch breaks and turning off distractions; 3. State how exercise keeps your mind fresh.',
        sampleAnswer: enTopic =>
          `While schools work on improvements like ${enTopic}, students also learn how to manage their time wisely. After school, I take a short rest and finish harder homework first with my phone put away. Every forty minutes, I look out the window to rest my eyes. Once my tasks are done, enjoying music, reading, or running keeps me cheerful and ready for the next school day.`
      }
    ],
    pros: [
      s => `推動「${s}」有助引導教育界跳出單一操練框架，既讓不同性向的學生在學術、技能或創科領域建立自信，亦減輕無謂負擔讓同學重拾真誠學習樂趣。`,
      s => `「${s}」所倡議的教學優化與課外視野結合，讓學生在真實閱讀、實踐及朋輩交流中鍛煉獨立思考，長遠更勝過死背答案。`
    ],
    cons: [
      s => `教育優化在推行初段（「${s}」）往往考驗前線老師設計新教材的額外工作量；若同時出現太多校外比賽及活動而欠妥善輔導，亦容易增添家長和學生時間壓力。`,
      s => `推動電子與多元教育政策（「${s}」）時須同時照顧基層家庭資源與學生語文閱讀深度的保持，避免過度追求花巧形式而忽略基礎鞏固。`
    ],
    myViews: [
      s => `我很支持「${s}」朝著多元且重質素的方向發展，深信每個人都有獨特亮點，最理想的教育是幫同學發掘專長同時享受每天成長進步的過程。`,
      s => `對於「${s}」，我認為好學生的秘訣在於「有計劃、重閱讀、肯發問」，懂得平衡努力溫習與健康作息才能行穩致遠。`
    ],
    actions: [
      s => `配合「${s}」的成長方向，我正練習自己訂立每日溫習清單與閱讀計劃，每天至少讀二十頁課外中文或英文書，並勇於在課堂舉手發問與分享意見。`,
      s => `展望升中生活，我期待參加校隊、服務隊或創科小組，與新同學一起實踐「${s}」般既有深度又快樂的多元成長體驗。`
    ]
  },
  {
    id: 'health-sports-wellbeing',
    label: '體育運動與身心健康',
    categoryTag: '身心健康',
    keywords: ['主動健康', '體育精神', '減壓作息'],
    titleRe: /(?:運動|體育|主動健康|健康生活|奧運|全運會|精神健康|心理健康|睡眠|飲食|減壓|視力|體能|跑步|體育園)(?!.*文化遺產)/i,
    bodyRe: /主動健康|體育盛事|啟德體育園|身心健康|運動習慣|減壓|睡眠|近視防控|體育精神/i,
    disqualify: /文化體育局.*文化遺產|文化遺產交流活動/i,
    enDefaultTopic: 'promoting regular physical activity, mental wellbeing, and active health among young people',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」倡議市民及青少年建立「主動健康」與規律運動生活文化，推動身體鍛煉融入社區及校園日常。專家指出，高小及中學生面對升學及課業壓力，唯有養成充足睡眠、均衡飲食及穩定戶外運動習慣，同時懂得向師長傾訴心事，方能在健康身心的支持下保持專注與樂觀抗逆力。`,
    summaryExpansion: ({ regionLabel }) =>
      `面對學業壓力和日常長時間觀看電子屏幕的隱憂，${regionLabel}各方正推動更多「體育＋健康」社區活動；養成主動鍛煉及規律休息習慣，正是一切長遠學習與快樂成長的基石。`,
    angles: [
      s => `「${s}」聚焦身心健康與體育運動精神，考官最喜歡聽到小六生分享自己真實的運動經歷（例如輸贏體會或怎樣透過運動舒緩緊張）。`,
      s => `以「${s}」切入時間與健康管理：讀書和休息絕不是敵人，有運動和好睡眠的大腦反而記得更快更清楚。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」提倡的健康與體育理念，在面對緊湊測驗及升中準備壓力時，你平時怎樣保持運動習慣並照顧好情緒健康？`,
        strategy: () =>
          '作答步驟：1. 肯定健康作息能提升記憶和專注力，並非浪費溫習時間；2. 具體分享 1 項自己喜歡的運動及減壓好習慣（如深呼吸、與父母散步聊天）；3. 總結身體與情緒一樣重要。',
        sampleAnswer: s =>
          `讀到「${s}」令我很有共鳴，因為我切身感受到健康與讀書效率密不可分。測驗前我如果坐在書桌太久反而會腦袋打結，這時候我會放下課本去跳繩十五分鐘或到樓下跑跑步，流汗過後再回來溫習通常特別清晰！若感到心情緊張，我會做深呼吸並主動向爸爸媽媽分享感受，保持早睡習慣，照顧好身心才最有力量迎接每次挑戰。`
      },
      {
        question: s => `你認為推動「${s}」這類體育或主動健康活動，怎樣能鼓勵平日不太愛運動的同學也願意踏出第一步？`,
        strategy: () =>
          '作答步驟：1. 分析部分同學抗拒運動的原因（怕輸、怕累或只顧玩手機）；2. 建議從趣味非競爭性雙人／團體遊戲開始（如與好友行山、校園趣味運動日）；3. 強調重在享受過程而非必須奪獎。',
        sampleAnswer: () =>
          '有些同學不喜歡運動，可能是怕跑得慢被笑或覺得單調吃力。我建議學校和家庭可以從「無壓力、重樂趣」的方式入手，例如約三五知己週末去行山野餐、在午息加入雙人花式跳繩或羽毛球體驗，並不時給大家熱情鼓勵，讓大家明白運動是為了開心和強健體魄，不是只為爭第一名。只要找到喜歡的方式，人人都可以享受健康生活。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Inspired by ${enTopic}, how do you balance busy schoolwork with regular exercise and rest?`,
        strategy: () =>
          'Approach: 1. Explain exercise actually improves concentration and reduces exam stress; 2. Share your favourite sport or break routine; 3. Mention sleeping early and limiting screen time.',
        sampleAnswer: enTopic =>
          `Reading about ${enTopic} reminds me that taking care of our bodies helps our minds work much better. During busy test weeks, studying nonstop only makes me tired, so I take short breaks to jump rope, run outside, or stretch my arms. Playing sports with friends also lifts my mood immediately. By putting away screens before bedtime and sleeping on time, I wake up refreshed for school.`
      },
      {
        question: enTopic => `What important personal values besides physical strength can students learn through ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Mention teamwork, resilience when losing, and fair respect for teammates and opponents; 2. Share a small sports lesson; 3. Connect to overcoming study challenges.',
        sampleAnswer: enTopic =>
          `Beyond strong muscles, ${enTopic} teaches students valuable life lessons like teamwork, honesty, and resilience. In school team games, I learned to cheer for teammates, accept defeat politely, and practise harder after a loss instead of giving up. That positive attitude helps me just as much when facing tough maths problems or preparing for interviews.`
      }
    ],
    pros: [
      s => `推動「${s}」不僅能幫助市民及學生增強體能、改善視力和睡眠質素，更能藉團隊運動與社區體育盛事鍛煉抗逆力、體育精神與愉快正向的心境。`,
      s => `將「${s}」的「主動健康」概念帶入生活，有助扭轉「生病才看醫生」的被動心態，促使家庭共同養成少久坐、多流汗、勤護眼的好風氣。`
    ],
    cons: [
      s => `即使清楚「${s}」的重要，現代青少年仍普遍面對課業補習繁忙與電子娛樂吸引等阻力，不少港童每日運動時間仍未達世衛標準。`,
      s => `若缺乏社區免費運動場地輪候方便與多元趣味設計（「${s}」），不擅長競技運動的同學容易被邊緣化，難以持續參與。`
    ],
    myViews: [
      s => `我非常贊同「${s}」強調把健康握在自己手裡的理念——青春時期打好身心底氣，比多操一兩份補充練習對長遠人生更加寶貴。`,
      s => `對於「${s}」，我認為運動最大的收穫不在獎盃數量，而在於揮汗時釋放的笑容，以及跌倒後肯拍拍塵再站起來的勇氣。`
    ],
    actions: [
      s => `響應「${s}」，我承諾每日安排至少三十分鐘跳繩、跑步或球類運動，保持充足九小時睡眠，並做到溫習四十分鐘後必定遠望休息護眼。`,
      s => `面對升中準備的小壓力，我會多與父母去郊外行山呼吸新鮮空氣（「${s}」），並學習以微笑及積極話語面對困難。`
    ]
  },
  {
    id: 'diplomacy-global-coop',
    label: '國際合作與多邊對話',
    categoryTag: '社區與文化',
    keywords: ['國際協作', '跨界交流', '世界視野'],
    titleRe: /峰會|外交|會見|晤|國際刑警|聯合國|合作|協議|公約|多邊|全球|夥伴關係|G20|APEC|代表團|論壇/i,
    bodyRe: /國際峰會|執法機構|外交|合作夥伴|多邊|聯合國|會見|高層論壇|全球挑戰/i,
    enDefaultTopic: 'strengthening international cooperation, mutual understanding, and joint problem-solving',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」關注不同國家及專業團隊加強高層溝通、跨地協作與分享創新實踐。無論面對跨境網絡治安防護、公共健康抑或教育與創科發展，各地領袖及業界代表皆指出唯有秉持互相尊重與求同存異的合作精神，建立信任分享經驗，方能有效應對無國界的全球新挑戰。`,
    summaryExpansion: ({ regionLabel }) =>
      `這則來自${regionLabel}的外交及國際協作消息說明，憑藉務實溝通與善用專業創新工具分享成功實踐，各方能夠化挑戰為共贏機會，香港亦得以發揮聯繫國家與世界的重要平台作用。`,
    angles: [
      s => `「${s}」反映全球互聯與專業協作大勢，考官常看學生能否用平和理性的雙贏角度談論國家間交流、合作以及香港的國際聯繫角色。`,
      s => `從「${s}」延伸至日常小組做專題：大至跨國合作、小至班級討論，懂得細心聆聽並尊重彼此優點才能共同成功。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」反映的國際會議與多邊協作，你認為不同國家與城市加強溝通分享經驗為什麼對解決現代問題這麼重要？`,
        strategy: () =>
          '作答步驟：1. 指出氣候、網安、治安、AI 與疾病等當代問題均無國界，單靠一地難獨力應對；2. 說明互相分享創新工具與經驗能少走冤枉路；3. 舉香港扮演聯通橋樑為例。',
        sampleAnswer: s =>
          `從「${s}」可見，現今世界面臨的許多難題例如網絡罪案、氣候變化與公共健康都跨越國界，單靠一個地方很難獨自解決。不同國家和城市透過高峰會坐下來對話並分享最新數碼工具及安全經驗，大家可以互相取長補短、減少誤會，一齊找出更好的解決辦法。香港擁有兩文三語優勢與專業服務人才，正好能擔當連接內地與國際交流的重要橋樑。`
      },
      {
        question: s => `「${s}」展現了各方「求同存異」的合作精神，這對於你升上中學參加小組作業或校際活動時與隊友溝通有什麼啟發？`,
        strategy: () =>
          '作答步驟：1. 連結大型合作與校園小組共同點（意見難免不同）；2. 分享如何先專心聆聽、整合大家優點分配任務；3. 強調互相信任及負責任完成自己部分。',
        sampleAnswer: () =>
          '即使在國際峰會上大家背景各異，仍然可以靠理性溝通合作，這跟我做小學專題小組很相似。每次組員對題目意見不一，我會先耐性聽完每位同學的想法，再跟大家選出最合理的方案，把找資料、畫圖和演講的工作按各人專長合理分工。只要彼此信任、各自負責任完成本份，小組作品往往比一個人做精彩得多。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Why is ${enTopic} necessary for solving modern challenges like cyber safety, climate change, and innovation?`,
        strategy: () =>
          'Approach: 1. Point out global issues cross borders; 2. Explain sharing ideas and good technology helps every city improve faster; 3. Mention Hong Kong acting as a friendly bridge.',
        sampleAnswer: enTopic =>
          `Events involving ${enTopic} matter deeply because major challenges today—such as online crime, climate change, and health—do not stop at city borders. When leaders and experts meet respectfully to share research and digital safety tools, communities learn faster and avoid repeating mistakes. Hong Kong's bilingual citizens and open outlook also help connect Mainland China with global partners.`
      },
      {
        question: enTopic => `What habits help young students practise the spirit of ${enTopic} in daily school group work?`,
        strategy: () =>
          'Approach: 1. Listen kindly to classmates with different ideas; 2. Share tasks fairly according to each friend’s strengths; 3. Stay polite and supportive.',
        sampleAnswer: enTopic =>
          `Just like countries working together in ${enTopic}, students can practise teamwork every day during group projects. First, listening politely when classmates have different ideas prevents arguments. Second, dividing tasks fairly—letting good writers draft and artistic friends design slides—helps everyone shine. Good communication always turns a small team into a stronger one.`
      }
    ],
    pros: [
      s => `透過「${s}」建立對話橋樑與資訊共享網絡，能加速跨地創新經驗傳播、增強跨境治安或科研協作信心，促進更和平互信的長遠發展環境。`,
      s => `香港專業代表參與像「${s}」的國際盛會，讓本地與國家發展成就走向世界，同時吸收全球前沿實踐標準提升城市綜合競爭力。`
    ],
    cons: [
      s => `跨國及跨區協作在「${s}」落實時，往往受各地法例文化、利益立場及技術標準不一所掣肘，需要漫長耐性磨合與持續跟進對話。`,
      s => `外界有時擔心高層會議（「${s}」）簽署合作方向後若欠具體時間表與追蹤機制，成果便未必能迅速惠及基層市民的日常生活。`
    ],
    myViews: [
      s => `看過「${s}」，我深信「多對話總比對立好」，只要各方懷著真誠尊重、相互學習的態度溝通，總能找到共同利益與令市民受惠的合作點。`,
      s => `對於「${s}」，我期盼自己將來能憑著流利中英文及開放國際視野，為推動跨文化理解與社會建設盡一分心力。`
    ],
    actions: [
      s => `受「${s}」啟發，我會用心練好中文、普通話及英語，多閱讀不同國家的歷史與地理文化書藉，培養不帶偏見、樂意欣賞多元差異的世界心態。`,
      s => `在學校擔任組長或小組員時，我會緊記「${s}」的合作精神——先聆聽、善分工、守承諾，以行動建立大家對我的信任。`
    ]
  },
  {
    id: 'economy-trade-transport',
    label: '經濟活力、旅運與城市發展',
    categoryTag: '社區與文化',
    keywords: ['經濟動能', '城市交通', '旅運復甦'],
    titleRe: /招商|引資|駐港公司|航空|客量|旅遊|高鐵|港鐵|鐵路|交通|經濟|貿易|自貿|盛事|免簽|消費|市場/i,
    bodyRe: /駐港公司|招商引資|航空旅客|雙向旅遊|高鐵|新列車|公共交通|自貿|免簽政策|經濟活力/i,
    enDefaultTopic: 'rebounding travel, business investment growth, and green urban transport',
    summaryFallback: ({ title, regionLabel, sourceName, factCue }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」反映當地營商吸引力、跨境航空鐵路客運與旅遊交往正持續展現強勁動能${factCue ? `（有關數據指標錄得${factCue}）` : ''}。企業增設辦事處及便利簽證航權措施不僅創造多元工作職位與跨地消費交流，亦推動城市升級環保鐵路、旅客配套與好客有禮文化。`,
    summaryExpansion: ({ factCue }) =>
      `這股強勁動能${factCue ? `（相關指標反映${factCue}的活躍規模）` : ''}意味著更多國際商務與旅遊人流重返城市；同時考驗各地如何在追求經濟與客量增長之餘，維持高效率綠色交通、友善城市秩序與社區生活空間平衡。`,
    angles: [
      s => `「${s}」把宏觀經濟或旅遊數據扣連城市生活，考官最喜歡聽到同學同時談出「機遇（職位、多元文化）」及「承載力（交通擠迫、環保與好客態度）」。`,
      s => `藉「${s}」展現身為東道主的公民責任：作為香港小學生，怎樣用日常小禮貌令海內外朋友感到香港既高效又溫暖？`
    ],
    zhTemplates: [
      {
        question: (s, _r, cue) =>
          `從「${s}」${cue ? `（錄得${cue}）` : ''}可見投資與旅運往來漸趨活躍，這為香港及青少年帶來什麼正面機遇？城市同時又要留意哪些承載壓力？`,
        strategy: () =>
          '作答步驟：1. 指出吸引企業與旅客能帶來多元化就業、課外實習與城市活力；2. 客觀提醒人流增加可能影響公共運輸擠迫與居住物價環保；3. 講出好客有禮的小學生行動。',
        sampleAnswer: s =>
          `看到「${s}」顯示大家對經濟與交往充滿信心，對香港絕對是好消息，因為更多公司來港設點與旅客到訪能創造多元化新職業，令我將來選擇更廣；大家免簽去旅遊交流亦令眼界更開闊。不過人多時，地鐵與熱門景點難免擠迫並增加垃圾處理壓力，所以需要做好智慧分流、發展環保交通，同時靠每位市民展現耐性有禮。`
      },
      {
        question: s => `配合「${s}」呈現的城市活力與跨地交往，我們日常乘坐公共交通或遇到遠道而來的訪客時，可以如何當好一位有禮貌的「香港小大使」？`,
        strategy: () =>
          '作答步驟：1. 舉例分享搭港鐵/巴士讓座及保持車廂安靜整潔的日常禮儀；2. 講出如遇問路可用中英雙語清晰微笑指路；3. 表達真心喜愛介紹香港獨特之美。',
        sampleAnswer: () =>
          '其實做「香港小大使」不需要做什麼大事，從每天生活細節就能做到。搭港鐵和巴士時，我會先讓有需要的長者、小朋友下車並保持車廂整潔安靜；如果在街上見到遊客拿著地圖找地鐵站或景點，即使有點害羞我亦會鼓起勇氣微笑用英語或普通話指路。一份真誠友善的幫忙，往往比任何宣傳片更能留住訪客的美好回憶。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `What opportunities and city planning challenges come with ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Describe positive jobs and cultural connections; 2. Mention balancing crowded streets, housing costs, and cleanliness; 3. Suggest greener public transport.',
        sampleAnswer: enTopic =>
          `News about ${enTopic} brings exciting opportunities because active business and travel create diverse jobs and help people from different places understand each other better. However, rapid growth can also bring crowded trains, higher prices, and extra rubbish. Therefore, a successful city needs clean green public transport, polite manners, and careful planning so local residents still enjoy a comfortable life.`
      },
      {
        question: enTopic => `With ${enTopic}, how can young students act as polite ambassadors for their home city?`,
        strategy: () =>
          'Approach: 1. Practise good manners on trains and in public places; 2. Offer simple friendly directions when guests look lost; 3. Share one local landmark or snack you love introducing.',
        sampleAnswer: enTopic =>
          `With ${enTopic} connecting more people, young students can be friendly city ambassadors every single day. On the MTR and buses, giving up seats to elderly passengers and keeping noise low shows kindness and respect. If visitors look lost, offering clear directions with a warm smile makes a huge difference. I also love recommending Hong Kong's country trails and dim sum to guests.`
      }
    ],
    pros: [
      s => `「${s}」反映的正面數字有助帶動商業投資、青年多元就業與跨區民間往來，亦促使公共交通與旅遊基建持續升級，為城市維持強大競爭活力。`,
      s => `更頻密的交流（「${s}」）打破地域與想像距離，讓兩地及各國家庭透過實地走訪了解彼此真實生活文化，促進更穩健友好的經濟環境。`
    ],
    cons: [
      s => `人流與投資急速增長（如「${s}」）亦可能為核心區交通、居住負擔與郊野城市清潔帶來額外考驗，需兼顧中小商戶支援與本地居民日常生活空間。`,
      s => `若城市只顧追逐短期客量或商業指標（「${s}」），卻忽略服務質素、公平機會與可持續低碳環保，吸引力便難以長久維持。`
    ],
    myViews: [
      s => `我樂見「${s}」帶來繁榮朝氣，因為這代表我們年輕人日後擁有更寬廣的發展舞台；但我始終覺得城市最珍貴的是人情味、禮貌秩序與宜居環境。`,
      s => `對於「${s}」，我認為經濟與旅運增長就像長跑，既要有吸引外界前來的魅力，更要細心照顧好本地社區長者及基層家庭的生活便利。`
    ],
    actions: [
      s => `配合「${s}」所示的開放城市形象，我搭交通工具一定排隊守禮、不喧嘩及愛護車廂清潔，遇上有需要幫助的路人亦會主動伸出援手。`,
      s => `我亦會多了解與「${s}」相關的香港基建發展和地理常識，好好準備英文與普通話會話，期待將來自信向各地朋友介紹香港。`
    ]
  },
  {
    id: 'science-research-stem',
    label: '前沿科研與科學探索精神',
    categoryTag: '科技與AI',
    keywords: ['科學研究', 'STEM探索', '實驗精神'],
    titleRe: /科研|實驗室|發明|海洋探索|生物科技|低空經濟|薄膜|量子|材料科學|創新科技/i,
    bodyRe: /研究團隊|大學研製|科學家|實驗成果|新材料|突破技術/i,
    enDefaultTopic: 'scientific breakthroughs and student innovation in science and technology',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」介紹科研人員透過長時間假設、實驗與反覆調整所達成的創新成果，展現基礎科學轉化為改善城市環保、生活便利及醫療質素的強大力量。科學界強調，優秀發明往往經歷無數次失敗才能站上成功台階，培養青年求真求實的實驗精神與團隊毅力尤為重要。`,
    summaryExpansion: ({ regionLabel }) =>
      `這項來自${regionLabel}的前沿研發進展現了從實驗室一步步走進日常民生的可能性；背後的嚴謹查證與不怕重做精神，亦正是同學探索數理科技科目時最值得效法的核心態度。`,
    angles: [
      s => `「${s}」展示科研工作者求真、耐煩與把科學理論轉化為解決現實難題的創意，非常適合連結自己動手做常識／科學實驗的經驗。`,
      s => `以「${s}」回答創科學習問題：實驗失敗不可怕，每次失敗記錄其實都在幫我們排除錯誤答案、一步步走近正確方法。`
    ],
    zhTemplates: [
      {
        question: s => `看過「${s}」這項科學研究突破，為什麼社會值得長期投入時間與資源支持未必立刻有商業回報的基礎科研？`,
        strategy: () =>
          '作答步驟：1. 解釋許多今天日用品（如互聯網、太陽能板、醫藥）當年都源自看來冷門的基礎研究；2. 點出團隊合作耐性與求真精神的長遠價值；3. 表達支持鼓勵青少年嘗試科學探索。',
        sampleAnswer: s =>
          `讀到「${s}」讓我深感佩服，因為所有能幫到我們生活的新發明，起初幾乎都要靠大學和實驗室進行漫長而看似沒有即時收入的基礎科研。就像手機觸控屏幕、醫療掃描儀，當年都是由研究人員多年重複嘗試才研究出來的成果。如果社會只重視快賺錢而不肯支持科研，日後就不會有新的技術突破。作為學生，我希望在日常科學課學會耐心觀察與求證。`
      },
      {
        question: s => `受「${s}」團隊勇於嘗試的精神啟發，當你做科學實驗、製作專題或溫習數理遇上失敗阻滯時，你通常會怎樣面對？`,
        strategy: () =>
          '作答步驟：1. 承認第一次挫敗感，再強調冷靜檢查哪個步驟出錯；2. 說明翻查書本、請教老師同學及把錯題整理成「寶藏筆記」；3. 分享堅持調整後成功解題的開心感受。',
        sampleAnswer: () =>
          '我做科學或數學題第一次出錯時，心裡難免也有點氣餒，但會提醒自己所有科學家都要經過失敗才成功。這時我會深呼吸冷靜下來，從頭核對步驟或實驗條件在哪一環偏離了，有疑問就拿著草稿去請教老師及討論。我還會把做錯的原因記進「錯題寶藏筆記」提醒自己，當最後親手解決難題的一刻，那份滿足感比一次做對還要強烈。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Why is long-term support for ${enTopic} worth investing in, even when results take years to appear?`,
        strategy: () =>
          'Approach: 1. Explain today’s everyday inventions started as patient laboratory experiments; 2. Highlight long-term benefits in environment, medicine, or transport; 3. Show curiosity to learn science.',
        sampleAnswer: enTopic =>
          `Supporting ${enTopic} is deeply worthwhile because almost every helpful invention we use today—from clean water filters to smartphones—started with years of patient laboratory research. Scientists cannot expect instant success; they test, observe, and improve step by step. Encouraging young students to ask "why" and keep experimenting prepares our city for future problems we have not even seen yet.`
      },
      {
        question: enTopic => `Inspired by ${enTopic}, how do patience and learning from failed experiments help students in school?`,
        strategy: () =>
          'Approach: 1. Treat mistakes as useful clues rather than reasons to quit; 2. Explain checking what went wrong and trying another way; 3. Give a small maths or science project example.',
        sampleAnswer: enTopic =>
          `Just like researchers behind ${enTopic}, students improve most when we treat mistakes as helpful clues rather than reasons to give up. Last term, my small science circuit refused to light up at first, so I carefully checked every wire and discovered a loose battery connection. Solving problems with patience and curiosity makes both science projects and daily studying much more rewarding.`
      }
    ],
    pros: [
      s => `支持「${s}」不僅能孵化具備國際影響力的原創科學成果，為乾淨水源、新能源或環保建築找出新解方，更能帶動本地中學高小深化 STEM 探究氛圍。`,
      s => `「${s}」展示產學研跨界合作的力量，讓課室與實驗室內的創新思維真正走到街坊生活中發揮實用價值。`
    ],
    cons: [
      s => `推進「${s}」需投入大量科研設備資金與人力培養，但並非每個研究方向都能在短時間內商業落地，考驗投資耐性與清楚公眾溝通。`,
      s => `推動高端研發（「${s}」）同時必須謹守生物及環保安全倫理，確保每項實驗在安全透明的監督下造福社群。`
    ],
    myViews: [
      s => `我十分佩服致力「${s}」的科研團隊，科學界最迷人的魅力，正是那份對世界不斷問「點解」、對錯誤誠實求真的初心。`,
      s => `對於「${s}」，我認為校園亦應營造包容試錯的探究環境，鼓勵同學別怕問奇思妙想的問題，在反覆動手中愛上思考。`
    ],
    actions: [
      s => `受「${s}」鼓勵，我在日常常識與數學作業遇錯會寫下反思原因並再試一遍，亦會多看科普展覽及記錄身邊科學小現象。`,
      s => `看過「${s}」後，我期待升上中學後參與科學研究學會，和志同道合的朋友一起設計能幫助學校或社區更環保的小發明。`
    ]
  },
  {
    id: 'ai-general',
    label: '人工智能前沿動向與素養',
    categoryTag: '科技與AI',
    keywords: ['人工智能', '數碼素養', '創新科技'],
    titleRe: /AI|人工智能|人工智慧|ChatGPT|Gemini|Claude|DeepSeek|大模型|生成式|演算法/i,
    bodyRe: /AI|人工智能|人工智慧|模型|聊天機械人|大模型/i,
    enDefaultTopic: 'rapid developments in artificial intelligence and digital literacy',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}近期焦點「${title}」反映人工智能技術與企業合作正持續演進，從文字助理、多模態互動到產業升級皆出現快速新突破。面對不斷變化的智能時代，社會既期待科技帶來更普及的工具效能與創新機會，同時強調學生與公眾必須鍛煉獨立思考、慎辨資訊真偽及守護私隱的數碼素養。`,
    summaryExpansion: ({ regionLabel }) =>
      `在${regionLabel === '人工智能' ? '全球' : regionLabel}人工智能應用加速滲透各行各業之際，把握新工具帶來的創作及整理效率，同時守住安全私隱、公平普惠與人的主體思維，是年輕一代迎向智能世紀的必修課題。`,
    angles: [
      s => `圍繞「${s}」，考官期待聽到你對人工智能急速演變的雙面觀察：看見學習與效能紅利的同時，牢牢握緊「人腦主導判斷、重視誠信查證」。`,
      s => `結合「${s}」展示成長自信：不管科技工具更新得多快，只要保有好奇心、紮實語文思考力與善良品德，我們便能成為駕馭科技的主人。`
    ],
    zhTemplates: [
      {
        question: s => `就「${s}」這則人工智能近期動向，你認為它為社會或中學生生活帶來什麼便利機會，同時又有什麼風險要警覺？`,
        strategy: () =>
          '作答步驟：1. 肯定新 AI 在資料整理、跨語言溝通及提升效率的幫助；2. 指出可能引發的依賴思考、版權私隱與假消息隱憂；3. 總結人作主導、查證事實的原則。',
        sampleAnswer: s =>
          `讀到「${s}」後，我覺得 AI 工具就像幫人類多裝了一雙高效的翅膀，能快速摘要冗長文章、翻譯不同語言並協助科研人員節省重複時間。不過便利背後亦有兩項風險需要注意：一是用家如果偷懶不自己動腦思考便會喪失判斷力；二是個人私隱與版權保護面臨挑戰。因此我用任何 AI 工具前都會確保自己先思考，不輕易上載個人資料並必定向可靠來源核實重要事實。`
      },
      {
        question: s => `面對像「${s}」般不斷湧現的新 AI 技術，你認為未來年輕人應如何跟科技分工，才能既跟上時代又不失去自我優勢？`,
        strategy: () =>
          '作答步驟：1. 明確區分整理分析交給 AI，但提出問題、審美判斷、同理關懷屬於人；2. 舉例說明自己如何同時鍛煉溝通與思考；3. 表達擁抱科技卻保持腳踏實地的態度。',
        sampleAnswer: () =>
          '我認為人類與 AI 的最佳拍檔模式，是讓 AI 處理繁瑣資料搜集和初步比較，而「提出真正有價值的問題、做出道德判斷與真誠溝通安慰別人」則始終由我們人類做主角。作為小六升中生，我既會好奇了解新科技怎樣運作，更會用力鍛煉中英文表達、團隊合作及多看優質好書，令自己的思想深度永遠跑在工具前面。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Considering ${enTopic}, what benefits and potential risks should young students understand about AI?`,
        strategy: () =>
          'Approach: 1. Share helpful sides (faster summaries, language support, creativity tools); 2. Explain key risks (laziness, fake info, privacy); 3. State your rule for safe use.',
        sampleAnswer: enTopic =>
          `News on ${enTopic} highlights both exciting opportunities and important cautions. On the bright side, smart AI tools translate languages quickly and assist students when reviewing difficult concepts. However, relying too much on AI can weaken our own critical thinking, and mistakes or privacy leaks remain serious concerns. I always believe AI should support human effort rather than replace our curiosity and judgement.`
      },
      {
        question: enTopic => `In a world shaped by ${enTopic}, what is the single most important rule students should follow when using smart tools?`,
        strategy: () =>
          'Approach: 1. Choose one clear rule ("think first, verify always, protect privacy"); 2. Give a concrete study example; 3. Show calm confidence toward future change.',
        sampleAnswer: enTopic =>
          `With ${enTopic} evolving rapidly, my most important rule is "think first, verify always, and keep personal data private." When working on a project, I outline my thoughts on paper before touching any smart assistant, and I always check key facts on trusted sites afterwards. Following simple ethical habits keeps us confident masters of technology rather than passive followers.`
      }
    ],
    pros: [
      s => `「${s}」見證新一代 AI 與智能服務不斷提升精準度及跨系統協調效率，為未來科研、雙語教育與日常工作節省大量機械時間，讓人專注更具創意價值任務。`,
      s => `關注「${s}」類前沿動向有助香港及世界各地青年提前認識數碼經濟趨勢，鼓勵學生結合多學科思維探索未來創新服務機會。`
    ],
    cons: [
      s => `技術快步迭進（「${s}」）同時帶來資料版權歸屬、演算法偏見與部分市民因欠缺訓練而被數碼落差拋離的挑戰，極須公眾素養教育與法律框架跟上。`,
      s => `過度迷信人工智能答案（「${s}」）容易令使用者忽略事實查核及獨立判斷習慣，甚至暴露過多個人偏好與私隱足跡。`
    ],
    myViews: [
      s => `面對「${s}」所示的快速科技轉型，我抱持好奇開放卻清醒務實的心態——敢於學習認識新功能，卻堅決把思考判斷與誠信把關握在自己手心。`,
      s => `對於「${s}」，我深信科技越強大，人的品格、同理心及面對面交流的溫度就越顯珍貴，人永遠才是科技背後真正的主角。`
    ],
    actions: [
      s => `配合「${s}」的時代節奏，我使用科技工具溫習時堅持先靠腦袋構思大綱、必向課本和權威媒體覆核數據，並定期檢查帳號私隱安全設定。`,
      s => `升中後我計劃參與校內創科及資訊素養活動，並透過廣泛閱讀人文好書與練習雙語溝通（「${s}」），讓自己既有科技觸覺亦富思考深度。`
    ]
  },
  {
    id: 'community-civic-general',
    label: '社會民生與公民視野',
    categoryTag: '社區與文化',
    keywords: ['社會焦點', '公民意識', '社區關懷'],
    titleRe: /社區|市民|長者|民生|公共服務|政府|政策|法治|基建|房屋|鄰里/i,
    bodyRe: /社區|市民|家庭|公共服務|長者|社會保障|政府表示|福祉/i,
    enDefaultTopic: 'recent community developments and civic initiatives improving daily life',
    summaryFallback: ({ title, regionLabel, sourceName }) =>
      `綜合${sourceName}報道，${regionLabel}新聞「${title}」引發市民及社會各界關注相關公共措施、社區支援與日常民生需求變化。觀察一項政策或社區話題時，除了檢視它能否即時解決眼前痛點，更須聆聽長者、家庭與青年等不同持份者意見，思考如何在效率與溫度之間不斷完善細節，共同建設更互信宜居的鄰里環境。`,
    summaryExpansion: ({ regionLabel }) =>
      `這則來自${regionLabel}的民生訊息反映，任何城市措施或服務改變都與大家日常息息相關；學會站在不同年齡與背景市民角度平衡思考，正是小六升中學生培養成熟公民視野的重要一步。`,
    angles: [
      s => `面對「${s}」這類社會民生話題，考官會觀察同學能否多角度顧及長者、學生及基層家庭的不同處境，並提出有溫度、接地氣的小建議。`,
      s => `藉「${s}」展示公民關心度：留意身邊社區並不需要多高深的理論，最重要的是懂得思考「如何令身邊鄰里生活更安心方便」。`
    ],
    zhTemplates: [
      {
        question: s => `談到「${s}」所反映的社區與民生事務，你認為評估一項新措施是否成功時，應該重點聽取哪些不同群體市民的聲音？`,
        strategy: () =>
          '作答步驟：1. 舉出長者、在職父母與中小學生至少三類不同需要；2. 說明多聆聽前線反饋有助找出最初沒想到的實際難處；3. 舉出一個貼近生活的體貼建議。',
        sampleAnswer: s =>
          `思考「${s}」這類民生議題時，我認為最重要的是走入社區聆聽不同市民的真實體驗，特別要問問長者、雙職家長以及像我們一樣的小學生使用起來是否方便。因為大家年齡與工作作息不同，遇到困難的地方也不一樣——譬如文字字體夠不夠清晰、開放時間配合到下班或放學嗎？只有在實踐中不斷聽取建議再微調，政策才能真正幫到最需要的人。`
      },
      {
        question: s => `受「${s}」引發的社會討論啟發，你作為在社區生活的小學生，平時可以從哪幾件力所能及的小事開始培養公民意識？`,
        strategy: () =>
          '作答步驟：1. 分享關愛鄰里與公共設施的日常態度（如保持整潔、有禮讓路）；2. 談及關注身邊新聞並跟爸媽分享意見；3. 提到積極參與校園義工或賣旗等社區服務。',
        sampleAnswer: () =>
          '培養公民意識其實就藏在我們每日生活中。首先，我在公園、電梯和大廈走廊會愛護公物、隨手保持整潔，遇到屋苑清潔工友和保安叔叔一定面帶微笑說聲早安或辛苦了；其次，每晚吃飯時我也會和爸爸媽媽討論一兩則時事新聞，練習從別人角度看問題；假日若學校或社區招募義工賣旗、探訪長者，我亦很樂意踴躍幫忙。'
      }
    ],
    enTemplates: [
      {
        question: enTopic => `Why is listening to different residents—such as elderly people and families—essential when reviewing ${enTopic}?`,
        strategy: () =>
          'Approach: 1. Notice different age groups face different daily challenges; 2. Explain listening carefully reveals practical details officials might miss; 3. Emphasise empathy and flexibility.',
        sampleAnswer: enTopic =>
          `When evaluating ${enTopic}, listening closely to citizens from all walks of life is essential. Elderly residents, working parents, and students all experience the city differently, so a plan that looks tidy on paper may still cause unexpected problems in real life. When planners invite honest feedback from neighbourhoods and make practical adjustments, public projects become much more helpful and welcoming for everyone.`
      },
      {
        question: enTopic => `Beyond big headlines like ${enTopic}, how can young students help build a kinder neighbourhood every day?`,
        strategy: () =>
          'Approach: 1. Show everyday politeness (greeting neighbours and staff, holding doors, caring for parks); 2. Participate in volunteering or charity walks; 3. Explain small acts inspire others.',
        sampleAnswer: enTopic =>
          `Beside reading news like ${enTopic}, young students help shape a caring community through daily manners and kindness. Holding the lift for neighbours with heavy bags, thanking security staff, and keeping parks clean take only seconds yet brighten people's day. Joining weekend charity walks or school service activities also lets us learn empathy and give back to the community we share.`
      }
    ],
    pros: [
      s => `正視並跟進「${s}」有助社會把目光聚焦於市民真實生活痛點，凝聚不同持份者展開建設性討論，推動公共資源分配變得更體貼有效率。`,
      s => `「${s}」類民生報道讓青少年貼近真實社會脈動，了解社區服務背後的運作考量，從中學會欣賞前線人員辛勞並建立珍惜資源的態度。`
    ],
    cons: [
      s => `落實「${s}」涉及多方訴求協調與公共開支考量，若推行前溝通不足或缺乏過渡支援，長者與基層市民一時之間未必容易適應轉變。`,
      s => `許多社區措施（「${s}」）在試行期間難免遇上執行細節瑕疵，必須保持開放態度持續收集民意修正，否則好心亦未必能取得理想成效。`
    ],
    myViews: [
      s => `就「${s}」而言，我支持從市民福祉與長遠共融出發的務實方案，只要決策團隊多聆聽少預設立場，把弱勢與家庭需要放在心上，便能贏得信任。`,
      s => `對於「${s}」，我相信真正有質素的城市不只是看高樓規模，更看重每個居民日常能否安居樂業、鄰里之間有沒有守望相助的溫度。`
    ],
    actions: [
      s => `關注「${s}」之餘，我會在生活中多留心身邊長者與小朋友需要、主動禮讓及愛護屋苑公共設施，並多與家人就時事分享各自看法。`,
      s => `升上中學後，我期望積極報名社區義工及探訪服務，把「${s}」引發的公民思考化為一雙願意實地幫人的手。`
    ]
  }
];

function scoreSubtopicProfile(combinedText, titleText, regionKey) {
  let bestProfile = null;
  let bestScore = -1;

  for (const profile of SUBTOPIC_PROFILES) {
    if (profile.disqualify && profile.disqualify.test(combinedText)) continue;
    let score = 0;
    if (profile.titleRe && profile.titleRe.test(titleText)) {
      score += 3;
    }
    if (profile.bodyRe && profile.bodyRe.test(combinedText)) {
      score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestProfile = profile;
    }
  }

  if (bestScore > 0 && bestProfile) {
    return bestProfile;
  }
  return regionKey === 'ai'
    ? SUBTOPIC_PROFILES.find(p => p.id === 'ai-general')
    : SUBTOPIC_PROFILES[SUBTOPIC_PROFILES.length - 1];
}

function pickVariant(list, hash, offset = 0) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const idx = (hash + offset) % list.length;
  return list[idx];
}

function synthesizeCuratedQuestionGuides(item) {
  const effectiveRegionLabel = item.regionLabel || REGION_META[item.region]?.label || '時事';
  const combined = `${item.title || ''} ${item.summary || ''}`;
  const profile = scoreSubtopicProfile(combined, item.title || '', item.region || 'hk');
  const enTopic = buildEnglishNewsContext(item.title || '', item.summary || '', profile);
  const hash = hashString(`${item.id || ''}|${item.title || ''}`);

  const zhQ = (Array.isArray(item.sampleQuestions) && item.sampleQuestions[0])
    ? String(item.sampleQuestions[0]).trim()
    : pickVariant(profile.zhTemplates, hash, 0).question(extractArticleSubject(item.title), effectiveRegionLabel, '');
  const enQ = (Array.isArray(item.sampleQuestions) && item.sampleQuestions[1])
    ? String(item.sampleQuestions[1]).trim()
    : pickVariant(profile.enTemplates, hash, 0).question(enTopic, effectiveRegionLabel);

  const prosCore = ensureSentenceEnding(item.pros || '');
  const consCore = ensureSentenceEnding(item.cons || '');
  const viewCore = ensureSentenceEnding(item.myView || '');
  const actCore = ensureSentenceEnding(item.actionReflection || '');

  const zhGuide = {
    lang: 'zh',
    question: zhQ,
    strategy: `作答步驟：1. 先從新聞重點回應核心關注（${profile.label}）；2. 客觀說出一正一反觀點；3. 結合「${item.keywords?.[0] || profile.keywords[0]}」分享小六學生日常生活中的具體行動。`,
    sampleAnswer: `針對這個議題，我的觀察是：${prosCore}不過，${consCore}${viewCore}${actCore}`.replace(/\s+/g, '')
  };

  const enTmpl = profile.enTemplates[0];
  const enGuide = {
    lang: 'en',
    question: enQ,
    strategy: enTmpl.strategy(enTopic),
    sampleAnswer: enTmpl.sampleAnswer(enTopic, REGION_EN_LABELS[item.region] || 'in our city')
  };

  return [zhGuide, enGuide];
}

function synthesizeArticleCommentary({
  id,
  title,
  rawSummary = '',
  regionKey = 'hk',
  regionLabel = '',
  sourceName = '',
  rank = 1,
  candidateKeywords = [],
  usedEnQuestions = null
}) {
  const effectiveRegionLabel = regionLabel || REGION_META[regionKey]?.label || '時事';
  const regionEn = REGION_EN_LABELS[regionKey] || 'in our city';
  const combined = `${title} ${rawSummary}`;
  const profile = scoreSubtopicProfile(combined, title, regionKey);
  const subject = extractArticleSubject(title);
  const factCue = extractKeyFactCue(title, rawSummary);
  const enTopic = buildEnglishNewsContext(title, rawSummary, profile);
  const hash = hashString(`${id}|${title}`);

  const summary = cleanAndExpandNewsSummary(
    rawSummary,
    title,
    effectiveRegionLabel,
    sourceName,
    profile,
    subject,
    factCue
  );
  const interviewAngle = pickVariant(profile.angles, hash, rank)(subject, effectiveRegionLabel, factCue);

  const zhTmpl = pickVariant(profile.zhTemplates, hash, rank * 2);
  const zhGuide = {
    lang: 'zh',
    question: zhTmpl.question(subject, effectiveRegionLabel, factCue),
    strategy: zhTmpl.strategy(subject, factCue),
    sampleAnswer: zhTmpl.sampleAnswer(subject, effectiveRegionLabel, factCue)
  };

  const enTmpls = profile.enTemplates;
  let enTmpl = pickVariant(enTmpls, hash, rank);
  let enQuestionText = enTmpl.question(enTopic, regionEn, factCue);
  if (usedEnQuestions && usedEnQuestions.has(enQuestionText)) {
    const unusedTmpl = enTmpls.find(t => !usedEnQuestions.has(t.question(enTopic, regionEn, factCue)));
    if (unusedTmpl) {
      enTmpl = unusedTmpl;
      enQuestionText = enTmpl.question(enTopic, regionEn, factCue);
    } else {
      // Append subtle context disambiguator if multiple items share the exact same fallback enTopic
      const regionSuffix = regionKey === 'hk' ? ' in Hong Kong' : regionKey === 'china' ? ' in China' : regionKey === 'world' ? ' worldwide' : ' in daily life';
      if (!enQuestionText.toLowerCase().includes(regionSuffix.trim())) {
        enQuestionText = enQuestionText.replace(/\?$/, `${regionSuffix}?`);
      } else {
        enQuestionText = enQuestionText.replace(/\?$/, ' for young students today?');
      }
    }
  }
  if (usedEnQuestions && enQuestionText) usedEnQuestions.add(enQuestionText);

  const enGuide = {
    lang: 'en',
    question: enQuestionText,
    strategy: enTmpl.strategy(enTopic, regionEn),
    sampleAnswer: enTmpl.sampleAnswer(enTopic, regionEn)
  };

  const pros = pickVariant(profile.pros, hash, rank)(subject, effectiveRegionLabel, factCue);
  const cons = pickVariant(profile.cons, hash, rank * 3)(subject, effectiveRegionLabel, factCue);
  const myView = pickVariant(profile.myViews, hash, rank * 5)(subject, effectiveRegionLabel, factCue);
  const actionReflection = pickVariant(profile.actions, hash, rank * 7)(subject, effectiveRegionLabel, factCue);

  const cleanedCandidateKws = Array.isArray(candidateKeywords)
    ? candidateKeywords.map(k => String(k || '').trim()).filter(Boolean)
    : [];
  const kwPool = [];
  for (const kw of [...profile.keywords, ...cleanedCandidateKws]) {
    if (kw && !kwPool.includes(kw)) kwPool.push(kw);
    if (kwPool.length >= 3) break;
  }
  if (regionKey === 'ai' && !matchesAnyKeyword(`${title} ${summary} ${kwPool.join(' ')}`.toUpperCase(), AI_REQUIRED_KEYWORDS)) {
    kwPool.unshift('AI');
    kwPool.splice(3);
  }

  return {
    categoryTag: profile.categoryTag,
    summary,
    interviewAngle,
    sampleQuestions: [zhGuide.question, enGuide.question],
    questionGuides: [zhGuide, enGuide],
    pros,
    cons,
    myView,
    actionReflection,
    keywords: kwPool.slice(0, 3)
  };
}

function buildTemplateItem(candidate, regionKey, rank, editionDate, editionSlot, usedEnQuestions = null) {
  const slotCompact = String(editionSlot).replace(':', '');
  const itemId = `dn-${editionDate}-${slotCompact}-${regionKey}-${rank}`;
  const regionLabel = REGION_META[regionKey].label;
  const sourceName = candidate.sourceName || '新聞資訊';
  const synth = synthesizeArticleCommentary({
    id: itemId,
    title: candidate.title,
    rawSummary: candidate.description || '',
    regionKey,
    regionLabel,
    sourceName,
    rank,
    candidateKeywords: candidate.matchedKeywords || [],
    usedEnQuestions
  });

  return {
    id: itemId,
    region: regionKey,
    regionLabel,
    rank,
    title: candidate.title,
    categoryTag: synth.categoryTag,
    publishedDate: candidate.publishedDate || editionDate,
    sourceName,
    sourceUrl: candidate.sourceUrl || '',
    summary: synth.summary,
    interviewAngle: synth.interviewAngle,
    sampleQuestions: synth.sampleQuestions,
    questionGuides: synth.questionGuides,
    pros: synth.pros,
    cons: synth.cons,
    myView: synth.myView,
    actionReflection: synth.actionReflection,
    keywords: synth.keywords,
    _rawDescriptionLen: String(candidate.description || '').length,
    _isLive: true
  };
}

async function fetchDirectArticleExcerpt(sourceUrl) {
  if (!sourceUrl || !/^https:\/\//i.test(sourceUrl)) return '';
  if (sourceUrl.includes('news.google.com/rss/articles/')) return '';
  if (/^https:\/\/mock\.(hk|cn|world|ai)\//i.test(sourceUrl)) return '';

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(sourceUrl, {
      signal: controller.signal,
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; go2secondary-news-bot/3.0)',
        'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.8'
      }
    });
    if (!res.ok) return '';
    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (ctype && !ctype.includes('html') && !ctype.includes('xml') && !ctype.includes('text')) return '';

    const rawHtml = (await res.text()).slice(0, 140000);
    const bodyHtml = rawHtml
      .replace(/<(script|style|noscript|nav|header|footer|aside)[\s\S]*?<\/\1>/gi, ' ');

    const metaOg = (rawHtml.match(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) || [])[1] || '';
    const metaDesc = (rawHtml.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i) || [])[1] || '';

    const pBlocks = [];
    const seen = new Set();
    const cleanPush = raw => {
      const txt = stripFeedBoilerplate(stripCdataAndHtml(raw));
      if (!txt || txt.length < 24) return;
      if (/cookie|privacy|subscribe|copyright|版權所有|登入|註冊|訂閱|javascript|瀏覽器|條款/i.test(txt)) return;
      if (seen.has(txt)) return;
      seen.add(txt);
      pBlocks.push(txt);
    };

    const pMatches = bodyHtml.match(/<p\b[^>]*>[\s\S]*?<\/p>/gi) || [];
    for (const pm of pMatches.slice(0, 18)) {
      cleanPush(pm);
      if (pBlocks.join(' ').length >= 340) break;
    }

    const combinedParagraphs = pBlocks.join(' ').trim();
    const metaCandidate = stripFeedBoilerplate(stripCdataAndHtml(metaOg || metaDesc));
    if (combinedParagraphs.length >= metaCandidate.length && combinedParagraphs.length >= 90) {
      return combinedParagraphs.slice(0, 500);
    }
    return metaCandidate.length >= 50 ? metaCandidate : combinedParagraphs;
  } catch {
    return '';
  } finally {
    clearTimeout(timeoutId);
  }
}

async function enrichSelectedLiveDescriptions(allItems, offline) {
  if (offline) return;
  const targets = allItems.filter(it => it && it._isLive && (it._rawDescriptionLen || 0) < 185);
  if (targets.length === 0) return;

  const targetIds = new Set(targets.map(t => t.id));
  const usedEnQuestions = new Set(
    allItems
      .filter(it => it && !targetIds.has(it.id) && Array.isArray(it.sampleQuestions) && it.sampleQuestions[1])
      .map(it => it.sampleQuestions[1])
  );

  const fetched = await Promise.all(
    targets.map(async it => ({
      item: it,
      excerpt: await fetchDirectArticleExcerpt(it.sourceUrl)
    }))
  );

  for (const { item: it, excerpt } of fetched) {
    if (!excerpt || excerpt.length <= (it._rawDescriptionLen || 0) + 30) {
      if (Array.isArray(it.sampleQuestions) && it.sampleQuestions[1]) {
        usedEnQuestions.add(it.sampleQuestions[1]);
      }
      continue;
    }
    const reSynth = synthesizeArticleCommentary({
      id: it.id,
      title: it.title,
      rawSummary: excerpt,
      regionKey: it.region,
      regionLabel: it.regionLabel,
      sourceName: it.sourceName,
      rank: it.rank,
      candidateKeywords: it.keywords,
      usedEnQuestions
    });
    if (reSynth.summary.length >= it.summary.length) {
      it.summary = reSynth.summary;
      it.categoryTag = reSynth.categoryTag;
      it.interviewAngle = reSynth.interviewAngle;
      it.sampleQuestions = reSynth.sampleQuestions;
      it.questionGuides = reSynth.questionGuides;
      it.pros = reSynth.pros;
      it.cons = reSynth.cons;
      it.myView = reSynth.myView;
      it.actionReflection = reSynth.actionReflection;
      it.keywords = reSynth.keywords;
    } else if (Array.isArray(it.sampleQuestions) && it.sampleQuestions[1]) {
      usedEnQuestions.add(it.sampleQuestions[1]);
    }
  }
}

function selectCuratedItemsForRegion(regionKey, editionDate, editionSlot, neededCount, existingTitles, existingUrls, recentTitles, recentUrls) {
  const bank = CURATED_BANK[regionKey] || [];
  if (bank.length === 0) return [];

  const dayEpoch = Math.floor(Date.parse(`${editionDate}T00:00:00Z`) / 86400000) || 0;
  const slotNum = SLOT_ORDER[editionSlot] ?? 0;
  const slotSeq = dayEpoch * 3 + slotNum;
  const sliceIdx = ((1 - (slotSeq % 3)) + 3) % 3;
  const startOffset = (sliceIdx * 3) % bank.length;

  const ordered = [];
  for (let i = 0; i < bank.length; i++) {
    ordered.push(bank[(startOffset + i) % bank.length]);
  }

  const editionEpoch = Date.parse(makeReleaseAtHKT(editionDate, editionSlot)) || Date.now();
  const validDateOrdered = ordered.filter(c => {
    if (!c.publishedDate || !/^https?:\/\//i.test(String(c.sourceUrl || ''))) return false;
    const pubEpoch = Date.parse(`${c.publishedDate}T00:00:00+08:00`);
    return isWithinTwoMonths(pubEpoch, editionEpoch);
  });

  // Strict 2-month guarantee: never fall back to expired curated items
  if (validDateOrdered.length === 0) {
    return [];
  }

  const nonSameEd = validDateOrdered.filter(c =>
    !existingUrls.has(c.sourceUrl) &&
    !existingTitles.some(t => titleSimilarity(t, c.title) >= 0.50)
  );
  const fresh = nonSameEd.filter(c =>
    !recentUrls.has(c.sourceUrl) &&
    !recentTitles.some(t => titleSimilarity(t, c.title) >= 0.50)
  );
  const pool = [...fresh, ...nonSameEd];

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

async function fetchFeed(feed, regionKey) {
  let lastErr = null;
  for (let attempt = 0; attempt <= 1; attempt++) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const res = await fetch(feed.url, {
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; go2secondary-news-bot/3.0)',
          'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml;q=0.9, */*;q=0.8'
        }
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      const xml = await res.text();
      const parsed = parseFeedItems(xml, feed.fallbackSource);
      console.error(`[FEED] ${regionKey} (${feed.fallbackSource}): ${parsed.length} valid dated items`);
      return parsed;
    } catch (err) {
      lastErr = err;
      const retryable = !err.status || err.status >= 500 || err.status === 429;
      if (attempt === 0 && retryable) {
        await new Promise(r => setTimeout(r, 600));
        continue;
      }
      break;
    } finally {
      clearTimeout(timeoutId);
    }
  }
  console.warn(`[WARN] Feed failed (${regionKey} / ${feed.fallbackSource}): ${lastErr?.message || 'unknown error'}`);
  return [];
}

async function gatherRegionArticles(regionKey, editionDate, editionSlot, recentTitles, recentUrls, sameEditionTitles, sameEditionUrls, activeFeeds, offline, usedEnQuestions = null) {
  let scoredCandidates = [];

  if (!offline) {
    const feeds = activeFeeds[regionKey] || [];
    const results = await Promise.all(
      feeds.map(async feed => ({
        feed,
        items: await fetchFeed(feed, regionKey)
      }))
    );

    for (const { feed, items } of results) {
      for (const item of items) {
        const scored = classifyAndScore(item, recentTitles, recentUrls, editionDate, editionSlot, regionKey, feed);
        if (scored) scoredCandidates.push(scored);
      }
    }

    scoredCandidates.sort((a, b) => {
      if (a.isRecentDup !== b.isRecentDup) return a.isRecentDup ? 1 : -1;
      return b.score - a.score;
    });
  }

  const chosen = [];
  const usedCategories = new Set();
  const isSameEditionDup = cand =>
    sameEditionUrls.has(cand.sourceUrl) ||
    chosen.some(c => c.sourceUrl === cand.sourceUrl) ||
    sameEditionTitles.some(t => titleSimilarity(t, cand.title) >= 0.50) ||
    chosen.some(c => titleSimilarity(c.title, cand.title) >= 0.50);

  // Pass 1: Fresh (!isRecentDup), theme-matched, distinct category
  for (const cand of scoredCandidates) {
    if (chosen.length >= 3) break;
    if (cand.isRecentDup || !cand.isThemeMatch) continue;
    if (isSameEditionDup(cand)) continue;
    if (usedCategories.has(cand.theme.tag)) continue;
    usedCategories.add(cand.theme.tag);
    chosen.push(buildTemplateItem(cand, regionKey, chosen.length + 1, editionDate, editionSlot, usedEnQuestions));
  }

  // Pass 2: Fresh (!isRecentDup), theme-matched, any category
  for (const cand of scoredCandidates) {
    if (chosen.length >= 3) break;
    if (cand.isRecentDup || !cand.isThemeMatch) continue;
    if (isSameEditionDup(cand)) continue;
    chosen.push(buildTemplateItem(cand, regionKey, chosen.length + 1, editionDate, editionSlot, usedEnQuestions));
  }

  // Pass 3: Fresh (!isRecentDup), P6-safe general live news (Tier 2)
  for (const cand of scoredCandidates) {
    if (chosen.length >= 3) break;
    if (cand.isRecentDup) continue;
    if (isSameEditionDup(cand)) continue;
    chosen.push(buildTemplateItem(cand, regionKey, chosen.length + 1, editionDate, editionSlot, usedEnQuestions));
  }

  // Pass 4: Fallback to older-cycle live items within 60d only if fresh pool exhausted
  for (const cand of scoredCandidates) {
    if (chosen.length >= 3) break;
    if (isSameEditionDup(cand)) continue;
    chosen.push(buildTemplateItem(cand, regionKey, chosen.length + 1, editionDate, editionSlot, usedEnQuestions));
  }

  const liveCount = chosen.length;
  if (chosen.length < 3) {
    const existingTitles = [...sameEditionTitles, ...chosen.map(c => c.title)];
    const existingUrls = new Set([...sameEditionUrls, ...chosen.map(c => c.sourceUrl)]);
    const curatedPicks = selectCuratedItemsForRegion(
      regionKey,
      editionDate,
      editionSlot,
      3 - chosen.length,
      existingTitles,
      existingUrls,
      recentTitles,
      recentUrls
    );
    const slotCompact = String(editionSlot).replace(':', '');
    for (const c of curatedPicks) {
      const rank = chosen.length + 1;
      const itemObj = {
        id: `dn-${editionDate}-${slotCompact}-${regionKey}-${rank}`,
        region: regionKey,
        regionLabel: REGION_META[regionKey].label,
        rank,
        title: c.title,
        categoryTag: c.categoryTag,
        publishedDate: c.publishedDate,
        sourceName: c.sourceName,
        sourceUrl: c.sourceUrl || '',
        summary: c.summary,
        interviewAngle: c.interviewAngle,
        sampleQuestions: c.sampleQuestions.slice(),
        pros: c.pros,
        cons: c.cons,
        myView: c.myView,
        actionReflection: c.actionReflection,
        keywords: c.keywords.slice(),
        _isLive: false
      };
      itemObj.questionGuides = Array.isArray(c.questionGuides) && c.questionGuides.length >= 2
        ? c.questionGuides.map(g => ({ ...g }))
        : synthesizeCuratedQuestionGuides(itemObj);
      chosen.push(itemObj);
    }
  }

  if (chosen.length < 3) {
    throw new Error(`Insufficient <=60d articles for ${regionKey} (${editionDate} ${editionSlot}): got ${chosen.length}/3`);
  }

  return { items: chosen.slice(0, 3), liveCount };
}

async function enrichWithGeminiIfAvailable(allItems, editionDate, editionSlot) {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey) return { enriched: false };

  const liveItems = allItems.filter(it => it._isLive);
  if (liveItems.length === 0) return { enriched: false };

  const model = (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim();
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const payloadItems = liveItems.map(it => ({
    id: it.id,
    regionLabel: it.regionLabel,
    sourceName: it.sourceName,
    publishedDate: it.publishedDate,
    title: it.title,
    rawSummary: it.summary
  }));

  const prompt = [
    '你是一位資深香港升中面試（小六升中一）導師。請為以下新聞（涵蓋香港、中國、世界、人工智能四區）整理適合香港小六生閱讀和口試練習的內容（使用香港繁體中文）。',
    '請保持原有來源事實與數據準確（切勿虛構數據），回傳純 JSON 物件，結構為 {"items": [{"id": "...", "title": "精簡清晰標題(不超過32字)", "categoryTag": "科技與AI|環保與氣候|教育與成長|身心健康|社區與文化", "summary": "3-4句完整新聞重點(約180-280字，具體說明事件背景、數據與影響，切忌寫『適合作為練習題』等套話)", "interviewAngle": "1句緊扣此新聞具體事件的升中面試考點提示", "sampleQuestions": ["1條緊扣此新聞細節的中文面試提問", "1 targeted English interview question referencing this exact news topic"], "questionGuides": [{"lang": "zh", "question": "緊扣此新聞細節的中文提問", "strategy": "小六生中文作答方法與結構步驟", "sampleAnswer": "約80-120字小六生自然口語中文示範作答"}, {"lang": "en", "question": "Targeted English question for this story", "strategy": "Clear P6 English answering approach and structure", "sampleAnswer": "Natural 3-4 sentence P6 spoken English model answer"}], "pros": "正面好處(2句)", "cons": "挑戰或關注(2句)", "myView": "小六學生適用的平衡立場(1-2句)", "actionReflection": "連結校園或日常生活的具體行動建議(1-2句)", "keywords": ["關鍵詞1", "關鍵詞2", "關鍵詞3"]}]}',
    `期數：${editionDate} ${editionSlot} HKT`,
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
      if (typeof g.summary === 'string' && g.summary.trim().length >= 80) item.summary = g.summary.trim();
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
      if (Array.isArray(g.questionGuides)) {
        const cleanGuides = g.questionGuides
          .filter(x => x && (x.lang === 'zh' || x.lang === 'en') && x.question && x.strategy && x.sampleAnswer)
          .map(x => ({
            lang: x.lang,
            question: String(x.question).trim(),
            strategy: String(x.strategy).trim(),
            sampleAnswer: String(x.sampleAnswer).trim()
          }));
        const zhG = cleanGuides.find(x => x.lang === 'zh');
        const enG = cleanGuides.find(x => x.lang === 'en');
        if (zhG && enG) {
          item.questionGuides = [zhG, enG];
          item.sampleQuestions = [zhG.question, enG.question];
        } else {
          item.questionGuides = synthesizeCuratedQuestionGuides(item);
        }
      } else {
        item.questionGuides = synthesizeCuratedQuestionGuides(item);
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

function readExistingData(outputPath) {
  if (!fs.existsSync(outputPath)) {
    return { editions: [], archiveIndex: [] };
  }
  try {
    const raw = fs.readFileSync(outputPath, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      editions: parsed && Array.isArray(parsed.editions) ? parsed.editions.map(normalizeEdition).filter(Boolean) : [],
      archiveIndex: parsed && Array.isArray(parsed.archiveIndex) ? parsed.archiveIndex : []
    };
  } catch (err) {
    console.warn(`[WARN] Could not parse existing daily-news.json (${err.message}); starting fresh.`);
    return { editions: [], archiveIndex: [] };
  }
}

function readMonthlyArchive(archiveDir, month) {
  const archiveFileAbs = path.join(archiveDir, `${month}.json`);
  if (!fs.existsSync(archiveFileAbs)) {
    return { archiveFileAbs, editions: [] };
  }
  try {
    const raw = fs.readFileSync(archiveFileAbs, 'utf8');
    const parsed = JSON.parse(raw);
    const editions = parsed && Array.isArray(parsed.editions)
      ? parsed.editions.map(normalizeEdition).filter(Boolean)
      : [];
    return { archiveFileAbs, editions };
  } catch (err) {
    console.warn(`[WARN] Could not parse archive ${archiveFileAbs} (${err.message}); recreating.`);
    return { archiveFileAbs, editions: [] };
  }
}

function loadArchivedEditionsForDedup(archiveDir, archiveIndex) {
  const months = new Set();
  for (const entry of archiveIndex || []) {
    if (!entry || !entry.date) continue;
    months.add(entry.month || String(entry.date).slice(0, 7));
  }
  const archived = [];
  for (const m of Array.from(months).sort().reverse().slice(0, 2)) {
    const { editions } = readMonthlyArchive(archiveDir, m);
    archived.push(...editions);
  }
  return archived;
}

function countEditionArticles(ed) {
  return REGION_KEYS.reduce((sum, k) => sum + (Array.isArray(ed?.regions?.[k]) ? ed.regions[k].length : 0), 0);
}

function getRecentDedupContext(allKnownEditions, targetEditionId) {
  const recent = allKnownEditions
    .filter(ed => ed && ed.id !== targetEditionId)
    .sort((a, b) => String(b.releaseAtHKT).localeCompare(String(a.releaseAtHKT)))
    .slice(0, RECENT_DEDUP_EDITIONS);

  const recentTitles = [];
  const recentUrls = new Set();
  for (const ed of recent) {
    for (const regionKey of REGION_KEYS) {
      const list = ed?.regions?.[regionKey] || [];
      for (const item of list) {
        if (item?.title) recentTitles.push(item.title);
        if (item?.sourceUrl) recentUrls.add(item.sourceUrl);
      }
    }
  }
  return { recentTitles, recentUrls };
}

function validateEditionObject(ed, contextLabel, options = {}) {
  const requireQuestionGuides = options.requireQuestionGuides !== false;
  if (!ed || typeof ed !== 'object') {
    throw new Error(`Invalid edition object (${contextLabel})`);
  }
  if (!ed.id || !/^\d{4}-\d{2}-\d{2}$/.test(String(ed.date || '')) || !UPDATE_SLOTS.includes(ed.slot)) {
    throw new Error(`Invalid edition metadata in ${contextLabel}: id=${ed.id} date=${ed.date} slot=${ed.slot}`);
  }
  const editionEpoch = Date.parse(makeReleaseAtHKT(ed.date, ed.slot));
  const seenTitles = new Set();
  for (const rk of REGION_KEYS) {
    const list = ed.regions?.[rk];
    if (!Array.isArray(list) || list.length !== 3) {
      throw new Error(`Edition ${ed.id} (${contextLabel}) region "${rk}" expected 3 articles, got ${Array.isArray(list) ? list.length : 'non-array'}`);
    }
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it || typeof it.title !== 'string' || !it.title.trim()) {
        throw new Error(`Missing title in ${ed.id} ${rk}[${i}]`);
      }
      const norm = normalizeTitleForDedup(it.title);
      if (seenTitles.has(norm)) {
        throw new Error(`Duplicate headline within ${ed.id}: "${it.title}"`);
      }
      seenTitles.add(norm);
      if (typeof it.sourceName !== 'string' || !it.sourceName.trim()) {
        throw new Error(`Missing sourceName in ${ed.id} ${rk}[${i}]`);
      }
      if (typeof it.sourceUrl !== 'string' || !/^https?:\/\//i.test(it.sourceUrl)) {
        throw new Error(`Invalid sourceUrl "${it.sourceUrl}" in ${ed.id} ${rk}[${i}]`);
      }
      if (!/^\d{4}-\d{2}-\d{2}$/.test(String(it.publishedDate || ''))) {
        throw new Error(`Invalid publishedDate "${it.publishedDate}" in ${ed.id} ${rk}[${i}]`);
      }
      const pubEpoch = Date.parse(`${it.publishedDate}T00:00:00+08:00`);
      if (!isWithinTwoMonths(pubEpoch, editionEpoch)) {
        throw new Error(`Article outside 60-day window in ${ed.id} ${rk}[${i}]: ${it.publishedDate}`);
      }
      if (rk === 'ai') {
        const aiCombined = `${it.title} ${it.summary || ''} ${(it.keywords || []).join(' ')}`.toUpperCase();
        if (!matchesAnyKeyword(aiCombined, AI_REQUIRED_KEYWORDS)) {
          throw new Error(`AI region item lacks AI keyword in ${ed.id}: ${it.title}`);
        }
      }
      for (const field of ['summary', 'pros', 'cons', 'myView', 'actionReflection']) {
        if (typeof it[field] !== 'string' || !it[field].trim()) {
          throw new Error(`Missing field "${field}" in ${ed.id} ${rk}[${i}]`);
        }
      }
      if (!Array.isArray(it.sampleQuestions) || it.sampleQuestions.length === 0) {
        throw new Error(`Missing sampleQuestions in ${ed.id} ${rk}[${i}]`);
      }
      if (requireQuestionGuides) {
        if (!Array.isArray(it.questionGuides) || it.questionGuides.length < 2) {
          throw new Error(`Missing questionGuides in ${ed.id} ${rk}[${i}]`);
        }
        const zhGuide = it.questionGuides.find(g => g && g.lang === 'zh');
        const enGuide = it.questionGuides.find(g => g && g.lang === 'en');
        for (const [langCode, g] of [['zh', zhGuide], ['en', enGuide]]) {
          if (!g || typeof g.question !== 'string' || !g.question.trim() ||
              typeof g.strategy !== 'string' || !g.strategy.trim() ||
              typeof g.sampleAnswer !== 'string' || !g.sampleAnswer.trim()) {
            throw new Error(`Incomplete "${langCode}" questionGuide in ${ed.id} ${rk}[${i}]`);
          }
        }
      }
    }
  }
}

function validateStorePayload(payload, { archiveDir, expectedMinRetained = 0, inMemoryArchives = null, requireQuestionGuides = true }) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Validation failed: payload is not an object');
  }
  if (!Array.isArray(payload.editions) || payload.editions.length === 0) {
    throw new Error('Validation failed: editions array must be non-empty');
  }

  const hotIds = new Set();
  for (const rawEd of payload.editions) {
    const ed = normalizeEdition(rawEd);
    if (!ed) throw new Error('Validation failed: null edition in editions');
    if (hotIds.has(ed.id)) throw new Error(`Validation failed: duplicate hot edition id "${ed.id}"`);
    hotIds.add(ed.id);
    validateEditionObject(ed, 'hot', { requireQuestionGuides });
  }

  const archIndex = Array.isArray(payload.archiveIndex) ? payload.archiveIndex : [];
  const seenArchIds = new Set();
  const loadedMonthPayloads = new Map();

  for (const entry of archIndex) {
    if (!entry || !entry.id || !entry.date || !entry.file) {
      throw new Error(`Validation failed: malformed archiveIndex entry ${JSON.stringify(entry)}`);
    }
    if (hotIds.has(entry.id) || seenArchIds.has(entry.id)) {
      throw new Error(`Validation failed: duplicate/hot-overlapping archiveIndex id "${entry.id}"`);
    }
    seenArchIds.add(entry.id);

    const month = entry.month || String(entry.date).slice(0, 7);
    const expectedRel = `data/news-archive/${month}.json`;
    if (entry.file !== expectedRel) {
      throw new Error(`Validation failed: unexpected archive file path "${entry.file}" != "${expectedRel}"`);
    }

    let monthEditions;
    if (inMemoryArchives && inMemoryArchives.has(month)) {
      monthEditions = inMemoryArchives.get(month);
    } else {
      if (!loadedMonthPayloads.has(month)) {
        const archiveAbs = path.join(archiveDir, `${month}.json`);
        if (!fs.existsSync(archiveAbs)) {
          throw new Error(`Validation failed: missing archive file on disk: ${archiveAbs}`);
        }
        const parsedArch = JSON.parse(fs.readFileSync(archiveAbs, 'utf8'));
        const list = Array.isArray(parsedArch.editions) ? parsedArch.editions.map(normalizeEdition).filter(Boolean) : [];
        loadedMonthPayloads.set(month, list);
      }
      monthEditions = loadedMonthPayloads.get(month);
    }

    const found = monthEditions.find(ed => ed.id === entry.id);
    if (!found) {
      throw new Error(`Validation failed: archiveIndex id "${entry.id}" missing inside ${expectedRel}`);
    }
    validateEditionObject(found, `archive:${month}`, { requireQuestionGuides });
  }

  const expectedTotal = payload.editions.length + archIndex.length;
  if (payload.totalRetainedEditions !== expectedTotal) {
    throw new Error(`Validation failed: totalRetainedEditions (${payload.totalRetainedEditions}) !== ${expectedTotal}`);
  }
  if (expectedTotal < expectedMinRetained) {
    throw new Error(`Validation failed: totalRetainedEditions shrunk from ${expectedMinRetained} to ${expectedTotal}`);
  }
}

function getBackfillTargets(target, knownEditionsAndIndex, opts) {
  if (!opts.backfillToday) {
    return [{ date: opts.date, slot: opts.slot }];
  }

  let earliestReleaseAtHKT = '';
  for (const item of knownEditionsAndIndex) {
    if (item && item.releaseAtHKT && (!earliestReleaseAtHKT || item.releaseAtHKT < earliestReleaseAtHKT)) {
      earliestReleaseAtHKT = item.releaseAtHKT;
    }
  }

  const candidates = [];
  const yesterday = shiftDateISO(target.date, -1);
  if (earliestReleaseAtHKT) {
    for (const slot of UPDATE_SLOTS) {
      const rel = makeReleaseAtHKT(yesterday, slot);
      if (rel >= earliestReleaseAtHKT) {
        candidates.push({ date: yesterday, slot });
      }
    }
  }

  const maxTodayIdx = UPDATE_SLOTS.indexOf(target.slot);
  for (let i = 0; i <= maxTodayIdx; i++) {
    candidates.push({ date: target.date, slot: UPDATE_SLOTS[i] });
  }

  return candidates;
}

function loadActiveFeeds(feedsJsonPath) {
  if (!feedsJsonPath) return RSS_FEEDS;
  const resolved = path.resolve(ROOT_DIR, feedsJsonPath);
  const raw = JSON.parse(fs.readFileSync(resolved, 'utf8'));
  const merged = {};
  for (const rk of REGION_KEYS) {
    merged[rk] = Array.isArray(raw[rk]) ? raw[rk] : RSS_FEEDS[rk];
  }
  return merged;
}

async function generateSingleEdition(date, slot, knownEditions, activeFeeds, offline) {
  const editionId = makeEditionId(date, slot);
  const { recentTitles, recentUrls } = getRecentDedupContext(knownEditions, editionId);

  // Gather 'ai' first so hk/china/world do not duplicate an article already featured in 'ai'
  const resultsByRegion = {};
  const sameEditionTitles = [];
  const sameEditionUrls = new Set();
  const usedEnQuestions = new Set();
  for (const regionKey of ['ai', 'hk', 'china', 'world']) {
    const res = await gatherRegionArticles(
      regionKey,
      date,
      slot,
      recentTitles,
      recentUrls,
      sameEditionTitles,
      sameEditionUrls,
      activeFeeds,
      offline,
      usedEnQuestions
    );
    resultsByRegion[regionKey] = res;
    res.items.forEach(item => {
      sameEditionTitles.push(item.title);
      if (item.sourceUrl) sameEditionUrls.add(item.sourceUrl);
    });
  }

  const combinedItems = [
    ...resultsByRegion.hk.items,
    ...resultsByRegion.china.items,
    ...resultsByRegion.world.items,
    ...resultsByRegion.ai.items
  ];
  const totalLive =
    resultsByRegion.hk.liveCount +
    resultsByRegion.china.liveCount +
    resultsByRegion.world.liveCount +
    resultsByRegion.ai.liveCount;

  await enrichSelectedLiveDescriptions(combinedItems, offline);
  const geminiResult = await enrichWithGeminiIfAvailable(combinedItems, date, slot);

  for (const item of combinedItems) {
    delete item._isLive;
    delete item._rawDescriptionLen;
  }

  const sourceMode = totalLive > 0 ? 'live' : 'curated';
  const generator = totalLive === 0
    ? 'curated-bank'
    : geminiResult.enriched
      ? 'rss+gemini'
      : 'rss+template';

  const edition = {
    id: editionId,
    date,
    slot,
    releaseTimeHKT: slot,
    releaseAtHKT: makeReleaseAtHKT(date, slot),
    generatedAt: new Date().toISOString(),
    sourceMode,
    regions: {
      hk: resultsByRegion.hk.items,
      china: resultsByRegion.china.items,
      world: resultsByRegion.world.items,
      ai: resultsByRegion.ai.items
    }
  };

  return { edition, totalLive, sourceMode, generator };
}

function refreshEditionLiveCommentary(ed) {
  if (!ed || !ed.regions) return false;
  const usedEnQuestions = new Set();
  const isLive = ed.sourceMode === 'live';
  let updatedArticles = 0;

  for (const regionKey of REGION_KEYS) {
    const list = Array.isArray(ed.regions[regionKey]) ? ed.regions[regionKey] : [];
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it || !it.title) continue;
      if (isLive) {
        const synth = synthesizeArticleCommentary({
          id: it.id,
          title: it.title,
          rawSummary: it.summary || '',
          regionKey,
          regionLabel: it.regionLabel || REGION_META[regionKey].label,
          sourceName: it.sourceName || '',
          rank: it.rank || i + 1,
          candidateKeywords: it.keywords || [],
          usedEnQuestions
        });
        it.categoryTag = synth.categoryTag;
        it.summary = synth.summary;
        it.interviewAngle = synth.interviewAngle;
        it.sampleQuestions = synth.sampleQuestions;
        it.questionGuides = synth.questionGuides;
        it.pros = synth.pros;
        it.cons = synth.cons;
        it.myView = synth.myView;
        it.actionReflection = synth.actionReflection;
        it.keywords = synth.keywords;
      } else {
        it.questionGuides = synthesizeCuratedQuestionGuides(it);
      }
      updatedArticles++;
    }
  }
  return updatedArticles > 0;
}

function refreshLiveCommentaryInStore({ outputPath, archiveDir, dryRun }) {
  if (!fs.existsSync(outputPath)) {
    throw new Error(`Cannot refresh commentary: ${outputPath} does not exist.`);
  }

  const rawPayload = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
  const priorRetained = (rawPayload.editions?.length || 0) + (rawPayload.archiveIndex?.length || 0);
  validateStorePayload(rawPayload, { archiveDir, requireQuestionGuides: false });

  let refreshedHotEditions = 0;
  for (const ed of rawPayload.editions) {
    if (refreshEditionLiveCommentary(ed)) {
      refreshedHotEditions++;
    }
  }

  const months = Array.from(new Set(
    (rawPayload.archiveIndex || []).map(entry => entry.month || String(entry.date).slice(0, 7)).filter(Boolean)
  ));

  let refreshedArchiveEditions = 0;
  const inMemoryArchives = new Map();
  const modifiedArchivePayloads = [];

  for (const month of months) {
    const archiveAbs = path.join(archiveDir, `${month}.json`);
    if (!fs.existsSync(archiveAbs)) continue;
    const archPayload = JSON.parse(fs.readFileSync(archiveAbs, 'utf8'));
    let monthChanged = false;
    if (Array.isArray(archPayload.editions)) {
      for (const ed of archPayload.editions) {
        if (refreshEditionLiveCommentary(ed)) {
          refreshedArchiveEditions++;
          monthChanged = true;
        }
      }
      inMemoryArchives.set(month, archPayload.editions.map(normalizeEdition).filter(Boolean));
      if (!dryRun && monthChanged) {
        archPayload.updatedAt = new Date().toISOString();
        modifiedArchivePayloads.push({ archiveAbs, archPayload });
      }
    }
  }

  rawPayload.updatedAt = new Date().toISOString();
  validateStorePayload(rawPayload, {
    archiveDir,
    expectedMinRetained: priorRetained,
    inMemoryArchives
  });

  if (!dryRun) {
    for (const { archiveAbs, archPayload } of modifiedArchivePayloads) {
      fs.writeFileSync(archiveAbs, `${JSON.stringify(archPayload, null, 2)}\n`, 'utf8');
    }
    fs.writeFileSync(outputPath, `${JSON.stringify(rawPayload, null, 2)}\n`, 'utf8');
    const verified = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
    validateStorePayload(verified, { archiveDir, expectedMinRetained: priorRetained });
  }

  const latestEd = rawPayload.editions[0];
  const summary = {
    mode: 'refresh-commentary',
    dryRun: Boolean(dryRun),
    refreshedHotEditions,
    refreshedArchiveEditions,
    totalRefreshedEditions: refreshedHotEditions + refreshedArchiveEditions,
    hotEditionsCount: rawPayload.editions.length,
    archiveIndexCount: (rawPayload.archiveIndex || []).length,
    totalRetainedEditions: rawPayload.totalRetainedEditions,
    latestEditionId: latestEd?.id || ''
  };
  console.error(
    `[OK] Refreshed commentary in ${outputPath}: hot=${refreshedHotEditions}, archived=${refreshedArchiveEditions}, totalRetained=${rawPayload.totalRetainedEditions}`
  );
  console.log(JSON.stringify(summary, null, 2));
}

async function main() {
  const opts = parseCLIArgs(process.argv.slice(2));
  const { outputPath, archiveDir } = resolveDataDirs(opts.outputDir);

  if (opts.validateOnly) {
    if (!fs.existsSync(outputPath)) {
      throw new Error(`Cannot validate: ${outputPath} does not exist.`);
    }
    const rawPayload = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
    validateStorePayload(rawPayload, { archiveDir });
    console.log(`[OK] Validated ${outputPath} (hot=${rawPayload.editions.length}, archived=${(rawPayload.archiveIndex || []).length}, total=${rawPayload.totalRetainedEditions})`);
    return;
  }

  if (opts.refreshCommentary) {
    refreshLiveCommentaryInStore({ outputPath, archiveDir, dryRun: opts.dryRun });
    return;
  }

  const activeFeeds = loadActiveFeeds(opts.feedsJson);
  const existing = readExistingData(outputPath);
  const archivedForDedup = loadArchivedEditionsForDedup(archiveDir, existing.archiveIndex);
  const priorRetainedCount = existing.editions.length + existing.archiveIndex.length;

  const existingIds = new Set([
    ...existing.editions.map(ed => ed.id),
    ...existing.archiveIndex.map(entry => entry.id)
  ]);

  const targets = getBackfillTargets(
    { date: opts.date, slot: opts.slot },
    [...existing.editions, ...existing.archiveIndex],
    opts
  );

  const mutableHotPool = [...existing.editions];
  const dedupPool = [...existing.editions, ...archivedForDedup];
  const generatedResults = [];
  let updatedAny = false;

  for (const tgt of targets) {
    const id = makeEditionId(tgt.date, tgt.slot);
    if (!opts.force && existingIds.has(id)) {
      console.error(`[SKIP] ${id} already exists (preserved).`);
      continue;
    }

    const gen = await generateSingleEdition(tgt.date, tgt.slot, dedupPool, activeFeeds, opts.offline);
    const idx = mutableHotPool.findIndex(e => e.id === id);
    if (idx >= 0) mutableHotPool[idx] = gen.edition;
    else mutableHotPool.unshift(gen.edition);

    const dedupIdx = dedupPool.findIndex(e => e.id === id);
    if (dedupIdx >= 0) dedupPool[dedupIdx] = gen.edition;
    else dedupPool.unshift(gen.edition);

    existingIds.add(id);
    generatedResults.push(gen);
    updatedAny = true;
  }

  // In --dry-run, if all queued slots already existed cleanly, still exercise target slot in memory
  if (opts.dryRun && generatedResults.length === 0) {
    const gen = await generateSingleEdition(opts.date, opts.slot, dedupPool, activeFeeds, opts.offline);
    const idx = mutableHotPool.findIndex(e => e.id === gen.edition.id);
    if (idx >= 0) mutableHotPool[idx] = gen.edition;
    else mutableHotPool.unshift(gen.edition);
    generatedResults.push(gen);
  }

  const allMerged = mutableHotPool
    .filter(Boolean)
    .sort((a, b) => String(b.releaseAtHKT).localeCompare(String(a.releaseAtHKT)));

  const hotEditions = allMerged.slice(0, opts.maxHot);
  const overflowEditions = allMerged.slice(opts.maxHot);
  const hotIds = new Set(hotEditions.map(ed => ed.id));

  const archiveMap = new Map();
  for (const entry of existing.archiveIndex) {
    if (!entry || !entry.id || hotIds.has(entry.id)) continue;
    archiveMap.set(entry.id, entry);
  }

  const overflowByMonth = new Map();
  for (const ed of overflowEditions) {
    const month = String(ed.date).slice(0, 7);
    if (!overflowByMonth.has(month)) overflowByMonth.set(month, []);
    overflowByMonth.get(month).push(ed);
  }

  const nowIso = new Date().toISOString();
  const inMemoryArchives = new Map();

  for (const [month, edsToArchive] of overflowByMonth.entries()) {
    const archiveFileRel = `data/news-archive/${month}.json`;
    const { archiveFileAbs, editions: existingArchived } = readMonthlyArchive(archiveDir, month);
    const archivedById = new Map();
    for (const oldEd of existingArchived) {
      if (oldEd && oldEd.id) archivedById.set(oldEd.id, oldEd);
    }
    for (const newArchivedEd of edsToArchive) {
      archivedById.set(newArchivedEd.id, newArchivedEd);
    }

    const mergedMonthEditions = Array.from(archivedById.values())
      .sort((a, b) => String(b.releaseAtHKT).localeCompare(String(a.releaseAtHKT)));

    if (!opts.dryRun && updatedAny) {
      fs.mkdirSync(archiveDir, { recursive: true });
      const monthPayload = {
        version: 2,
        month,
        timezone: 'Asia/Hong_Kong',
        updatedAt: nowIso,
        editions: mergedMonthEditions
      };
      fs.writeFileSync(archiveFileAbs, `${JSON.stringify(monthPayload, null, 2)}\n`, 'utf8');
    } else if (opts.dryRun) {
      inMemoryArchives.set(month, mergedMonthEditions);
    }

    for (const ed of mergedMonthEditions) {
      if (hotIds.has(ed.id)) continue;
      archiveMap.set(ed.id, {
        id: ed.id,
        date: ed.date,
        slot: ed.slot,
        releaseTimeHKT: ed.releaseTimeHKT,
        releaseAtHKT: ed.releaseAtHKT,
        month,
        file: archiveFileRel,
        articleCount: countEditionArticles(ed)
      });
    }
  }

  const archiveIndex = Array.from(archiveMap.values())
    .filter(entry => entry && entry.id && !hotIds.has(entry.id))
    .sort((a, b) => String(b.releaseAtHKT).localeCompare(String(a.releaseAtHKT)));

  const latestGen = generatedResults[generatedResults.length - 1];
  const output = {
    version: 2,
    timezone: 'Asia/Hong_Kong',
    updateSlotsHKT: UPDATE_SLOTS,
    maxHotEditions: opts.maxHot,
    maxArticleAgeDays: MAX_ARTICLE_AGE_DAYS,
    totalRetainedEditions: hotEditions.length + archiveIndex.length,
    updatedAt: nowIso,
    generator: latestGen ? latestGen.generator : (existing.editions[0]?.sourceMode || 'preserved'),
    editions: hotEditions,
    archiveIndex
  };

  validateStorePayload(output, {
    archiveDir,
    expectedMinRetained: priorRetainedCount,
    inMemoryArchives: opts.dryRun ? inMemoryArchives : null
  });

  const sampleGen = latestGen || {
    edition: hotEditions[0],
    totalLive: 0,
    sourceMode: hotEditions[0]?.sourceMode || 'preserved',
    generator: output.generator
  };
  const summaryPayload = {
    dryRun: opts.dryRun,
    updated: Boolean(updatedAny && !opts.dryRun),
    generatedCount: generatedResults.length,
    generatedIds: generatedResults.map(g => g.edition.id),
    editionId: sampleGen.edition.id,
    editionDate: sampleGen.edition.date,
    editionSlot: sampleGen.edition.slot,
    generator: sampleGen.generator,
    sourceMode: sampleGen.sourceMode,
    totalLive: sampleGen.totalLive,
    counts: {
      hk: sampleGen.edition.regions.hk.length,
      china: sampleGen.edition.regions.china.length,
      world: sampleGen.edition.regions.world.length,
      ai: sampleGen.edition.regions.ai.length
    },
    hotEditionsCount: hotEditions.length,
    archiveIndexCount: archiveIndex.length,
    totalRetainedEditions: output.totalRetainedEditions,
    regionsPreview: REGION_KEYS.reduce((acc, rk) => {
      acc[rk] = sampleGen.edition.regions[rk].map(it => ({
        title: it.title,
        publishedDate: it.publishedDate,
        sourceName: it.sourceName,
        sourceUrl: it.sourceUrl
      }));
      return acc;
    }, {})
  };

  if (opts.dryRun) {
    console.log(JSON.stringify(summaryPayload, null, 2));
    return;
  }

  if (!updatedAny && fs.existsSync(outputPath)) {
    console.error(`[OK] No missing slots; preserved existing ${outputPath} (totalRetained=${output.totalRetainedEditions}).`);
    console.log(JSON.stringify(summaryPayload, null, 2));
    return;
  }

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');

  // Re-validate written output on disk as final guard
  const writtenCheck = JSON.parse(fs.readFileSync(outputPath, 'utf8'));
  validateStorePayload(writtenCheck, { archiveDir, expectedMinRetained: priorRetainedCount });

  console.error(
    `[OK] Updated ${outputPath}: generated=${generatedResults.map(g => g.edition.id).join(',') || 'none'} ` +
    `(hot=${hotEditions.length}, archived=${archiveIndex.length}, total=${output.totalRetainedEditions})`
  );
  console.log(JSON.stringify(summaryPayload, null, 2));
}

main().catch(err => {
  console.error('[ERROR] Failed to update daily news:', err);
  process.exit(1);
});
