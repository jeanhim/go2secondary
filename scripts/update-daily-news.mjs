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
const MAX_ARTICLE_AGE_DAYS = 60;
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
      url: 'https://news.google.com/rss/search?q=%E9%A6%99%E6%B8%AF+(%E6%95%99%E8%82%B2+OR+%E7%A7%91%E6%8A%80+OR+AI+OR+%E7%92%B0%E4%BF%9D+OR+%E9%AB%94%E8%82%B2+OR+%E9%9D%92%E5%B0%91%E5%B9%B4+OR+%E6%96%87%E5%8C%96)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
      fallbackSource: 'Google 新聞（香港）'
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
    }
  ],
  world: [
    {
      url: 'https://rthk.hk/rthk/news/rss/c_expressnews_cinternational.xml',
      fallbackSource: '香港電台'
    },
    {
      url: 'https://news.google.com/rss/search?q=(%E5%9C%8B%E9%9A%9B+OR+%E5%85%A8%E7%90%83+OR+%E4%B8%96%E7%95%8C)+(AI+OR+%E6%B0%A3%E5%80%99+OR+%E7%92%B0%E4%BF%9D+OR+%E6%95%99%E8%82%B2+OR+%E7%A7%91%E6%8A%80+OR+%E9%9D%92%E5%B0%91%E5%B9%B4+OR+%E5%A4%AA%E7%A9%BA)+when:60d&hl=zh-HK&gl=HK&ceid=HK:zh-Hant',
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
      title: '香港首位載荷專家黎家盈隨神舟二十三號平安返地，教育局與師生共同見證',
      categoryTag: '科技與AI',
      publishedDate: '2026-11-30',
      sourceName: '香港政府新聞公報',
      sourceUrl: 'https://www.info.gov.hk/gia/general/202611/30/P2026113000269.htm',
      summary: '香港首位國家載荷專家黎家盈博士於空間站駐留 189 天後，在 2026 年 11 月 30 日乘神舟二十三號返回艙平安着陸，並以廣東話勉勵港澳青年「抬頭追夢、埋頭努力」。教育局局長蔡若蓮與師生一同見證歷史時刻，鼓勵學校乘勢推廣航天與創科教育。',
      interviewAngle: '2026 年底香港最振奮人心的科技教育新聞，適合談香港青年夢想、堅毅精神與 STEAM 學習。',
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
      title: '聯合國呼籲建立全球兒童 AI 安全標準，應對深偽影像與過度依賴聊天機械人風險',
      categoryTag: '科技與AI',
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
      title: '第 31 屆聯合國氣候大會（COP31）在土耳其舉行，啟動綠色人工智能與城市韌性倡議',
      categoryTag: '環保與氣候',
      publishedDate: '2026-11-16',
      sourceName: '聯合國新聞 UN News',
      sourceUrl: 'https://news.un.org/zh/story/2026/11/1143209',
      summary: '第 31 屆聯合國氣候變化大會（COP31）於 2026 年 11 月在土耳其安塔利亞舉行，近二百國代表共商加速減排與城市氣候韌性建設，並聯合國際電信聯盟推出綠色人工智能承諾，善用 AI 預測災害與提升潔淨能源效率，同時控管數據中心耗電。',
      interviewAngle: 'COP31 是最新國際氣候會議熱題！亮點在於「AI 耗電 vs AI 幫助環保」的雙面思考。',
      sampleQuestions: [
        '科技公司訓練 AI 需要大量電力，但 AI 又能幫助預測氣候與節能，你怎樣看這兩者的平衡？',
        'How can technology like AI help cities become greener and more resilient to climate change?'
      ],
      pros: '推動跨國分享綠色科技與減災方案，並讓科技界同時承諾降低 AI 運算本身的碳足跡。',
      cons: '不同國家在減排時間表與氣候資金承擔上仍有分歧，全球平均升溫控制依然面臨巨大考驗。',
      myView: '科技發展必須與環保同行，一邊減少無謂能源浪費，一邊讓創新技術成為保護地球的幫手。',
      actionReflection: '平時使用電子產品後我會隨手關機或調低亮度，並關注社區及校園的節能減廢活動。',
      keywords: ['COP31', '綠色AI', '城市韌性']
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

  // Must stay within the past 2 months (60 days) and match an S1 interview theme
  const editionEpoch = Date.parse(`${editionDate}T06:00:00+08:00`) || Date.now();
  const ageDays = Math.max(0, (editionEpoch - item.pubTimestamp) / 86400000);
  if (ageDays > MAX_ARTICLE_AGE_DAYS) {
    return null;
  }
  const recencyBonus = ageDays <= 14 ? 3 : ageDays <= 30 ? 2 : 1;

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
  const dayNum = parseInt(String(editionDate).split('-')[2], 10) || 0;
  const startOffset = (dayNum % 2 === 0) ? 0 : Math.min(3, Math.max(0, bank.length - 3));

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
        publishedDate: c.publishedDate || editionDate,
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
