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

function parseFeedItems(xml, fallbackSource) {
  if (!xml || typeof xml !== 'string') return [];
  const items = [];
  const rssBlocks = xml.match(/<item\b[\s\S]*?<\/item>/gi) || [];
  const atomBlocks = xml.match(/<entry\b[\s\S]*?<\/entry>/gi) || [];
  const blocks = rssBlocks.length > 0 ? rssBlocks : atomBlocks;

  for (const itemXml of blocks) {
    const rawTitle = stripCdataAndHtml(extractTag(itemXml, 'title'));
    const safeUrl = extractLink(itemXml);
    const rawDesc =
      stripCdataAndHtml(extractTag(itemXml, 'description')) ||
      stripCdataAndHtml(extractTag(itemXml, 'summary')) ||
      stripCdataAndHtml(extractTag(itemXml, 'content:encoded')) ||
      stripCdataAndHtml(extractTag(itemXml, 'content'));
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

    let cleanDesc = rawDesc;
    const normDesc = normalizeTitleForDedup(cleanDesc);
    const normTitle = normalizeTitleForDedup(cleanTitle);
    const isTitleEcho =
      !cleanDesc ||
      cleanDesc.length < 24 ||
      (normTitle && normDesc.startsWith(normTitle) && cleanDesc.length <= cleanTitle.length + 40) ||
      titleSimilarity(cleanDesc, cleanTitle) >= 0.65;

    if (isTitleEcho) {
      cleanDesc = '';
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

function extractArticleSubject(title) {
  let s = String(title || '').trim();
  s = s.replace(/（只有中文）|（附圖）|（短片）|（圖）/g, '');
  s = s.replace(/\\[^-\s]+\s*-\s*[^\s\-]{1,16}$/, '');
  s = s.replace(/\s*-\s+[^\s\-]{1,20}$/, '');
  s = s.replace(/-[^\s\-]{1,8}$/, '');
  s = s.replace(/\s+文[：:]\s*.*$/, '');
  s = s.replace(/^《[^》]{1,12}》[：:]\s*/, '');
  s = s.replace(/\s+/g, ' ').trim();

  if (s.length > 36) {
    const parts = s.split(/[：:｜|；;，,—]+/).map(p => p.trim()).filter(Boolean);
    if (parts.length > 0 && parts[0].length >= 8 && parts[0].length <= 36) {
      s = parts[0];
    } else if (parts.length >= 2 && `${parts[0]}：${parts[1]}`.length <= 36) {
      s = `${parts[0]}：${parts[1]}`;
    } else {
      let cut = s.slice(0, 32).trim();
      if (/[A-Za-z0-9]$/.test(cut) && /^[A-Za-z0-9]/.test(s.slice(32))) {
        cut = cut.replace(/[A-Za-z0-9-]+$/, '').trim() || cut;
      }
      s = `${cut}…`;
    }
  }

  // Close any unmatched Chinese corner quotes left by clause trimming
  const openCount = (s.match(/「/g) || []).length;
  const closeCount = (s.match(/」/g) || []).length;
  if (openCount > closeCount) {
    s = s.replace(/」?$/, '」');
  }
  return s || '近期時事發展';
}

function cleanNewsSummary(rawSummary, title, regionLabel, sourceName, profileLabel) {
  let text = String(rawSummary || '').replace(/\s+/g, ' ').trim();
  const isGenericOld = text.startsWith('近期備受關注的') && text.includes('焦點議題：');
  const normTitle = normalizeTitleForDedup(title);
  const normText = normalizeTitleForDedup(text);
  const isEcho = !text || text.length < 24 || isGenericOld ||
    (normTitle && normText.startsWith(normTitle) && text.length <= title.length + 40);

  if (isEcho) {
    const src = sourceName || '新聞資訊';
    return `綜合${src}報道，${regionLabel}近期關注「${title}」（屬「${profileLabel}」範疇），非常適合作為小六升中面試的三步公式練習題，思考成效、挑戰與學生行動。`;
  }

  text = text
    .replace(/\s*\[\s*(?:…|\.{3})\s*\]\s*/g, '……')
    .replace(/\s+/g, ' ')
    .trim();

  if (text.length > 155) {
    const slice = text.slice(0, 152);
    const punctIdx = Math.max(
      slice.lastIndexOf('。'),
      slice.lastIndexOf('！'),
      slice.lastIndexOf('？'),
      slice.lastIndexOf('；')
    );
    text = punctIdx >= 70 ? slice.slice(0, punctIdx + 1) : `${slice.trim()}…`;
  }
  return text;
}

const SUBTOPIC_PROFILES = [
  {
    id: 'campus-digital-incident',
    label: '校園數碼系統與應變',
    categoryTag: '教育與成長',
    keywords: ['校園數碼', '危機應變', '資訊安全'],
    match: text => /故障|事故|恢復服務|當機|停頓|網絡安全|系統異常|eClass|停課|緊急應變/i.test(text),
    angles: [
      s => `「${s}」考驗學校與師生的數碼應變及危機管理，考官會留意同學在電子工具失靈時能否冷靜改用備案繼續學習。`,
      s => `從「${s}」探討校園過度依賴單一電子平台的風險，重點在於展現自律備份與溝通協作能力。`
    ],
    zhQuestions: [
      s => `針對「${s}」，如果學校的電子內聯網突然暫停運作，作為學生你會怎樣維持日常功課與通知溝通？`,
      s => `從「${s}」事件中，你認為學校推行電子學習時應同時做好哪些後備方案和資訊保安？`
    ],
    enQuestions: [
      'What should students and schools do to stay prepared if a digital learning platform suddenly goes down?',
      'Do you think schools rely too much on online platforms for homework and notices? Why or why not?',
      'How can students keep their personal study schedules organized without checking an app every day?',
      'What lesson about backup planning can schools learn from technology outages?'
    ],
    pros: [
      s => `電子教學與校務系統平日能加快家校通知與功課管理；經歷「${s}」後，亦能促使機構檢視系統穩定度及建立應變機制。`,
      s => `推動校園數碼化有助提升行政與學習效率，而處理「${s}」的經驗亦讓學校與科技供應商更重視系統備份與修復能力。`
    ],
    cons: [
      s => `正如「${s}」所反映，當師生過分依賴單一網上平台，一旦出現技術故障或網絡中斷，功課遞交與家校溝通便會大受影響。`,
      s => `若缺乏離線備案及定期檢查機制，「${s}」這類事故容易令師生手忙腳亂，亦提醒大家關注系統安全與資料備份。`
    ],
    myViews: [
      s => `面對「${s}」，我認為校園數碼化固然方便，但必須「電子便利與紙本／後備方案並行」，才不會被單一故障打亂學習節奏。`,
      s => `對於「${s}」，我覺得科技工具只是輔助，保持良好的紙本記錄與離線應變習慣，才能令學習更加穩妥。`
    ],
    actions: [
      s => `因應「${s}」的啟示，我會養成每天用手冊抄寫功課清單、重要作業定期雙重備份的習慣，並冷靜配合老師的臨時安排。`,
      s => `經歷「${s}」後，我建議學校保留傳統公告與緊急聯絡渠道，而我自己亦會減少臨近限期才上網交功課的習慣。`
    ]
  },
  {
    id: 'ai-energy-climate',
    label: 'AI 算力與能源耗用',
    categoryTag: '科技與AI',
    keywords: ['AI耗電', '綠色算力', '節能環保'],
    match: text =>
      /(?:AI|人工智能|人工智慧|Gemini|ChatGPT|Claude|算力|大模型|數據中心)/i.test(text) &&
      /(?:耗電|吃電|電力|能源|用電|散熱|碳排|綠電)/i.test(text),
    angles: [
      s => `「${s}」將人工智能發展與能源消耗扣連，考官喜歡學生能同時思考科技便利與環保節能的平衡。`,
      s => `透過「${s}」展示跨領域思維：科技進步不能只求速度，更要關注算力背後的電力成本與綠色轉型。`
    ],
    zhQuestions: [
      s => `談到「${s}」，我們在日常頻密使用 AI 工具時，為什麼也要留意背後的能源消耗與環保代價？`,
      s => `針對「${s}」揭示的算力用電問題，你認為科技公司與學生用戶各自可以怎樣節能減碳？`
    ],
    enQuestions: [
      'Why is energy consumption becoming a major challenge as more people use AI tools every day?',
      'How can we balance the convenience of powerful AI models with protecting the environment?',
      'Should students think before sending unnecessary prompts to AI if computing uses a lot of electricity?',
      'What role can renewable energy play in powering future AI data centres?'
    ],
    pros: [
      s => `認識「${s}」有助公眾看清生成式及推理型 AI 的真實能源代價，並鼓勵科研人員研發更省電高效的演算法與清潔能源方案。`,
      s => `強大的 AI 模型能解決複雜醫療與科學難題，而討論「${s}」正能推動業界改善晶片與數據中心散熱效率。`
    ],
    cons: [
      s => `「${s}」提醒我們，無節制地訓練與重複呼叫大型推理模型會急劇推高用電量與碳排放，加劇電網與環境負擔。`,
      s => `許多使用者只看到屏幕上的即時回覆，卻忽略「${s}」背後龐大的電力與水資源冷卻消耗，容易造成隱性浪費。`
    ],
    myViews: [
      s => `就「${s}」而言，我支持「聰明並有節制地用 AI」——善用它解決真正需要的問題，而非把高耗能模型當成玩具濫用。`,
      s => `看過「${s}」後，我覺得科技創新的同時必須推動綠電配套與節能設計，才能讓人工智能走得更長遠。`
    ],
    actions: [
      s => `記住「${s}」的提醒，我會把簡單查詞交給普通字典或基礎工具，只於深入複習時才精準提問 AI，並實踐日常節約用電。`,
      s => `面對「${s}」，我認為企業應公開模型碳足跡並採用再生能源，而我在家用電腦與 AI 時亦要減少無謂查詢與待機耗電。`
    ]
  },
  {
    id: 'ai-healthcare',
    label: '智慧醫療與 AI 應用',
    categoryTag: '科技與AI',
    keywords: ['智慧醫療', '醫療AI', '健康科技'],
    match: text =>
      /(?:AI|人工智能|人工智慧|機械人|機器人|大模型|演算法)/i.test(text) &&
      /(?:醫療|醫院|診斷|臨床|醫護|病變|Healthcare|照護)/i.test(text),
    angles: [
      s => `「${s}」是把前沿人工智能轉化為造福人類健康的具體例子，適合強調「科技向善」及醫護專業仍不可取代。`,
      s => `討論「${s}」時可點出 AI 幫助醫護分擔分析重擔，但關懷病人與最終臨床決定仍須由醫生把關。`
    ],
    zhQuestions: [
      s => `關於「${s}」，AI 參與醫療診斷與照護能為醫生和病人帶來什麼實際幫助？又有哪些風險要防範？`,
      s => `如果未來醫院更多應用「${s}」提到的技術，你認為人與科技應如何分工合作？`
    ],
    enQuestions: [
      'How can artificial intelligence help doctors and hospitals care for patients better?',
      'Why must human doctors always make the final decision even when using medical AI?',
      'What privacy protections are needed when hospitals use AI to analyse patient data?',
      'In what ways can technology improve healthcare for elderly people in Hong Kong?'
    ],
    pros: [
      s => `透過「${s}」，AI 能快速比對大量醫學影像與健康數據，協助醫護更早發現病徵並減輕前線工作壓力，讓更多病人及時受惠。`,
      s => `「${s}」展現跨界醫療創科的潛力，有助提升診斷準確度與偏遠地區照護覆蓋率，把先進科技直接用於守護生命。`
    ],
    cons: [
      s => `推動「${s}」時必須高度保障病人醫療私隱，亦要防止演算法誤判，因此絕不能讓機器完全取代真實醫生的檢查與判斷。`,
      s => `先進醫療系統造價與維護門檻較高，「${s}」在普及過程中亦需注意醫療資源公平分配與醫護人員的培訓成本。`
    ],
    myViews: [
      s => `我十分支持「${s}」所示的智慧醫療方向，但前提是把 AI 定位為醫生的得力助手，讓醫生省下文書時間，更專心關懷病人。`,
      s => `對於「${s}」，我認為科技在醫療上能大派用場，只要配合嚴格的私隱規範與臨床覆核，便能安全地提升整體健康質素。`
    ],
    actions: [
      s => `受「${s}」啟發，我認識到未來醫療既需要程式編寫人才，也需要有同理心的醫護人員；我會努力學好科學與英文為未來準備。`,
      s => `面對「${s}」，我也提醒自己科技再先進仍重在預防疾病，因此我會堅持均衡飲食、睡眠充足與適量運動，保護好自己身體。`
    ]
  },
  {
    id: 'ai-governance-safety',
    label: 'AI 治理與數碼安全',
    categoryTag: '科技與AI',
    keywords: ['AI監管', '數碼安全', '科技倫理'],
    match: text =>
      /(?:AI|人工智能|人工智慧|OpenAI|大模型|生成式|深度學習)/i.test(text) &&
      /(?:監管|專責機構|提案|治理|法規|立法|安全|網安|資安|深偽|私隱|風險|規範|標準|倫理)/i.test(text),
    angles: [
      s => `「${s}」聚焦人工智能治理、監管機制與網絡安全，考官最看重學生是否具備批判思考與自我保護的數碼素養。`,
      s => `以「${s}」切入科技倫理題：創新速度很快，因此法律規範與安全護欄必須同步跟上。`
    ],
    zhQuestions: [
      s => `看過「${s}」後，你認為為什麼全球各地都需要為人工智能設立清晰的監管或安全標準？`,
      s => `在「${s}」提到的 AI 與網安時代，中學生上網時應該怎樣防範假資訊與私隱外洩？`
    ],
    enQuestions: [
      'Why do governments and technology companies need clear safety rules for artificial intelligence?',
      'What online risks should young students watch out for in the age of generative AI?',
      'How can schools teach students to verify whether an AI-generated picture or story is real?',
      'Do safety regulations slow down innovation, or do they help technology grow safely?'
    ],
    pros: [
      s => `推動「${s}」能為快速演進的人工智能建立清晰安全底線，協助防範深偽詐騙、網絡攻擊與私隱濫用，令市民更安心使用新科技。`,
      s => `「${s}」促進政府、業界與學界共同制定負責任的 AI 標準，有助兼顧創科競爭力與公眾利益。`
    ],
    cons: [
      s => `如果缺乏國際協調，各國在「${s}」上的標準不一，可能令規管出現漏洞，或令小型創科團隊面對較高的合規成本。`,
      s => `技術變化往往比立法快，「${s}」若只靠條文而忽略公眾與青少年安全教育，執行成效仍會打折扣。`
    ],
    myViews: [
      s => `針對「${s}」，我認為自由創新與安全監管並非對立，正如馬路要有交通燈，AI 有明確安全規則才能讓社會放心使用。`,
      s => `我支持像「${s}」一樣及早討論 AI 治理，因為科技發展最終要以人的安全、誠信與尊嚴為核心。`
    ],
    actions: [
      s => `結合「${s}」，我會時刻記住「多方求證、不亂上傳個人與同學相片資料」，亦不會輕信來歷不明的 AI 影片與訊息。`,
      s => `我建議學校多舉辦配合「${s}」議題的資訊素養工作坊，教導同學辨識假新聞與深偽陷阱，並保護帳號密碼安全。`
    ]
  },
  {
    id: 'ai-chips-hardware',
    label: 'AI 晶片與硬件產業',
    categoryTag: '科技與AI',
    keywords: ['AI算力', '晶片產業', '科技供應鏈'],
    match: text =>
      /(?:AI|人工智能|算力|大模型|邊緣AI|Edge AI)/i.test(text) &&
      /(?:晶片|芯片|漲價|產能|半導體|手機|電腦|主機|硬件|硬體|人機介面|算力底座|股)/i.test(text),
    angles: [
      s => `「${s}」揭示軟件 AI 熱潮背後對半導體、算力與電子消費品的連鎖影響，能展現同學看事情的因果連結能力。`,
      s => `討論「${s}」時可從產業新聞延伸至日常消費態度：理解電子產品背後的資源成本，學會珍惜設備而非盲目換機。`
    ],
    zhQuestions: [
      s => `「${s}」談到 AI 算力與晶片需求的變化，你認為這會怎樣影響一般家庭與學生使用電子產品？`,
      s => `面對電子產品及晶片供應緊缺（「${s}」），青少年在消費和愛護科技器材方面可以有什麼反思？`
    ],
    enQuestions: [
      'Why does high demand for AI computing affect the price and supply of everyday computers and phones?',
      'What can students learn about smart consumer choices when electronic devices become more expensive?',
      'How do hardware breakthroughs like chips make artificial intelligence faster and smarter?',
      'Why is taking good care of our existing digital devices good for both our families and the planet?'
    ],
    pros: [
      s => `「${s}」帶動半導體、邊緣運算與新一代智能終端研發投資，長遠令日後電腦、手機及學習器材運算更流暢省電。`,
      s => `各地加強關注「${s}」相關的基礎設施建設，有助企業把握數字經濟轉型機遇並培育本地工程科研人才。`
    ],
    cons: [
      s => `正如「${s}」所指，當大量資源傾斜至大型 AI 算力建設時，消費電子產品或面臨加價及供應緊缺，增加家庭開支壓力。`,
      s => `半導體與數據基建耗用大量稀有金屬與投資，「${s}」亦提醒市場需防範盲目擴張與過度換機造成的電子垃圾問題。`
    ],
    myViews: [
      s => `看過「${s}」後，我覺得產業發展科技固然重要，但作為普通使用者更應理性消費，按實際學習需要挑選及保養器材。`,
      s => `對於「${s}」，我認為算力底座是未來科技競爭的關鍵，但同時也應讓教育與普羅大眾受惠，避免加劇數碼鴻溝。`
    ],
    actions: [
      s => `受「${s}」啟發，我會更加愛惜現有的電腦與平板電腦，不盲目追逐最新型號，並在科學課與創科活動積極打好數理基礎。`,
      s => `考慮到「${s}」反映的資源代價，我會和家人做好設備定期清潔與保養，延長電子產品壽命，減少不必要更換與電子廢物。`
    ]
  },
  {
    id: 'ai-robotics-industry',
    label: '機械人與智慧產業',
    categoryTag: '科技與AI',
    keywords: ['機械人', '大灣區創科', '產業落地'],
    match: text => /機械人|機器人|人形|自動駕駛|無人機|自動化|投資回報|產業落地/i.test(text),
    angles: [
      s => `「${s}」展現機械人技術走出實驗室並走進生活場景，考官常問：未來哪些工作仍最需要人類的情感與創意？`,
      s => `藉「${s}」連繫大灣區或全球創科合作，重點在於思考機械人應協助人類做危險或重複工作，而非取代人的價值。`
    ],
    zhQuestions: [
      s => `就「${s}」提到的機械人發展，你認為未來生活中有哪些工作適合交給機械人？哪些地方一定要由人類負責？`,
      s => `面對機械人與自動化普及（「${s}」），中學生現在應培養什麼難以被機器取代的能力？`
    ],
    enQuestions: [
      'Which jobs or tasks are best suited for robots, and what should always be done by humans?',
      'What human qualities cannot be replaced by robots or automation in the future?',
      'How can robots help communities care for elderly citizens or improve workplace safety?',
      'What skills should students build today to work well alongside intelligent machines?'
    ],
    pros: [
      s => `「${s}」推進機械人在物流、巡檢、長者照護及精準製造等場景落地，能替人類承擔高危或繁瑣工作並提升城市效率。`,
      s => `透過區域協作實踐「${s}」，工程師與科研人才可共享測試場景，加快創新成果惠及民生。`
    ],
    cons: [
      s => `隨著「${s}」逐步普及，部分重複性工種可能轉型，社會須協助勞工再培訓，並確保智能設備操作安全無誤。`,
      s => `技術落地成本高昂且法規仍在完善，「${s}」亦需經過充分安全測試才可廣泛進入街道、校園與家庭環境。`
    ],
    myViews: [
      s => `我十分期待「${s}」帶來的便利，但我更相信「人類創造力＋機械人執行力」的拍檔模式，創意、溝通與愛心永遠屬於人類。`,
      s => `對「${s}」的發展我抱正面態度，只要加強安全驗證與職業轉型支援，智能機械人可以成為改善生活的好幫手。`
    ],
    actions: [
      s => `看到「${s}」的趨勢，我會多參加學校的 STEM 編程、演說與小組合作項目，鍛煉無法被機械取代的創意與解難能力。`,
      s => `因應「${s}」，我對科學背後的工程設計更感興趣，平日遇到生活小難題會先動手嘗試設計改善方法，培養創科思維。`
    ]
  },
  {
    id: 'ai-education-learning',
    label: 'AI 與教育學習',
    categoryTag: '科技與AI',
    keywords: ['AI學習', '數碼素養', '獨立思考'],
    match: text =>
      /(?:AI|人工智能|人工智慧|生成式)/i.test(text) &&
      /(?:教育|學校|學生|學習|寫作|課堂|教學|素養|校園)/i.test(text),
    angles: [
      s => `「${s}」貼近同學日常溫習與功課經驗，面試時切忌空談功能，務必要強調「先自己思考、保持學術誠信」。`,
      s => `以「${s}」回應校方最關心的數碼素養題：如何將 AI 變成隨身問功課導師，而不是偷懶抄答案的工具。`
    ],
    zhQuestions: [
      s => `就「${s}」討論的校園人工智能應用，你認為同學應怎樣使用 AI 幫助溫習而又不會變成抄襲？`,
      s => `如果老師按「${s}」引入新的 AI 學習方式，你最希望用它輔助哪一科？有什麼守則要遵守？`
    ],
    enQuestions: [
      'How can students use AI tools as a helpful study coach without cheating on homework?',
      'What rules should students follow when using generative AI for writing or projects?',
      'Do you think AI can replace classroom teachers? Why or why not?',
      'How do you double-check information when an AI assistant gives you an answer?'
    ],
    pros: [
      s => `實踐「${s}」能讓同學隨時獲得度身訂造的重點提示、練習題與英語對話機會，有助縮小不同學習起點的差距。`,
      s => `「${s}」減輕老師部分重複備課負擔，讓師生在課堂上有更多時間進行深度互動討論與創意實驗。`
    ],
    cons: [
      s => `推展「${s}」時最怕學生過度依賴生成工具直接代做功課，導致大腦懶於思考，同時 AI 亦可能輸出錯誤資料誤導學習。`,
      s => `若缺乏清晰引導，「${s}」或引發學術誠信爭議與過長屏幕時間問題，需老師與家長一同建立使用守則。`
    ],
    myViews: [
      s => `我認同「${s}」提倡人機協作學習的方向，但堅持「AI 只作參考與校對教練」，文章結構與觀點必須由自己原創思考。`,
      s => `面對「${s}」，我認為老師的鼓勵與同學之間的真誠交流永遠最重要，AI 只能輔助練習，不能取代真實成長體驗。`
    ],
    actions: [
      s => `實踐「${s}」的正確態度，我用 AI 查英文文法或整理重點時會堅持「先動筆、再比較、必查證」，並標明參考工具。`,
      s => `我建議同學在溫習時多跟父母與師長討論心得，把「${s}」學到的數碼技巧結合紙本筆記，兼顧效率與獨立思考。`
    ]
  },
  {
    id: 'culture-heritage-museum',
    label: '文化藝術與歷史保育',
    categoryTag: '社區與文化',
    keywords: ['文化傳承', '博物館', '非物質文化遺產'],
    match: text => /故宮|博物館|非遺|非物質文化遺產|西九|文化區|藝術|歷史(?:文物|古蹟|遺產|展覽|建築|記憶|故事|文化)|展覽|文學|戲曲|館長|文明交流/i.test(text),
    angles: [
      s => `「${s}」緊扣中華文化承傳與香港文化地標建設，面試時若能說出一件印象深刻的展品或傳統手藝經驗，會極具說服力。`,
      s => `透過「${s}」展現個人人文氣息：文化並非老舊古板，透過創意展示可以連結年輕一代與世界對話。`
    ],
    zhQuestions: [
      s => `談到「${s}」，你認為讓年輕人認識博物館與傳統文化有什麼意義？怎樣能吸引更多同學參與？`,
      s => `如果由你向海外小學生介紹「${s}」提到的文化亮點或香港文化景點，你會怎樣推介？`
    ],
    enQuestions: [
      'Why is it meaningful for young people to visit museums and learn about traditional culture?',
      'How can traditional cultural heritage be presented in an exciting way for primary and secondary students?',
      'Which museum or cultural activity in Hong Kong or China would you recommend to a visitor?',
      'How does cultural exchange help people from different countries understand each other better?'
    ],
    pros: [
      s => `推進「${s}」有助保育珍貴歷史記憶與傳統工藝智慧，並讓市民及學生不用遠行也能近距離欣賞高質素展覽及跨國文化交流。`,
      s => `透過「${s}」等文化盛事，城市能增強文化自信與旅遊吸引力，亦為青少年提供課本以外的美感與歷史薰陶。`
    ],
    cons: [
      s => `營運與保育像「${s}」這類文化項目需長期資源投入，也要思考如何用生動導賞吸引忙於學業的青少年主動走進場館。`,
      s => `推廣「${s}」這類文化項目時，須在「旅遊商業化」與「維護文物原真性」之間取得平衡，避免文化體驗變得流於表面打卡。`
    ],
    myViews: [
      s => `我很欣賞「${s}」對文化承傳的重視，因為只有認識自己的文化根源，我們走向國際時才能自信地分享自己的故事。`,
      s => `我覺得「${s}」很有意思，若能結合數碼互動導賞或校園工作坊，傳統文化一定會成為同學眼中最酷的體驗。`
    ],
    actions: [
      s => `配合「${s}」，我計劃趁假期與家人參觀博物館或文化展覽，並把最喜歡的展品故事寫成閱讀筆記，在面試分享見聞。`,
      s => `我期望升中後參加學校的歷史、中文或文化學會，向身邊同學推廣像「${s}」這類有意義的文化交流與導賞活動。`
    ]
  },
  {
    id: 'environment-ecology',
    label: '環保減碳與生態保育',
    categoryTag: '環保與氣候',
    keywords: ['環保減碳', '生態保育', '可持續發展'],
    match: text => /環保|氣候|碳中和|減碳|回收|廚餘|走塑|新能源|電動車|太陽能|風電|海洋|珊瑚|熊貓|國家公園|生態|綠化|節能|水資源/i.test(text),
    angles: [
      s => `「${s}」圍繞環境保育與綠色發展，升中面試必看「微觀行動力」——你每天做得到的環保小習慣是什麼？`,
      s => `從「${s}」切入可持續發展視角：保護自然與應對氣候變化需要政策配合，更離不開每位小市民的堅持。`
    ],
    zhQuestions: [
      s => `關於「${s}」，這項環保或生態發展為地球與社區帶來什麼好處？小學生可以從哪件日常小事呼應？`,
      s => `若你在中學推動配合「${s}」精神的校園環保日，你會設計什麼既有創意又容易持續的活動？`
    ],
    enQuestions: [
      'What small eco-friendly habits can you practise every day to support environmental protection?',
      'Why is protecting natural habitats and biodiversity important for our future?',
      'How can your school reduce waste and save energy in daily campus life?',
      'What challenges might people face when switching to greener lifestyles, and how can we help?'
    ],
    pros: [
      s => `推動「${s}」能減少資源浪費與碳排放，守護珍貴動植物棲息地及潔淨空氣水源，令社區邁向更健康的可持續發展。`,
      s => `「${s}」不單改善生態環境，亦鼓勵青少年關注氣候科學與綠色科技，培養對地球負責任的公民意識。`
    ],
    cons: [
      s => `實踐「${s}」初期往往面對成本投入、設施配套或改變便利習慣的阻力，需要長期宣傳教育和社區支持才見成效。`,
      s => `部分綠色項目見效需時數年，「${s}」更需要市民持之以恆參與，不可只有三分鐘熱度。`
    ],
    myViews: [
      s => `我非常支持「${s}」，雖然環保習慣有時會帶來少許不便，但為了保護大自然與下一代的宜居環境，絕對值得堅持。`,
      s => `對於「${s}」，我相信「聚沙成塔」的道理——每位同學每天節省一度電或少用一件即棄品，加起來便是巨大改變。`
    ],
    actions: [
      s => `響應「${s}」，我會堅持自備水樽與環保餐具、珍惜食物不廚餘，並在屋苑與學校認真做好乾淨回收分類。`,
      s => `看過「${s}」後，我打算邀請爸媽及同學一起減少外賣即棄包裝與多乘搭公共交通，將綠色承諾融入日常生活。`
    ]
  },
  {
    id: 'education-policy-hub',
    label: '教育發展與校園成長',
    categoryTag: '教育與成長',
    keywords: ['教育規劃', '全人發展', '學習體驗'],
    match: text => /教育|課程|學校|學生|大學|中學|小學|閱讀|圖書館|書展|課本|獎學金|技能大賽|STEM|STEAM|教育樞紐|考評|升學/i.test(text),
    angles: [
      s => `「${s}」直接與教育趨勢、學校生活或國際學習視野相關，面試最適合連結自身學習目標與升中期待作答。`,
      s => `透過「${s}」展現自主學習與均衡發展態度：好成績之外，也要重視品德、閱讀與多元探索。`
    ],
    zhQuestions: [
      s => `看到「${s}」，你認為這項教育發展對中小學生培養長遠學習能力有什麼啟發？`,
      s => `展望升上中學，若學校配合「${s}」的方向開展新活動，你最想嘗試哪方面？你打算怎樣安排時間？`
    ],
    enQuestions: [
      'How do educational programmes outside textbooks help students discover their strengths?',
      'What new learning opportunity or club are you most excited to join in secondary school?',
      'How can Hong Kong schools combine local strengths with an international learning vision?',
      'How do you keep a healthy balance between studying hard and exploring personal interests?'
    ],
    pros: [
      s => `推展「${s}」能豐富課程設計與升學出路，鼓勵學生走出死記硬背的框框，透過跨學科體驗及國際交流發掘個人潛能。`,
      s => `「${s}」重視教育質素與多元能力培養，有助學生建立自主學習習慣，更自信地迎接未來中學與社會挑戰。`
    ],
    cons: [
      s => `教育改革在「${s}」落實階段或會增加師生適應成本；若課外活動過多而缺乏妥善時間管理，反而可能添增同學壓力。`,
      s => `不同家庭的支援資源各有差異，推動「${s}」時須確保各區學生都能公平獲得優質學習機會與配套支援。`
    ],
    myViews: [
      s => `我認同「${s}」帶來更多元化的成長視野，我覺得最好的學習是把書本知識結合真實體驗與朋輩協作。`,
      s => `看過「${s}」後，我認為升上中學最重要是保持好奇心與時間管理能力，在學業與課外興趣間找到最適合自己的節奏。`
    ],
    actions: [
      s => `呼應「${s}」，我正為升中訂立每天閱讀與預習時間表，並計劃積極參加學會與跨科專題研習，主動向老師請教。`,
      s => `面對「${s}」所示的新機遇，我會更用心練好兩文三語基礎，同時多參與團隊合作活動，培養抗逆力與主動發問習慣。`
    ]
  },
  {
    id: 'health-sports-wellbeing',
    label: '體育運動與身心健康',
    categoryTag: '身心健康',
    keywords: ['主動健康', '體育精神', '減壓作息'],
    match: text => /運動|體育|主動健康|健康|奧運|全運會|精神健康|心理|睡眠|飲食|減壓|視力|體能|跑步/i.test(text),
    angles: [
      s => `「${s}」聚焦主動健康與體育活力，考官很喜歡聽到小六同學在繁重功課中如何透過運動與作息保持開朗與專注。`,
      s => `藉「${s}」分享個人運動或抗逆經驗：健康不只是沒有生病，更包括情緒管理與與隊友並肩作戰的精神。`
    ],
    zhQuestions: [
      s => `就「${s}」的理念，你認為「主動健康」與規律運動怎樣幫助面對升中壓力的同學提升專注力？`,
      s => `如果要在繁忙的功課時間表中實踐「${s}」的精神，你會怎樣安排每日運動與休息？`
    ],
    enQuestions: [
      'How does regular exercise help students stay focused and positive during busy exam weeks?',
      'What does taking active care of your own health mean to you as a growing teenager?',
      'What sport or physical activity do you enjoy most, and how does it help your teamwork or resilience?',
      'How can schools encourage students to spend less time on screens and move more every day?'
    ],
    pros: [
      s => `提倡「${s}」有助增強青少年的體能抵抗力並釋放讀書壓力，更可在團隊運動中學會溝通合作與面對輸贏的體育精神。`,
      s => `將「${s}」的理念融入生活能幫助學生改善睡眠與情緒質素，精力充沛地應對中學階段更充實的課程。`
    ],
    cons: [
      s => `雖然大家都明白「${s}」的重要，但不少香港學生仍受功課繁重或長時間使用手機電腦影響，往往犧牲了睡眠與運動時間。`,
      s => `若缺乏合適場地配套或只是一時熱潮，「${s}」便難以幫助不愛運動的同學真正養成恆常鍛煉的好習慣。`
    ],
    myViews: [
      s => `我非常支持「${s}」強調主動照顧健康的想法，因為身體與情緒穩定是一切學習的基石，休息與運動絕非浪費時間。`,
      s => `對於「${s}」，我認為體育不一定要爭奪獎牌，最重要是享受揮汗的快樂，以及在挑戰中學會不輕言放棄。`
    ],
    actions: [
      s => `響應「${s}」，我會每天抽空進行半小時跳繩、跑步或伸展運動，並遵守每溫習四十分鐘就遠望護眼的原則。`,
      s => `受「${s}」鼓勵，遇到測驗緊張時我會用深呼吸與運動減壓，並主動找父母、老師或好朋友傾訴心事，照顧情緒健康。`
    ]
  },
  {
    id: 'diplomacy-global-coop',
    label: '國際交流與公共協作',
    categoryTag: '社區與文化',
    keywords: ['國際協作', '跨界交流', '世界視野'],
    match: text => /峰會|外交|會見|晤|國際刑警|聯合國|合作|協議|公約|多邊|全球|夥伴關係|G20|APEC|代表團|論壇/i.test(text),
    angles: [
      s => `「${s}」反映香港與各地在國際舞台及區域協作上的連繫，考官喜歡學生能用平和、雙贏與溝通的角度看國際合作。`,
      s => `借「${s}」展示宏觀世界視野：無論科技創新、治安防護或全球挑戰，都需要不同國家與專業團隊共同協作。`
    ],
    zhQuestions: [
      s => `就「${s}」所見的國際或跨地合作，你認為不同地方加強溝通與經驗交流有什麼正面價值？`,
      s => `香港常扮演「超級聯繫人」與國際交流平台角色（見「${s}」），中學生應培養哪些能力把握機會？`
    ],
    enQuestions: [
      'Why is international cooperation so important for solving global or technological challenges today?',
      'How can Hong Kong act as a bridge connecting China and the rest of the world?',
      'What skills help young students communicate respectfully with people from different cultures?',
      'Why do leaders and experts from different countries meet regularly at international summits?'
    ],
    pros: [
      s => `透過「${s}」加強跨境交流與高層對話，能共享專業知識、科技創新及執法或治理經驗，推動更穩定共贏的合作關係。`,
      s => `香港及各地代表參與「${s}」，有助拓展國際網絡並讓本地專業團隊與世界最新標準接軌，增強城市影響力。`
    ],
    cons: [
      s => `跨國及跨界協作在「${s}」推進過程中，難免因各地制度、文化與利益差異而需較長時間協調磨合。`,
      s => `高層會議與合作協議之後，仍須考驗實際落地執行力與持續溝通，「${s}」的成效需要長遠追蹤檢視。`
    ],
    myViews: [
      s => `看過「${s}」，我覺得無論大至國際合作還是小至校園小組作業，多聆聽不同意見、求同存異才能真正共同進步。`,
      s => `對於「${s}」，我認為香港憑藉雙語優勢與開放視野，應該積極參與國際合作，為世界與國家貢獻專業力量。`
    ],
    actions: [
      s => `受「${s}」啟發，我會更用心學好中文、普通話與英語，平時多閱讀國際時事，培養尊重多元文化與自信表達的能力。`,
      s => `在學校的小組合作與領袖訓練中，我會實踐「${s}」般的合作精神——分工互信、清晰溝通，讓團隊發揮一加一大於二的力量。`
    ]
  },
  {
    id: 'economy-trade-transport',
    label: '經濟發展與社區脈動',
    categoryTag: '社區與文化',
    keywords: ['經濟活力', '跨境交流', '城市發展'],
    match: text => /招商|引資|駐港公司|航空|客量|旅遊|高鐵|港鐵|交通|經濟|貿易|自貿|盛事|免簽|消費|市場|投資/i.test(text),
    angles: [
      s => `「${s}」反映地區經濟動能、旅運往來或城市便利度，考官期望同學看到「發展同時兼顧市民生活質素與可持續」的平衡思考。`,
      s => `討論「${s}」時可舉生活見聞為例，說明旅遊、招商或交通恢復怎樣為社區帶來機會，同時思考怎樣保持城市整潔與有禮。`
    ],
    zhQuestions: [
      s => `看到「${s}」反映的經濟或旅運脈動，這對市民工作生活與青少年未來發展有什麼好處與需要注意的地方？`,
      s => `在城市對外吸引企業與旅客（「${s}」）的同時，我們作為香港年輕人怎樣展現好客與有禮一面？`
    ],
    enQuestions: [
      'How do business growth and convenient travel bring new opportunities to a city and its citizens?',
      'What problems might happen if tourism grows very quickly, and how can a city manage them well?',
      'What makes Hong Kong an attractive place for international companies and visitors?',
      'How can young students show kindness and good manners to guests from around the world?'
    ],
    pros: [
      s => `「${s}」的正面數據帶動就業機會、企業投資與民間商業交流，亦方便市民外出探索世界及促進城市保持繁榮活力。`,
      s => `透過「${s}」帶來的互動往來，不同地方的人能親身體驗當地生活與創新產業，有助加強互相理解與經濟韌性。`
    ],
    cons: [
      s => `商業與人流急增（如「${s}」）有時亦會帶來物價上升、交通擠迫或環境衛生壓力，需城市做好基建分流與配套支援。`,
      s => `在重視「${s}」帶來的短期經濟成果之餘，也須確保基層家庭與中小企同樣受惠，兼顧生活空間與環保承受力。`
    ],
    myViews: [
      s => `我樂見「${s}」展現的活力，因為社會繁榮能創造更多學習和工作機會，但城市的真正溫度更在於有禮共融與環保秩序。`,
      s => `對於「${s}」，我認為吸引外界人才與旅客前來的同時，一定要保留香港獨特的社區人情味與高效率公共交通文化。`
    ],
    actions: [
      s => `呼應「${s}」的城市精神，日常生活中我會做到乘搭交通工具讓座守禮、愛護市區整潔，向海內外朋友呈現香港良好形象。`,
      s => `面對「${s}」帶來的多元職業未來，我會多留意社會新聞與地理經濟常識，思考如何以誠實勤奮為社區創造價值。`
    ]
  },
  {
    id: 'science-space-research',
    label: '科學探索與前沿創科',
    categoryTag: '科技與AI',
    keywords: ['科學探索', 'STEM創科', '前沿研究'],
    match: text => /太空|航天|衛星|望遠鏡|科研|實驗室|發明|海洋探索|生物科技|低空經濟|數據中心/i.test(text),
    angles: [
      s => `「${s}」呈現科學家與工程師勇於突破未知的精神，非常適合用來展示你對科學探索的熱情及不怕失敗的實驗態度。`,
      s => `以「${s}」回應科學創科題：科研背後需要反覆驗證與團隊合作，我們亦可學習這種嚴謹求真的態度。`
    ],
    zhQuestions: [
      s => `就「${s}」這項科研或創科突破，為什麼社會值得投入資源支持需要多年研究的科學探索？`,
      s => `你最想體驗或參與像「${s}」這類哪一方面的科學實驗？研究失敗時你會怎樣面對？`
    ],
    enQuestions: [
      'Why is it worthwhile to invest time and money in long-term scientific discovery and exploration?',
      'What scientific mystery would you love to explore if you were a young researcher?',
      'How do patience and learning from failed experiments help scientists succeed?',
      'How has a recent scientific discovery or space photo inspired your curiosity?'
    ],
    pros: [
      s => `推進「${s}」有助人類解答宇宙與自然奧秘，累積的尖端材料與精密技術日後更可轉化應用於通訊、防災與日常生活。`,
      s => `「${s}」等前沿科研成果能點燃青少年的好奇心，鼓勵同學投身數理工程與交叉學科探索。`
    ],
    cons: [
      s => `尖端科學研究（「${s}」）往往投入資金龐大且成果並非立竿見影，需向公眾耐心解釋科研價值並注意研究倫理。`,
      s => `在追求高科技突破的同時，「${s}」亦提醒我們科技研發必須顧及環境影響與數據開放安全，讓成果公平服務人類。`
    ],
    myViews: [
      s => `我很佩服推動「${s}」的科研團隊，科學最迷人的地方就是人類願意為了探索未知而反覆嘗試、永不放棄。`,
      s => `對於「${s}」，我相信基礎科學探索是未來所有實用發明的種子，社會應該既照顧民生急需，也保留長遠創科視野。`
    ],
    actions: [
      s => `受「${s}」啟發，我會在自然科學與常識課上多問「為什麼」，做實驗或解難遇到挫折時記錄數據、調整方法再試一次。`,
      s => `我看完「${s}」後會主動多看科普書與科學館展覽，保持對新知識的敏銳觀察力，為中學數理科學習打好基礎。`
    ]
  },
  {
    id: 'ai-general',
    label: '人工智能與創新應用',
    categoryTag: '科技與AI',
    keywords: ['人工智能', '數碼素養', '創新科技'],
    match: (_text, regionKey) => regionKey === 'ai',
    angles: [
      s => `圍繞「${s}」，面試官期待聽到你對人工智能急速演變的理性觀察：看見便利與機會之餘，亦知道人的獨立判斷才是主角。`,
      s => `結合「${s}」談 AI 應用前景：創新工具必須配合清晰倫理、真實查證與人類創意才能發揮最大價值。`
    ],
    zhQuestions: [
      s => `就「${s}」這則人工智能新動向，你認為它為社會或中學生學習帶來什麼機遇與隱憂？`,
      s => `隨著「${s}」這類 AI 技術日益普及，你認為未來年輕人最應裝備哪一項能力？`
    ],
    enQuestions: [
      'How is this new AI development likely to change the way people learn or work in the near future?',
      'Why is critical thinking more important than ever in an era full of AI tools?',
      'How can young students stay curious about new technology while using it safely?',
      'What is one rule you set for yourself when using smart technology?'
    ],
    pros: [
      s => `聚焦「${s}」，新一輪 AI 創新能加速資料整理與工具結盟，提升跨界研發與個人學習效率，協助人類專注更具創意的工作。`,
      s => `隨著「${s}」不斷進化，更聰明友善的數碼助手讓語言翻譯、無障礙輔助及科學運算變得更普及易用。`
    ],
    cons: [
      s => `然而「${s}」亦反映 AI 演進飛快，一般使用者若欠缺辨別真偽的數碼素養或過度依賴，容易削弱思考習慣與警覺性。`,
      s => `市場與技術快速更迭（「${s}」）亦帶來資訊安全、版權與行業轉型挑戰，極需要透明規範與公眾教育同行。`
    ],
    myViews: [
      s => `針對「${s}」，我抱持開放而審慎的態度——樂於認識新 AI 工具的強處，同時牢記「思考、查證與創作主導權屬於人類」。`,
      s => `我認為「${s}」說明 AI 不再遙遠，重要的是我們要成為懂得駕馭工具的主人，而不是被演算法牽著走的使用者。`
    ],
    actions: [
      s => `看過「${s}」後，我在接觸新科技時會堅持「先獨立構思、再善用工具檢視」，同時留意私隱設定與資料來源真確性。`,
      s => `面對「${s}」帶來的新時代，我會努力兼顧中英文表達與數理邏輯基礎，讓自己具備跨學科思考的硬實力。`
    ]
  },
  {
    id: 'community-civic-general',
    label: '社會民生與公民視野',
    categoryTag: '社區與文化',
    keywords: ['社會焦點', '公民意識', '生活觀察'],
    match: () => true,
    angles: [
      s => `面對「${s}」這類社會民生話題，考官會觀察同學能否從持份者（市民、學校、政府）角度分析影響，並連結生活態度。`,
      s => `藉「${s}」展現公民關心度：留意身邊新聞並不困難，關鍵是思考「為什麼會發生」以及「我們可以怎樣令社區更好」。`
    ],
    zhQuestions: [
      s => `談到「${s}」，這項發展怎樣影響不同年齡層市民或同學的日常生活？你整體支持嗎？`,
      s => `如果請你為「${s}」相關的社區議題提出一個實際小建議，你會優先照顧誰的需要？`
    ],
    enQuestions: [
      'How does this community news affect people of different ages in our city?',
      'When a city introduces a new plan or policy, why is it important to listen to residents first?',
      'How can young students show care for neighbours and contribute to a better community?',
      'What local issue do you care about most, and what small improvement would you suggest?'
    ],
    pros: [
      s => `推進「${s}」有助回應社會當下關注，提升公共服務質素與生活便利度，亦能喚起市民對社區公共事務的關心與參與。`,
      s => `正視「${s}」能讓不同持份者展開討論與合作，為社區累積解決實際生活問題的經驗，讓城市發展更有溫度。`
    ],
    cons: [
      s => `在落實「${s}」的過程中，必須平衡不同市民群體的訴求，尤其要照顧長者、兒童與基層家庭的實際適應困難。`,
      s => `任何社區措施（如「${s}」）皆可能涉及預算分配與執行細節挑戰，推行後亦需收集公眾回饋作持續微調。`
    ],
    myViews: [
      s => `就「${s}」來說，我支持能切實改善市民福祉的方向，但覺得政策與社區行動最重要是「多聆聽、肯微調、兼顧弱勢需要」。`,
      s => `對於「${s}」，我認為良好的城市發展不單講求速度或規模，更看重居民的安心感與彼此守望相助的氛圍。`
    ],
    actions: [
      s => `關注「${s}」之餘，我會在生活中多觀察鄰里需要、主動禮讓並愛護公共設施，從小事開始實踐負責任的公民精神。`,
      s => `面對「${s}」，我期待參加學校義工及社區探訪活動，並練習和父母就時事新聞分享個人看法，鍛煉公民思考與表達力。`
    ]
  }
];

function matchSubtopicProfile(combinedText, regionKey) {
  for (const profile of SUBTOPIC_PROFILES) {
    if (profile.match(combinedText, regionKey)) {
      return profile;
    }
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
  const combined = `${title} ${rawSummary}`;
  const profile = matchSubtopicProfile(combined, regionKey);
  const subject = extractArticleSubject(title);
  const hash = hashString(`${id}|${title}`);

  const summary = cleanNewsSummary(rawSummary, title, effectiveRegionLabel, sourceName, profile.label);
  const interviewAngle = pickVariant(profile.angles, hash, rank)(subject, effectiveRegionLabel);
  const zhQuestion = pickVariant(profile.zhQuestions, hash, rank * 2)(subject, effectiveRegionLabel);

  const enList = profile.enQuestions;
  let enQuestion = pickVariant(enList, hash, rank);
  if (usedEnQuestions && usedEnQuestions.has(enQuestion)) {
    const unused = enList.find(q => !usedEnQuestions.has(q));
    if (unused) enQuestion = unused;
  }
  if (usedEnQuestions && enQuestion) usedEnQuestions.add(enQuestion);

  const pros = pickVariant(profile.pros, hash, rank)(subject, effectiveRegionLabel);
  const cons = pickVariant(profile.cons, hash, rank * 3)(subject, effectiveRegionLabel);
  const myView = pickVariant(profile.myViews, hash, rank * 5)(subject, effectiveRegionLabel);
  const actionReflection = pickVariant(profile.actions, hash, rank * 7)(subject, effectiveRegionLabel);

  const cleanedCandidateKws = Array.isArray(candidateKeywords)
    ? candidateKeywords.map(k => String(k || '').trim()).filter(Boolean)
    : [];
  const kwPool = [];
  for (const kw of [...cleanedCandidateKws, ...profile.keywords]) {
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
    sampleQuestions: [zhQuestion, enQuestion],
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
    pros: synth.pros,
    cons: synth.cons,
    myView: synth.myView,
    actionReflection: synth.actionReflection,
    keywords: synth.keywords,
    _isLive: true
  };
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
      chosen.push({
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
      });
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
    '請保持原有來源事實與數據準確，回傳純 JSON 物件，結構為 {"items": [{"id": "...", "title": "精簡清晰標題(不超過32字)", "categoryTag": "科技與AI|環保與氣候|教育與成長|身心健康|社區與文化", "summary": "2-3句簡明新聞重點(60-110字)", "interviewAngle": "1句升中面試考點提示", "sampleQuestions": ["1條中文面試提問", "1 English interview question"], "pros": "正面好處(1-2句)", "cons": "挑戰或關注(1-2句)", "myView": "小六學生適用的平衡立場(1句)", "actionReflection": "連結校園或日常生活的行動建議(1句)", "keywords": ["關鍵詞1", "關鍵詞2", "關鍵詞3"]}]}',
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

function validateEditionObject(ed, contextLabel) {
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
    }
  }
}

function validateStorePayload(payload, { archiveDir, expectedMinRetained = 0, inMemoryArchives = null }) {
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
    validateEditionObject(ed, 'hot');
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
    validateEditionObject(found, `archive:${month}`);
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

  const geminiResult = await enrichWithGeminiIfAvailable(combinedItems, date, slot);

  for (const item of combinedItems) {
    delete item._isLive;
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
  if (!ed || ed.sourceMode !== 'live' || !ed.regions) return false;
  const usedEnQuestions = new Set();
  let updatedArticles = 0;

  for (const regionKey of REGION_KEYS) {
    const list = Array.isArray(ed.regions[regionKey]) ? ed.regions[regionKey] : [];
    for (let i = 0; i < list.length; i++) {
      const it = list[i];
      if (!it || !it.title) continue;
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
      it.pros = synth.pros;
      it.cons = synth.cons;
      it.myView = synth.myView;
      it.actionReflection = synth.actionReflection;
      it.keywords = synth.keywords;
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
  validateStorePayload(rawPayload, { archiveDir });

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
      if (dryRun) {
        inMemoryArchives.set(month, archPayload.editions.map(normalizeEdition).filter(Boolean));
      } else if (monthChanged) {
        archPayload.updatedAt = new Date().toISOString();
        modifiedArchivePayloads.push({ archiveAbs, archPayload });
      }
    }
  }

  rawPayload.updatedAt = new Date().toISOString();
  validateStorePayload(rawPayload, {
    archiveDir,
    expectedMinRetained: priorRetained,
    inMemoryArchives: dryRun ? inMemoryArchives : null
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
