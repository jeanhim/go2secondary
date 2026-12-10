/* ==========================================================================
   go2secondary — 升中面試親子協作平台 Core Application (ES6+ Vanilla JS)
   ========================================================================== */

(() => {
  'use strict';

  const STORAGE_KEY = 'go2secondary_state_v1';

  // Helper: format local YYYY-MM-DD
  function getDateOffsetISO(daysOffset) {
    const d = new Date();
    d.setDate(d.getDate() + daysOffset);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  function shiftDateISO(dateStr, daysDelta) {
    const [y, m, d] = String(dateStr).split('-').map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, (d || 1) + daysDelta));
    const yy = dt.getUTCFullYear();
    const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(dt.getUTCDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  }

  const DAILY_UPDATE_SLOTS = ['00:00', '08:00', '16:00'];

  function makeClientEditionId(date, slot) {
    return `${date}-${String(slot || '00:00').replace(':', '')}`;
  }

  function makeClientReleaseAtHKT(date, slot) {
    return `${date}T${slot || '00:00'}:00+08:00`;
  }

  function getHKTimeInfo(now = new Date()) {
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
    formatter.formatToParts(now).forEach(p => {
      if (p.type !== 'literal') parts[p.type] = p.value;
    });
    const hour = Number(parts.hour) % 24;
    const minute = Number(parts.minute) || 0;
    const second = Number(parts.second) || 0;
    const todayHK = `${parts.year}-${parts.month}-${parts.day}`;

    const activeSlot = hour < 8 ? '00:00' : hour < 16 ? '08:00' : '16:00';
    const activeEditionId = makeClientEditionId(todayHK, activeSlot);
    const activeReleaseAtHKT = makeClientReleaseAtHKT(todayHK, activeSlot);

    const nextSlot = hour < 8 ? '08:00' : hour < 16 ? '16:00' : '00:00';
    const isNextSlotTomorrow = hour >= 16;
    const nextSlotDate = isNextSlotTomorrow ? shiftDateISO(todayHK, 1) : todayHK;
    const nextReleaseEpoch = new Date(`${nextSlotDate}T${nextSlot}:00+08:00`).getTime();
    const msUntilNextSlot = Math.max(0, nextReleaseEpoch - now.getTime());
    const totalMinutes = Math.max(1, Math.ceil(msUntilNextSlot / 60000));
    const hrs = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const countdownText = hrs > 0 ? `${hrs} 小時 ${mins} 分鐘` : `${mins} 分鐘`;

    return {
      todayHK,
      hour,
      minute,
      second,
      activeSlot,
      activeEditionId,
      activeReleaseAtHKT,
      nextSlot,
      nextSlotDate,
      isNextSlotTomorrow,
      msUntilNextSlot,
      countdownText
    };
  }

  function safeHttpUrl(url) {
    if (typeof url !== 'string') return '';
    const trimmed = url.trim();
    return /^https?:\/\//i.test(trimmed) ? trimmed : '';
  }

  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatSecondsMMSS(totalSec) {
    const sec = Math.max(0, Math.floor(totalSec));
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  // Default templates for Self-Introduction Hub
  const DEFAULT_INTRO_TEMPLATES = {
    zh1: '各位老師早晨！我叫陳一心，今年就讀小六。我的性格開朗而有耐性，平日最喜歡閱讀和彈鋼琴。在學校裡，我曾擔任圖書館理員，協助低年級同學借還圖書，這令我學會了責任感與細心助人。雖然我面對新環境時偶爾會有一點緊張，但我會用深呼吸和充足準備克服。我很欣賞貴校的全人教育和優良校風，希望將來能成為貴校的一份子，多謝老師！',
    zh2: '各位老師早晨！我叫陳一心，今年十一歲，來自香港一間資助小學的小六班。\n\n如果要用兩個詞語形容自己，我會選「好奇心強」和「有耐性」。在學習上，我特別喜歡科學與英文科，平時喜歡看科普故事書，亦會在家裡和爸爸媽媽一起動手做簡單小實驗，探索生活中的科學原理。\n\n在課餘時間，我學習鋼琴已經四年，同時在學校擔任風紀及圖書館小幫手。記得有一次，一位一年級的同學找不到喜歡的圖書而急得快要哭了，我耐心問清楚他想看的動物故事，並帶他到合適的書架找到書本。見到他開心的笑容，我深深明白服務別人帶來的快樂與滿足。\n\n當然，我也知道自己有時做事會追求完美而花多一點時間，所以我現在學會了用時間表規劃功課，提醒自己既要細心也要講求效率。\n\n我很嚮往貴校注重英語語境和全方位學習的校園文化，希望升中後能參與相關學會與服務團隊，與新同學一起成長。多謝各位老師！',
    en1: 'Good morning, teachers. My name is Sum Yee, and I am a Primary Six student. I would describe myself as cheerful, patient, and curious about learning. In my free time, I love reading English storybooks and playing the piano, which both teach me focus and perseverance. At school, I serve as a library prefect, helping younger students discover books they enjoy. Although I sometimes feel a little nervous before big events, practising regularly helps me stay calm. I truly admire your school’s supportive learning environment and look forward to growing here. Thank you!',
    en2: 'Good morning, teachers. My name is Sum Yee, and I am delighted to meet you today. I am currently a Primary Six student who enjoys exploring new ideas and working with others.\n\nAt school, my favourite subjects are English and Science because they help me understand the world from different angles. Outside the classroom, I have been learning the piano for four years and serving as a school library prefect. One memorable moment for me was helping a nervous Primary One student find a picture book on his very first week of school. Seeing his big smile taught me the value of kindness and patience.\n\nLike everyone, I am still learning. Sometimes I spend too much time perfecting small details in my homework, so I am now practising how to manage my time more wisely with a daily checklist.\n\nI am very excited about studying in a supportive EMI secondary school like yours, where I can strengthen my English skills, join exciting clubs, and make lifelong friends. Thank you very much for your time!'
  };

  const DEFAULT_HIGHLIGHTS = [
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

  // Minimal fallback dataset ONLY if fetch('./data/*.json') fails (e.g., direct file:// opening)
  const FALLBACK_DATA = {
    questions: {
      categories: ['個人成長', '家庭生活', '校園點滴', '處境解難', '時事創意'],
      questions: [
        {
          id: 'q01',
          lang: 'zh',
          category: '個人成長',
          question: '請說出自己的一個優點和一個需要改進的地方，並分享你正如何改善這個弱點。',
          framework: ['優點結合生活例子', '真誠說出一個小缺點', '重點分享你正在實踐的改善方法'],
          tip: '將缺點轉化為「正在進步的故事」，最能展現反思能力。'
        },
        {
          id: 'q10',
          lang: 'en',
          category: '個人成長',
          question: 'What is your favourite hobby, and what valuable lesson have you learned from it?',
          framework: ['Name your hobby clearly', 'Share a challenge you overcame', 'Connect to a positive character trait'],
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
    },
    dailyNews: {
      version: 2,
      timezone: 'Asia/Hong_Kong',
      updateSlotsHKT: ['00:00', '08:00', '16:00'],
      maxHotEditions: 21,
      maxArticleAgeDays: 60,
      totalRetainedEditions: 1,
      generator: 'fallback-built-in',
      archiveIndex: [],
      editions: [
        {
          id: '2026-12-10-0800',
          date: '2026-12-10',
          slot: '08:00',
          releaseTimeHKT: '08:00',
          releaseAtHKT: '2026-12-10T08:00:00+08:00',
          sourceMode: 'curated',
          regions: {
            hk: [
              {
                id: 'dn-fb-hk-1',
                region: 'hk',
                regionLabel: '香港',
                rank: 1,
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
                id: 'dn-fb-hk-2',
                region: 'hk',
                regionLabel: '香港',
                rank: 2,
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
                id: 'dn-fb-hk-3',
                region: 'hk',
                regionLabel: '香港',
                rank: 3,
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
              }
            ],
            china: [
              {
                id: 'dn-fb-china-1',
                region: 'china',
                regionLabel: '中國',
                rank: 1,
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
                id: 'dn-fb-china-2',
                region: 'china',
                regionLabel: '中國',
                rank: 2,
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
                id: 'dn-fb-china-3',
                region: 'china',
                regionLabel: '中國',
                rank: 3,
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
              }
            ],
            world: [
              {
                id: 'dn-fb-world-1',
                region: 'world',
                regionLabel: '世界',
                rank: 1,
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
                id: 'dn-fb-world-2',
                region: 'world',
                regionLabel: '世界',
                rank: 2,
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
                id: 'dn-fb-world-3',
                region: 'world',
                regionLabel: '世界',
                rank: 3,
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
              }
            ],
            ai: [
              {
                id: 'dn-fb-ai-1',
                region: 'ai',
                regionLabel: '人工智能',
                rank: 1,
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
                id: 'dn-fb-ai-2',
                region: 'ai',
                regionLabel: '人工智能',
                rank: 2,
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
                id: 'dn-fb-ai-3',
                region: 'ai',
                regionLabel: '人工智能',
                rank: 3,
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
              }
            ]
          }
        }
      ]
    }
  };

  const DEFAULT_MILESTONES = [
    { id: 'ms-1', title: '直資中學申請與第一輪面試', date: '每年10月 – 翌年1月', desc: '留意匯基（東九龍）、聖道迦南、培基書院等直資學校的簡介會及截止日期。', done: false },
    { id: 'ms-2', title: '中一自行分配學位交表', date: '每年1月上旬', desc: '可報讀最多兩間參加派位的中學（例如銘賢書院、丘佐榮中學），準備成績表及文件。', done: false },
    { id: 'ms-3', title: '資助中學自行分配學位面試高峰期', date: '每年2月 – 3月', desc: '大部分官津中學集中於週末面試，保持充足睡眠與良好狀態！', done: false },
    { id: 'ms-4', title: '自行分配學位「正取生」及直資取錄通知', date: '每年3月下旬 – 4月', desc: '如獲正取通知，學校會以書面及電話通知家長；取錄直資需按期確認學位。', done: false },
    { id: 'ms-5', title: '統一派位（大抽獎）選校交表', date: '每年4月 – 5月初', desc: '根據小朋友性向與區內網位慎重排序志願表。', done: false },
    { id: 'ms-6', title: '升中派位放榜日及註冊', date: '每年7月上旬', desc: '迎接新里程碑！無論派往哪間學校，都值得大大慶祝努力的自己。', done: false }
  ];

  const DEFAULT_CHECKLIST = [
    { id: 'chk-1', text: '香港身份證／出世紙正本及副本', checked: false },
    { id: 'chk-2', text: '面試通知書（列印本或電子確認信）', checked: false },
    { id: 'chk-3', text: '小五及小六成績表副本／推薦信／簡歷（如學校要求）', checked: false },
    { id: 'chk-4', text: '文具（原子筆、鉛筆、橡皮擦，作筆試或記筆記用）', checked: false },
    { id: 'chk-5', text: '暖水樽及紙巾／手帕（潤喉及抹手）', checked: false },
    { id: 'chk-6', text: '儀容檢查（校服整潔平整、頭髮整齊、剪好指甲）', checked: false },
    { id: 'chk-7', text: '提早 15–20 分鐘到達校門（預留交通緩衝與去洗手間）', checked: false }
  ];

  // Runtime state & datasets
  let seedData = null;
  let state = null;
  let activeTab = 'dashboard';
  let activeIntroKey = 'zh1';
  let activeTopicId = '';
  let dailyNewsData = null;
  let activeDailyEditionId = '';
  let dailyNewsRegionFilter = 'all';
  let dailyNewsAllExpanded = false;
  let selectedDailyTopicForCommentary = null;
  let lastKnownHKActiveEditionId = '';
  let dailyNewsClockIntervalId = null;
  const dailyNewsArchiveCache = new Map();
  const loadedArchivedEditions = new Map();
  let schoolViewMode = 'cards';
  let schoolMoiFilter = 'all';
  let qFilterLang = 'all';
  let qFilterCat = 'all';
  let qSearchText = '';
  let qUnpracticedOnly = false;
  let lastRandomZhId = null;
  let lastRandomEnId = null;
  let lastQuoteId = null;

  // Timer variables
  let timerTotalSec = 30;
  let timerRemainingSec = 30;
  let timerRunning = false;
  let timerEndEpoch = null;
  let timerIntervalId = null;
  let audioCtx = null;

  // Recorder variables
  let mediaRecorder = null;
  let activeStream = null;
  let recChunks = [];
  let recIntervalId = null;
  let recStartEpoch = 0;
  let sessionRecordings = [];

  // Breathing variables
  let breathRunning = false;
  let breathTimeoutIds = [];
  let breathCountdownId = null;
  let breathCycles = 0;

  // PIN pad buffer
  let pinInputBuffer = '';

  // =========================================================================
  // 1. State Initialization, Persistence & Backup
  // =========================================================================

  function createDefaultState(loadedSeed) {
    return {
      version: 1,
      settings: {
        pinEnabled: false, // Unlocked by default on first open per confirmed user plan
        pin: '2026',
        childName: ''
      },
      dashboard: {
        targetEvent: '下一場模擬 / 正式升中面試',
        targetDate: getDateOffsetISO(30),
        milestones: structuredClone(DEFAULT_MILESTONES),
        checklist: structuredClone(DEFAULT_CHECKLIST)
      },
      practicedQuestionIds: [],
      selfIntro: {
        zh1: DEFAULT_INTRO_TEMPLATES.zh1,
        zh2: DEFAULT_INTRO_TEMPLATES.zh2,
        en1: DEFAULT_INTRO_TEMPLATES.en1,
        en2: DEFAULT_INTRO_TEMPLATES.en2,
        highlights: structuredClone(DEFAULT_HIGHLIGHTS)
      },
      schools: structuredClone(loadedSeed.schools.schools || []),
      prep: {
        readNewsIds: [],
        topicNotes: {},
        customTopics: [],
        books: structuredClone(loadedSeed.prep.books || [])
      },
      customQuotes: [],
      achievements: [
        {
          id: 'ach-welcome',
          date: getDateOffsetISO(0),
          tag: '克服緊張完成練習',
          stars: '⭐⭐⭐',
          note: '正式啟動《升中面試親子協作平台》，和爸爸媽媽一起踏出第一步！'
        }
      ]
    };
  }

  function mergeWithDefaults(parsed, defaults) {
    const merged = structuredClone(defaults);
    if (!parsed || typeof parsed !== 'object') return merged;

    if (parsed.settings && typeof parsed.settings === 'object') {
      merged.settings.pinEnabled = Boolean(parsed.settings.pinEnabled);
      if (/^\d{4}$/.test(String(parsed.settings.pin || ''))) {
        merged.settings.pin = String(parsed.settings.pin);
      }
      if (typeof parsed.settings.childName === 'string') {
        merged.settings.childName = parsed.settings.childName;
      }
    }

    if (parsed.dashboard && typeof parsed.dashboard === 'object') {
      if (typeof parsed.dashboard.targetEvent === 'string' && parsed.dashboard.targetEvent.trim()) {
        merged.dashboard.targetEvent = parsed.dashboard.targetEvent;
      }
      if (typeof parsed.dashboard.targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dashboard.targetDate)) {
        merged.dashboard.targetDate = parsed.dashboard.targetDate;
      }
      if (Array.isArray(parsed.dashboard.milestones)) {
        merged.dashboard.milestones = parsed.dashboard.milestones;
      }
      if (Array.isArray(parsed.dashboard.checklist)) {
        merged.dashboard.checklist = parsed.dashboard.checklist;
      }
    }

    if (Array.isArray(parsed.practicedQuestionIds)) {
      merged.practicedQuestionIds = parsed.practicedQuestionIds;
    }

    if (parsed.selfIntro && typeof parsed.selfIntro === 'object') {
      ['zh1', 'zh2', 'en1', 'en2'].forEach(k => {
        if (typeof parsed.selfIntro[k] === 'string') {
          merged.selfIntro[k] = parsed.selfIntro[k];
        }
      });
      if (Array.isArray(parsed.selfIntro.highlights) && parsed.selfIntro.highlights.length > 0) {
        merged.selfIntro.highlights = parsed.selfIntro.highlights;
      }
    }

    if (Array.isArray(parsed.schools)) {
      merged.schools = parsed.schools;
    }

    if (parsed.prep && typeof parsed.prep === 'object') {
      if (Array.isArray(parsed.prep.readNewsIds)) {
        merged.prep.readNewsIds = parsed.prep.readNewsIds;
      }
      if (parsed.prep.topicNotes && typeof parsed.prep.topicNotes === 'object') {
        merged.prep.topicNotes = parsed.prep.topicNotes;
      }
      if (Array.isArray(parsed.prep.customTopics)) {
        merged.prep.customTopics = parsed.prep.customTopics;
      }
      if (Array.isArray(parsed.prep.books)) {
        merged.prep.books = parsed.prep.books;
      }
    }

    if (Array.isArray(parsed.customQuotes)) {
      merged.customQuotes = parsed.customQuotes;
    }

    if (Array.isArray(parsed.achievements)) {
      merged.achievements = parsed.achievements;
    }

    return merged;
  }

  function loadStateFromStorage() {
    const defaults = createDefaultState(seedData);
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      return mergeWithDefaults(parsed, defaults);
    } catch (err) {
      console.warn('Could not parse localStorage state, falling back to defaults:', err);
      return defaults;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      updateSidebarSummary();
    } catch (err) {
      console.error('Failed to save to localStorage:', err);
      showToast('本機儲存空間已滿或受限，請使用下方「匯出備份」保留資料。');
    }
  }

  async function fetchJsonSafe(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return res.json();
  }

  function normalizeClientEdition(ed) {
    if (!ed || !ed.date) return null;
    const slot = ed.slot || ed.releaseTimeHKT || '06:00';
    const id = ed.id || makeClientEditionId(ed.date, slot);
    const releaseAtHKT = ed.releaseAtHKT || makeClientReleaseAtHKT(ed.date, slot);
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

  function getReleasedHotEditions(hkInfo = getHKTimeInfo()) {
    const raw = (dailyNewsData && Array.isArray(dailyNewsData.editions)) ? dailyNewsData.editions : [];
    const sorted = raw
      .map(normalizeClientEdition)
      .filter(Boolean)
      .sort((a, b) => String(b.releaseAtHKT).localeCompare(String(a.releaseAtHKT)));
    const released = sorted.filter(ed => ed.releaseAtHKT <= hkInfo.activeReleaseAtHKT);
    return released.length > 0 ? released : sorted;
  }

  function getReleasedArchiveIndex(hkInfo = getHKTimeInfo()) {
    const hotIds = new Set(getReleasedHotEditions(hkInfo).map(ed => ed.id));
    const raw = (dailyNewsData && Array.isArray(dailyNewsData.archiveIndex)) ? dailyNewsData.archiveIndex : [];
    return raw
      .filter(entry => entry && entry.date && entry.file)
      .map(entry => {
        const slot = entry.slot || entry.releaseTimeHKT || '00:00';
        const id = entry.id || makeClientEditionId(entry.date, slot);
        const releaseAtHKT = entry.releaseAtHKT || makeClientReleaseAtHKT(entry.date, slot);
        return { ...entry, id, slot, releaseTimeHKT: slot, releaseAtHKT };
      })
      .filter(entry => !hotIds.has(entry.id) && entry.releaseAtHKT <= hkInfo.activeReleaseAtHKT)
      .sort((a, b) => String(b.releaseAtHKT).localeCompare(String(a.releaseAtHKT)));
  }

  async function ensureEditionLoaded(editionId) {
    if (!editionId) return null;
    const hotMatch = getReleasedHotEditions().find(ed => ed.id === editionId);
    if (hotMatch) return hotMatch;
    if (loadedArchivedEditions.has(editionId)) {
      return loadedArchivedEditions.get(editionId);
    }

    const rawIndex = (dailyNewsData && Array.isArray(dailyNewsData.archiveIndex)) ? dailyNewsData.archiveIndex : [];
    const entry = rawIndex.find(item => item && item.id === editionId);
    if (!entry || !entry.file) return null;

    let archiveEds = dailyNewsArchiveCache.get(entry.file);
    if (!archiveEds) {
      try {
        const payload = await fetchJsonSafe(`./${entry.file}?v=${encodeURIComponent(entry.id)}`);
        const list = payload && Array.isArray(payload.editions)
          ? payload.editions.map(normalizeClientEdition).filter(Boolean)
          : [];
        archiveEds = list;
        dailyNewsArchiveCache.set(entry.file, archiveEds);
        archiveEds.forEach(ed => {
          if (ed && ed.id) loadedArchivedEditions.set(ed.id, ed);
        });
      } catch (err) {
        console.warn('Could not load monthly news archive:', entry.file, err);
        return null;
      }
    }
    return loadedArchivedEditions.get(editionId) || archiveEds.find(ed => ed.id === editionId) || null;
  }

  async function loadDailyNewsData({ bustCache = false } = {}) {
    const hkInfo = getHKTimeInfo();
    const cacheSuffix = bustCache
      ? `?v=${Date.now()}`
      : `?v=${encodeURIComponent(hkInfo.activeEditionId)}-${hkInfo.minute}`;
    if (bustCache) {
      dailyNewsArchiveCache.clear();
      loadedArchivedEditions.clear();
    }
    try {
      const data = await fetchJsonSafe(`./data/daily-news.json${cacheSuffix}`);
      if (!data || !Array.isArray(data.editions) || data.editions.length === 0) {
        throw new Error('Invalid daily-news.json payload');
      }
      dailyNewsData = data;
    } catch (err) {
      console.warn('Could not load data/daily-news.json, using built-in daily news fallback:', err);
      const fallback = structuredClone(FALLBACK_DATA.dailyNews);
      if (fallback.editions?.[0]) {
        fallback.editions[0].date = hkInfo.todayHK;
        fallback.editions[0].slot = hkInfo.activeSlot;
        fallback.editions[0].releaseTimeHKT = hkInfo.activeSlot;
        fallback.editions[0].id = hkInfo.activeEditionId;
        fallback.editions[0].releaseAtHKT = hkInfo.activeReleaseAtHKT;
      }
      dailyNewsData = fallback;
    }

    const releasedHot = getReleasedHotEditions(hkInfo);
    const releasedArch = getReleasedArchiveIndex(hkInfo);
    const hasCurrentId =
      releasedHot.some(ed => ed.id === activeDailyEditionId) ||
      loadedArchivedEditions.has(activeDailyEditionId) ||
      releasedArch.some(entry => entry.id === activeDailyEditionId);

    if (!hasCurrentId) {
      activeDailyEditionId = releasedHot[0]?.id || '';
    }
    lastKnownHKActiveEditionId = hkInfo.activeEditionId;
  }

  async function loadInitialData() {
    try {
      const [questions, schools, prep, encouragements] = await Promise.all([
        fetchJsonSafe('./data/questions.json'),
        fetchJsonSafe('./data/schools.json'),
        fetchJsonSafe('./data/prep.json'),
        fetchJsonSafe('./data/encouragements.json')
      ]);
      seedData = { questions, schools, prep, encouragements };
    } catch (err) {
      console.info('Fetch failed (likely file:// mode), activating built-in seed data.', err);
      seedData = structuredClone(FALLBACK_DATA);
      const banner = document.getElementById('offline-fallback-banner');
      if (banner) banner.classList.remove('hidden');
    }

    await loadDailyNewsData();
    state = loadStateFromStorage();
    const allTopics = getAllTopics();
    activeTopicId = allTopics.length ? allTopics[0].id : '';
  }

  function showToast(msg) {
    const container = document.getElementById('toast-container');
    if (!container) return;
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = msg;
    container.appendChild(toast);
    setTimeout(() => {
      toast.remove();
    }, 3200);
  }

  function updateSidebarSummary() {
    const qEl = document.getElementById('sidebar-practiced-count');
    const sEl = document.getElementById('sidebar-schools-count');
    const wEl = document.getElementById('sidebar-wins-count');
    if (qEl) qEl.textContent = String(state.practicedQuestionIds.length);
    if (sEl) sEl.textContent = String(state.schools.length);
    if (wEl) wEl.textContent = String(state.achievements.length);
  }

  function updateGreetingHeader() {
    const el = document.getElementById('greeting-subtitle');
    if (!el) return;
    const name = state.settings.childName.trim();
    if (name) {
      el.textContent = `${name}加油！陪伴你走過小六每一步，自信迎接中學新旅程`;
    } else {
      el.textContent = '陪伴小六每一步成長，用微笑與自信迎接中學新旅程';
    }
  }

  // =========================================================================
  // 2. Navigation & Modals
  // =========================================================================

  function switchTab(tabName) {
    activeTab = tabName;
    document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
      const match = btn.dataset.tab === tabName;
      btn.classList.toggle('active', match);
      btn.setAttribute('aria-selected', match ? 'true' : 'false');
    });

    document.querySelectorAll('.tab-panel').forEach(panel => {
      const match = panel.id === `tab-${tabName}`;
      panel.classList.toggle('hidden', !match);
      panel.classList.toggle('active', match);
    });

    if (tabName !== 'relax' && breathRunning) {
      stopBreathing();
    }
  }

  function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.remove('hidden');
  }

  function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) modal.classList.add('hidden');
  }

  // =========================================================================
  // 3. PIN Lock Gate & Settings
  // =========================================================================

  function showPinOverlay() {
    pinInputBuffer = '';
    updatePinDots();
    const errEl = document.getElementById('pin-error-msg');
    if (errEl) errEl.textContent = '';
    const hintEl = document.getElementById('pin-default-hint');
    if (hintEl) {
      hintEl.classList.toggle('hidden', state.settings.pin !== '2026');
    }
    openModal('pin-overlay');
  }

  function updatePinDots() {
    const dots = document.querySelectorAll('#pin-dots .pin-dot');
    dots.forEach((dot, idx) => {
      dot.classList.toggle('filled', idx < pinInputBuffer.length);
    });
  }

  function handlePinDigit(digit) {
    if (pinInputBuffer.length >= 4) return;
    pinInputBuffer += digit;
    updatePinDots();

    if (pinInputBuffer.length === 4) {
      if (pinInputBuffer === state.settings.pin) {
        closeModal('pin-overlay');
        pinInputBuffer = '';
        updatePinDots();
        showToast('🔓 已成功解鎖，繼續加油！');
      } else {
        const card = document.querySelector('#pin-overlay .pin-card');
        const errEl = document.getElementById('pin-error-msg');
        if (errEl) errEl.textContent = '密碼不正確，請再試一次';
        if (card) {
          card.classList.remove('shake');
          void card.offsetWidth;
          card.classList.add('shake');
        }
        setTimeout(() => {
          pinInputBuffer = '';
          updatePinDots();
        }, 320);
      }
    }
  }

  function setupPinAndSettings() {
    document.querySelectorAll('.pin-key[data-digit]').forEach(btn => {
      btn.addEventListener('click', () => handlePinDigit(btn.dataset.digit));
    });

    document.querySelectorAll('.pin-key[data-action]').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.dataset.action === 'clear') {
          pinInputBuffer = '';
        } else if (btn.dataset.action === 'backspace') {
          pinInputBuffer = pinInputBuffer.slice(0, -1);
        }
        const errEl = document.getElementById('pin-error-msg');
        if (errEl) errEl.textContent = '';
        updatePinDots();
      });
    });

    document.addEventListener('keydown', e => {
      const overlay = document.getElementById('pin-overlay');
      if (!overlay || overlay.classList.contains('hidden')) return;
      if (/^\d$/.test(e.key)) {
        handlePinDigit(e.key);
      } else if (e.key === 'Backspace') {
        pinInputBuffer = pinInputBuffer.slice(0, -1);
        updatePinDots();
      }
    });

    document.getElementById('btn-quick-lock')?.addEventListener('click', () => {
      showPinOverlay();
    });

    document.getElementById('btn-open-settings')?.addEventListener('click', () => {
      document.getElementById('setting-child-name').value = state.settings.childName || '';
      document.getElementById('setting-pin-enabled').checked = state.settings.pinEnabled;
      document.getElementById('setting-new-pin').value = '';
      document.getElementById('setting-current-pin-hint').textContent = state.settings.pin === '2026' ? '2026（預設）' : '已自訂 4 位密碼';
      openModal('settings-modal');
    });

    document.getElementById('btn-lock-now')?.addEventListener('click', () => {
      closeModal('settings-modal');
      showPinOverlay();
    });

    document.getElementById('settings-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const childName = document.getElementById('setting-child-name').value.trim();
      const pinEnabled = document.getElementById('setting-pin-enabled').checked;
      const newPin = document.getElementById('setting-new-pin').value.trim();

      if (newPin && !/^\d{4}$/.test(newPin)) {
        showToast('請輸入剛好 4 位數字作為新密碼。');
        return;
      }

      state.settings.childName = childName;
      state.settings.pinEnabled = pinEnabled;
      if (newPin) {
        state.settings.pin = newPin;
      }
      saveState();
      updateGreetingHeader();
      closeModal('settings-modal');
      showToast('⚙️ 設定已儲存！');
    });
  }

  // =========================================================================
  // 4. Tab 1 — Dashboard, Countdown, Milestones & Checklist
  // =========================================================================

  function renderCountdown() {
    const titleEl = document.getElementById('countdown-event-title');
    const dateEl = document.getElementById('countdown-date-display');
    const noteEl = document.getElementById('countdown-status-note');
    const daysEl = document.getElementById('countdown-days');
    const unitEl = document.getElementById('countdown-unit');
    const topPillEl = document.getElementById('topbar-countdown-text');

    const targetName = state.dashboard.targetEvent || '下一場升中面試';
    const targetDateStr = state.dashboard.targetDate;

    if (titleEl) titleEl.textContent = `距離「${targetName}」`;
    if (dateEl) dateEl.textContent = `目標日期：${targetDateStr}`;

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const [y, m, d] = targetDateStr.split('-').map(Number);
    const target = new Date(y, m - 1, d);
    const diffDays = Math.round((target.getTime() - today.getTime()) / 86400000);

    if (diffDays > 0) {
      daysEl.textContent = String(diffDays);
      unitEl.textContent = '天';
      noteEl.textContent = diffDays <= 7
        ? '最後衝刺週：保持作息規律、睡夠精神好，自信已經準備就緒！'
        : '每日穩步練習 15 分鐘，心裡就會越來越踏實！';
      topPillEl.textContent = `距離面試 ${diffDays} 天`;
    } else if (diffDays === 0) {
      daysEl.textContent = '0';
      unitEl.textContent = '就是今天';
      noteEl.textContent = '深呼吸、帶上微笑，把平常的自己表現出來就最棒！';
      topPillEl.textContent = '🌟 今天面試加油！';
    } else {
      daysEl.textContent = String(Math.abs(diffDays));
      unitEl.textContent = '天前完成';
      noteEl.textContent = '這場經歷已經完成啦！可以更新下一個目標日期，並到成就牆記錄收穫。';
      topPillEl.textContent = '可更新下一個面試日';
    }
  }

  function renderMilestones() {
    const container = document.getElementById('milestones-list');
    if (!container) return;
    container.innerHTML = '';

    state.dashboard.milestones.forEach((ms, index) => {
      const item = document.createElement('div');
      item.className = `timeline-item${ms.done ? ' is-done' : ''}`;
      item.innerHTML = `
        <button type="button" class="timeline-check" aria-label="標記完成狀態" title="切換完成狀態">${ms.done ? '✓' : ''}</button>
        <div class="timeline-body">
          <div class="timeline-top">
            <span class="timeline-title">${escapeHtml(ms.title)}</span>
            <div class="form-actions">
              <input type="text" class="timeline-date-input" value="${escapeHtml(ms.date)}" aria-label="編輯日期">
              <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="刪除此里程碑" title="刪除">✕</button>
            </div>
          </div>
          <p class="timeline-desc">${escapeHtml(ms.desc || '')}</p>
        </div>
      `;

      item.querySelector('.timeline-check').addEventListener('click', () => {
        state.dashboard.milestones[index].done = !state.dashboard.milestones[index].done;
        saveState();
        renderMilestones();
      });

      item.querySelector('.timeline-date-input').addEventListener('change', e => {
        state.dashboard.milestones[index].date = e.target.value.trim() || '待定';
        saveState();
        showToast('已更新里程碑日期');
      });

      item.querySelector('.btn-danger-ghost').addEventListener('click', () => {
        state.dashboard.milestones.splice(index, 1);
        saveState();
        renderMilestones();
      });

      container.appendChild(item);
    });
  }

  function renderChecklist() {
    const listEl = document.getElementById('checklist-items');
    const textEl = document.getElementById('checklist-progress-text');
    const pctEl = document.getElementById('checklist-progress-pct');
    const barEl = document.getElementById('checklist-progress-bar');
    if (!listEl) return;

    const items = state.dashboard.checklist;
    const total = items.length;
    const done = items.filter(i => i.checked).length;
    const pct = total ? Math.round((done / total) * 100) : 0;

    textEl.textContent = `已完成 ${done} / ${total} 項`;
    pctEl.textContent = `${pct}%`;
    barEl.style.width = `${pct}%`;

    listEl.innerHTML = '';
    items.forEach((chk, index) => {
      const li = document.createElement('li');
      li.className = `checklist-item${chk.checked ? ' checked' : ''}`;
      li.innerHTML = `
        <label>
          <input type="checkbox" ${chk.checked ? 'checked' : ''}>
          <span>${escapeHtml(chk.text)}</span>
        </label>
        <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="刪除清單項目" title="刪除">✕</button>
      `;

      li.querySelector('input[type="checkbox"]').addEventListener('change', e => {
        state.dashboard.checklist[index].checked = e.target.checked;
        saveState();
        renderChecklist();
      });

      li.querySelector('.btn-danger-ghost').addEventListener('click', () => {
        state.dashboard.checklist.splice(index, 1);
        saveState();
        renderChecklist();
      });

      listEl.appendChild(li);
    });
  }

  function setupDashboard() {
    document.getElementById('topbar-countdown-pill')?.addEventListener('click', () => switchTab('dashboard'));

    document.querySelectorAll('[data-jump]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.jump));
    });

    const editForm = document.getElementById('countdown-edit-form');
    document.getElementById('btn-toggle-countdown-edit')?.addEventListener('click', () => {
      document.getElementById('input-target-event').value = state.dashboard.targetEvent;
      document.getElementById('input-target-date').value = state.dashboard.targetDate;
      editForm.classList.toggle('hidden');
    });

    document.getElementById('btn-cancel-countdown')?.addEventListener('click', () => {
      editForm.classList.add('hidden');
    });

    editForm?.addEventListener('submit', e => {
      e.preventDefault();
      state.dashboard.targetEvent = document.getElementById('input-target-event').value.trim() || '升中面試';
      state.dashboard.targetDate = document.getElementById('input-target-date').value;
      saveState();
      renderCountdown();
      editForm.classList.add('hidden');
      showToast('📅 已更新倒數目標日期！');
    });

    // Milestones add form
    const msForm = document.getElementById('milestone-add-form');
    document.getElementById('btn-add-milestone')?.addEventListener('click', () => {
      msForm.classList.toggle('hidden');
    });
    document.getElementById('btn-cancel-new-milestone')?.addEventListener('click', () => {
      msForm.classList.add('hidden');
    });
    msForm?.addEventListener('submit', e => {
      e.preventDefault();
      const title = document.getElementById('ms-title').value.trim();
      const date = document.getElementById('ms-date').value.trim();
      const desc = document.getElementById('ms-desc').value.trim();
      if (!title || !date) return;
      state.dashboard.milestones.push({
        id: `ms-${Date.now()}`,
        title,
        date,
        desc,
        done: false
      });
      msForm.reset();
      msForm.classList.add('hidden');
      saveState();
      renderMilestones();
      showToast('已加入新的里程碑！');
    });

    // Checklist add & reset
    document.getElementById('checklist-add-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const input = document.getElementById('input-new-checklist');
      const text = input.value.trim();
      if (!text) return;
      state.dashboard.checklist.push({ id: `chk-${Date.now()}`, text, checked: false });
      input.value = '';
      saveState();
      renderChecklist();
    });

    document.getElementById('btn-reset-checklist')?.addEventListener('click', () => {
      state.dashboard.checklist.forEach(item => { item.checked = false; });
      saveState();
      renderChecklist();
      showToast('已重設出發前清單勾選狀態');
    });
  }

  // =========================================================================
  // 5. Tab 2 — Skills & Question Bank
  // =========================================================================

  function renderQuestionBank() {
    const listEl = document.getElementById('questions-list');
    const statsEl = document.getElementById('qbank-stats');
    if (!listEl) return;

    const allQuestions = seedData.questions.questions || [];
    const filtered = allQuestions.filter(q => {
      if (qFilterLang !== 'all' && q.lang !== qFilterLang) return false;
      if (qFilterCat !== 'all' && q.category !== qFilterCat) return false;
      const isPracticed = state.practicedQuestionIds.includes(q.id);
      if (qUnpracticedOnly && isPracticed) return false;
      if (qSearchText) {
        const hay = `${q.question} ${q.category} ${(q.framework || []).join(' ')} ${q.tip || ''}`.toLowerCase();
        if (!hay.includes(qSearchText)) return false;
      }
      return true;
    });

    statsEl.textContent = `顯示 ${filtered.length} / ${allQuestions.length} 題 · 已練習 ${state.practicedQuestionIds.length} 題`;
    listEl.innerHTML = '';

    if (filtered.length === 0) {
      listEl.innerHTML = '<div class="empty-state">找不到符合條件的題目，試試切換分類或清除搜尋關鍵字吧！</div>';
      return;
    }

    filtered.forEach(q => {
      const practiced = state.practicedQuestionIds.includes(q.id);
      const card = document.createElement('article');
      card.className = `question-card${practiced ? ' is-practiced' : ''}`;
      const langLabel = q.lang === 'en' ? 'English' : '中文／廣東話';
      const frameworkItems = (q.framework || []).map(item => `<li>${escapeHtml(item)}</li>`).join('');

      card.innerHTML = `
        <div class="question-card-top">
          <div class="question-badges">
            <span class="badge badge-forest">${langLabel}</span>
            <span class="badge badge-amber">${escapeHtml(q.category)}</span>
          </div>
          <button type="button" class="btn btn-sm ${practiced ? 'btn-soft' : 'btn-outline'} btn-toggle-practiced">
            ${practiced ? '✓ 已練習' : '○ 標記已練習'}
          </button>
        </div>
        <p class="question-text">${escapeHtml(q.question)}</p>
        <div class="question-actions">
          <button type="button" class="btn btn-soft btn-sm btn-toggle-hint" aria-expanded="false">
            💡 顯示答題思路 / 參考框架
          </button>
        </div>
        <div class="question-hint-box hidden">
          <ul class="framework-list">${frameworkItems}</ul>
          ${q.tip ? `<p class="tip-callout">🌟 小貼士：${escapeHtml(q.tip)}</p>` : ''}
        </div>
      `;

      const hintBtn = card.querySelector('.btn-toggle-hint');
      const hintBox = card.querySelector('.question-hint-box');
      hintBtn.addEventListener('click', () => {
        const isHidden = hintBox.classList.toggle('hidden');
        hintBtn.setAttribute('aria-expanded', isHidden ? 'false' : 'true');
        hintBtn.textContent = isHidden ? '💡 顯示答題思路 / 參考框架' : '🙈 收合答題思路';
      });

      card.querySelector('.btn-toggle-practiced').addEventListener('click', () => {
        const idx = state.practicedQuestionIds.indexOf(q.id);
        if (idx >= 0) {
          state.practicedQuestionIds.splice(idx, 1);
        } else {
          state.practicedQuestionIds.push(q.id);
        }
        saveState();
        renderQuestionBank();
      });

      listEl.appendChild(card);
    });
  }

  function setupQuestionBank() {
    document.querySelectorAll('#filter-lang-group .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        qFilterLang = btn.dataset.lang;
        document.querySelectorAll('#filter-lang-group .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderQuestionBank();
      });
    });

    document.querySelectorAll('#filter-cat-group .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        qFilterCat = btn.dataset.cat;
        document.querySelectorAll('#filter-cat-group .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderQuestionBank();
      });
    });

    document.getElementById('input-q-search')?.addEventListener('input', e => {
      qSearchText = e.target.value.trim().toLowerCase();
      renderQuestionBank();
    });

    document.getElementById('chk-unpracticed-only')?.addEventListener('change', e => {
      qUnpracticedOnly = e.target.checked;
      renderQuestionBank();
    });
  }

  // =========================================================================
  // 6. Tab 3 — Profile & Self-Introduction Hub
  // =========================================================================

  function updateIntroMetrics() {
    const textarea = document.getElementById('intro-textarea');
    const countEl = document.getElementById('intro-count-value');
    const durationEl = document.getElementById('intro-duration-value');
    const paceEl = document.getElementById('intro-pace-badge');
    const hintEl = document.getElementById('intro-target-hint');
    if (!textarea) return;

    const text = textarea.value;
    const isEn = activeIntroKey.startsWith('en');
    const isTwoMin = activeIntroKey.endsWith('2');

    let count = 0;
    let seconds = 0;
    let minTarget = 0;
    let maxTarget = 0;

    if (isEn) {
      const words = text.trim().match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
      count = words ? words.length : 0;
      seconds = Math.round((count / 120) * 60);
      minTarget = isTwoMin ? 220 : 110;
      maxTarget = isTwoMin ? 260 : 130;
      countEl.textContent = `${count} words`;
      hintEl.textContent = `目標範圍：${minTarget}–${maxTarget} words（約 120 詞/分鐘）`;
    } else {
      const cjkChars = text.match(/[\u4e00-\u9fff\u3400-\u4dbf]/g);
      count = cjkChars ? cjkChars.length : 0;
      seconds = Math.round((count / 200) * 60);
      minTarget = isTwoMin ? 360 : 180;
      maxTarget = isTwoMin ? 440 : 220;
      countEl.textContent = `${count} 中文字`;
      hintEl.textContent = `目標範圍：${minTarget}–${maxTarget} 中文字（約 200 字/分鐘）`;
    }

    if (seconds >= 60) {
      const m = Math.floor(seconds / 60);
      const s = seconds % 60;
      durationEl.textContent = s === 0 ? `約 ${m} 分鐘` : `約 ${m} 分 ${s} 秒`;
    } else {
      durationEl.textContent = `約 ${seconds} 秒`;
    }

    paceEl.className = 'pace-badge';
    if (count < minTarget) {
      paceEl.classList.add('pace-short');
      paceEl.textContent = '篇幅偏短，可加多一個生活例子';
    } else if (count > maxTarget) {
      paceEl.classList.add('pace-long');
      paceEl.textContent = '篇幅略長，試試精簡句子免超時';
    } else {
      paceEl.classList.add('pace-ideal');
      paceEl.textContent = '長度剛剛好 ✨';
    }
  }

  function renderIntroEditor() {
    const textarea = document.getElementById('intro-textarea');
    if (textarea) {
      textarea.value = state.selfIntro[activeIntroKey] || '';
      updateIntroMetrics();
    }
  }

  function renderHighlights() {
    const container = document.getElementById('highlights-list');
    if (!container) return;
    container.innerHTML = '';

    state.selfIntro.highlights.forEach((item, index) => {
      const card = document.createElement('div');
      card.className = 'highlight-card';
      card.innerHTML = `
        <span class="highlight-num">亮點 ${index + 1}</span>
        <label class="field">
          <span class="field-label">課外活動 / 獎項 / 服務崗位</span>
          <input type="text" class="input hl-title" value="${escapeHtml(item.title)}">
        </label>
        <label class="field">
          <span class="field-label">我的經歷與收穫</span>
          <textarea class="textarea hl-detail" rows="3">${escapeHtml(item.detail)}</textarea>
        </label>
        <label class="field">
          <span class="field-label">考官可能會追問的問題</span>
          <input type="text" class="input hl-followup" value="${escapeHtml(item.followup)}">
        </label>
        <label class="field">
          <span class="field-label">我的應對重點</span>
          <textarea class="textarea hl-answer" rows="2">${escapeHtml(item.answerPlan)}</textarea>
        </label>
      `;

      const syncHighlight = () => {
        state.selfIntro.highlights[index] = {
          title: card.querySelector('.hl-title').value,
          detail: card.querySelector('.hl-detail').value,
          followup: card.querySelector('.hl-followup').value,
          answerPlan: card.querySelector('.hl-answer').value
        };
        saveState();
      };

      card.querySelectorAll('input, textarea').forEach(el => {
        el.addEventListener('input', syncHighlight);
      });

      container.appendChild(card);
    });
  }

  function setupProfileHub() {
    document.querySelectorAll('#intro-version-tabs .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        activeIntroKey = btn.dataset.intro;
        document.querySelectorAll('#intro-version-tabs .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderIntroEditor();
      });
    });

    const textarea = document.getElementById('intro-textarea');
    const autosaveEl = document.getElementById('intro-autosave-status');
    textarea?.addEventListener('input', () => {
      state.selfIntro[activeIntroKey] = textarea.value;
      updateIntroMetrics();
      saveState();
      if (autosaveEl) {
        autosaveEl.textContent = '✓ 已自動儲存';
      }
    });

    document.getElementById('btn-reset-intro-template')?.addEventListener('click', () => {
      if (!confirm('確定要將目前分頁的講稿還原為參考範本嗎？')) return;
      state.selfIntro[activeIntroKey] = DEFAULT_INTRO_TEMPLATES[activeIntroKey];
      saveState();
      renderIntroEditor();
      showToast('已還原參考範本！');
    });

    document.getElementById('btn-practice-intro-timer')?.addEventListener('click', () => {
      const targetSec = activeIntroKey.endsWith('2') ? 120 : 60;
      setTimerDuration(targetSec);
      switchTab('practice');
      showToast(`已為你設定好 ${targetSec === 120 ? '2 分鐘' : '1 分鐘'}倒數計時！`);
    });
  }

  // =========================================================================
  // 7. Tab 4 — Target Secondary Schools
  // =========================================================================

  function renderSchools() {
    const cardsContainer = document.getElementById('schools-cards-container');
    const tableContainer = document.getElementById('schools-table-container');
    if (!cardsContainer || !tableContainer) return;

    const filtered = state.schools.filter(sch => {
      if (schoolMoiFilter === 'all') return true;
      return sch.moi === schoolMoiFilter;
    });

    cardsContainer.classList.toggle('hidden', schoolViewMode !== 'cards');
    tableContainer.classList.toggle('hidden', schoolViewMode !== 'table');

    if (schoolViewMode === 'cards') {
      cardsContainer.innerHTML = '';
      if (filtered.length === 0) {
        cardsContainer.innerHTML = '<div class="empty-state">此篩選條件下未有學校，點擊上方「+ 新增目標中學」加入心儀學校！</div>';
        return;
      }

      filtered.forEach(sch => {
        const formatsHtml = (sch.interviewFormat || []).map(f => `<span class="badge badge-mint">${escapeHtml(f)}</span>`).join('');
        const card = document.createElement('article');
        card.className = 'school-card';
        card.innerHTML = `
          <div class="school-card-head">
            <div>
              <h3 class="school-name">${escapeHtml(sch.name)}</h3>
              ${sch.englishName ? `<div class="school-en-name">${escapeHtml(sch.englishName)}</div>` : ''}
            </div>
            <span class="badge badge-forest">${escapeHtml(sch.moi)}</span>
          </div>
          <div class="school-meta-row">
            ${sch.district ? `<span class="badge badge-amber">📍 ${escapeHtml(sch.district)}</span>` : ''}
            ${sch.schoolType ? `<span class="badge badge-mint">${escapeHtml(sch.schoolType)}</span>` : ''}
            ${formatsHtml}
          </div>
          <div class="school-detail-block">
            <strong>辦學特色與課程亮點</strong>
            <span>${escapeHtml(sch.features || '暫未填寫')}</span>
          </div>
          ${sch.interviewNotes ? `
          <div class="school-detail-block">
            <strong>面試觀察重點</strong>
            <span>${escapeHtml(sch.interviewNotes)}</span>
          </div>` : ''}
          <div class="school-why-box">
            <label>💬 為什麼選讀本校（可直接編輯筆記）</label>
            <textarea class="textarea school-why-textarea">${escapeHtml(sch.whyThisSchool || '')}</textarea>
          </div>
          <div class="school-card-footer">
            <button type="button" class="btn btn-outline btn-sm btn-edit-school">✏️ 編輯資料</button>
            <button type="button" class="btn btn-danger-ghost btn-sm btn-delete-school">刪除</button>
          </div>
        `;

        card.querySelector('.school-why-textarea').addEventListener('input', e => {
          const target = state.schools.find(s => s.id === sch.id);
          if (target) {
            target.whyThisSchool = e.target.value;
            saveState();
          }
        });

        card.querySelector('.btn-edit-school').addEventListener('click', () => openSchoolModal(sch));
        card.querySelector('.btn-delete-school').addEventListener('click', () => {
          if (!confirm(`確定要從清單移除「${sch.name}」嗎？`)) return;
          state.schools = state.schools.filter(s => s.id !== sch.id);
          saveState();
          renderSchools();
          showToast('已移除該學校紀錄');
        });

        cardsContainer.appendChild(card);
      });
    } else {
      if (filtered.length === 0) {
        tableContainer.innerHTML = '<div class="empty-state">此篩選條件下未有學校。</div>';
        return;
      }
      const rowsHtml = filtered.map(sch => `
        <tr>
          <td>
            <strong>${escapeHtml(sch.name)}</strong>
            ${sch.englishName ? `<div class="helper-text">${escapeHtml(sch.englishName)}</div>` : ''}
          </td>
          <td>${escapeHtml(sch.district || '-')}<br><span class="helper-text">${escapeHtml(sch.schoolType || '')}</span></td>
          <td><span class="badge badge-forest">${escapeHtml(sch.moi)}</span></td>
          <td>${escapeHtml(sch.features || '-')}</td>
          <td>${(sch.interviewFormat || []).map(f => `<span class="badge badge-mint">${escapeHtml(f)}</span>`).join(' ')}</td>
          <td>${escapeHtml(sch.whyThisSchool || '-')}</td>
          <td>
            <button type="button" class="btn btn-outline btn-sm table-edit-btn" data-sch-id="${escapeHtml(sch.id)}">編輯</button>
          </td>
        </tr>
      `).join('');

      tableContainer.innerHTML = `
        <table class="schools-table">
          <thead>
            <tr>
              <th>學校名稱</th>
              <th>地區 / 類別</th>
              <th>教學語言</th>
              <th>辦學特色</th>
              <th>面試形式</th>
              <th>為什麼選讀本校筆記</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      `;

      tableContainer.querySelectorAll('.table-edit-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          const sch = state.schools.find(s => s.id === btn.dataset.schId);
          if (sch) openSchoolModal(sch);
        });
      });
    }
  }

  function openSchoolModal(school = null) {
    document.getElementById('school-edit-id').value = school ? school.id : '';
    document.getElementById('school-modal-title').textContent = school ? `✏️ 編輯：${school.name}` : '🏫 新增目標中學';
    document.getElementById('sch-name').value = school ? school.name : '';
    document.getElementById('sch-en-name').value = school ? (school.englishName || '') : '';
    document.getElementById('sch-district').value = school ? (school.district || '') : '';
    document.getElementById('sch-type').value = school ? (school.schoolType || '') : '';
    document.getElementById('sch-moi').value = school ? (school.moi || 'EMI') : 'EMI';
    document.getElementById('sch-features').value = school ? (school.features || '') : '';
    document.getElementById('sch-interview-notes').value = school ? (school.interviewNotes || '') : '';
    document.getElementById('sch-why').value = school ? (school.whyThisSchool || '') : '';

    const formats = school && Array.isArray(school.interviewFormat) ? school.interviewFormat : ['個人面試'];
    document.querySelectorAll('#sch-format-group input[type="checkbox"]').forEach(cb => {
      cb.checked = formats.includes(cb.value);
    });

    openModal('school-modal');
  }

  function setupSchools() {
    document.querySelectorAll('#school-moi-filter .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        schoolMoiFilter = btn.dataset.moi;
        document.querySelectorAll('#school-moi-filter .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderSchools();
      });
    });

    document.querySelectorAll('#school-view-toggle .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        schoolViewMode = btn.dataset.view;
        document.querySelectorAll('#school-view-toggle .pill-btn').forEach(b => b.classList.toggle('active', b === btn));
        renderSchools();
      });
    });

    document.getElementById('btn-add-school')?.addEventListener('click', () => openSchoolModal(null));

    document.getElementById('btn-reset-schools')?.addEventListener('click', () => {
      if (!confirm('確定要還原預設的 5 間目標中學資料嗎？（自訂新增的學校將會被預設清單取代）')) return;
      state.schools = structuredClone(seedData.schools.schools || []);
      saveState();
      renderSchools();
      showToast('已還原預設 5 間目標中學！');
    });

    document.getElementById('school-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const editId = document.getElementById('school-edit-id').value;
      const formats = Array.from(document.querySelectorAll('#sch-format-group input[type="checkbox"]:checked')).map(cb => cb.value);

      const schoolData = {
        id: editId || `sch-${Date.now()}`,
        name: document.getElementById('sch-name').value.trim(),
        englishName: document.getElementById('sch-en-name').value.trim(),
        district: document.getElementById('sch-district').value.trim(),
        schoolType: document.getElementById('sch-type').value.trim(),
        moi: document.getElementById('sch-moi').value,
        features: document.getElementById('sch-features').value.trim(),
        interviewFormat: formats.length ? formats : ['個人面試'],
        interviewNotes: document.getElementById('sch-interview-notes').value.trim(),
        whyThisSchool: document.getElementById('sch-why').value.trim()
      };

      if (!schoolData.name) return;

      if (editId) {
        const idx = state.schools.findIndex(s => s.id === editId);
        if (idx >= 0) state.schools[idx] = schoolData;
      } else {
        state.schools.push(schoolData);
      }

      saveState();
      renderSchools();
      closeModal('school-modal');
      showToast(editId ? '已更新學校資料！' : '已新增目標中學！');
    });
  }

  // =========================================================================
  // 8. Tab 5 — Current Affairs & Book Sharing
  // =========================================================================

  const DAILY_NEWS_REGIONS = [
    { key: 'hk', icon: '🇭🇰', title: '香港焦點', subtitle: '本地教育、社區與生活熱題', badgeClass: 'badge-mint' },
    { key: 'china', icon: '🇨🇳', title: '中國脈搏', subtitle: '國家創科、大灣區與文化傳承', badgeClass: 'badge-amber' },
    { key: 'world', icon: '🌍', title: '世界視野', subtitle: '全球科學、健康、氣候與青少年議題', badgeClass: 'badge-sky' },
    { key: 'ai', icon: '🤖', title: '人工智能', subtitle: 'AI 學習應用、機械人、倫理與未來技能', badgeClass: 'badge-violet' }
  ];

  const SLOT_ICONS = {
    '00:00': '🌙',
    '08:00': '🌅',
    '16:00': '🌇'
  };

  function getEditionItems(edition) {
    if (!edition || !edition.regions) return [];
    return [
      ...(Array.isArray(edition.regions.hk) ? edition.regions.hk : []),
      ...(Array.isArray(edition.regions.china) ? edition.regions.china : []),
      ...(Array.isArray(edition.regions.world) ? edition.regions.world : []),
      ...(Array.isArray(edition.regions.ai) ? edition.regions.ai : [])
    ];
  }

  function updateDailyNewsCountdownUI(hkInfo = getHKTimeInfo()) {
    const countdownEl = document.getElementById('daily-news-countdown');
    if (!countdownEl) return;
    countdownEl.textContent = `⏰ 下次更新（${hkInfo.isNextSlotTomorrow ? '明日' : '今日'} ${hkInfo.nextSlot}）倒數：${hkInfo.countdownText}`;
  }

  function toggleNewsReadStatus(newsId) {
    if (!Array.isArray(state.prep.readNewsIds)) {
      state.prep.readNewsIds = [];
    }
    const idx = state.prep.readNewsIds.indexOf(newsId);
    if (idx >= 0) {
      state.prep.readNewsIds.splice(idx, 1);
    } else {
      state.prep.readNewsIds.push(newsId);
    }
    saveState();
    renderDailyNewsSection();
  }

  function buildCommentaryTopicFromNews(item, edition = null) {
    const editionLabel = edition && edition.date
      ? `${edition.date} ${edition.slot || edition.releaseTimeHKT || ''} 期`.trim()
      : (item.publishedDate || '');
    return {
      id: item.id,
      title: item.title,
      tag: `${item.regionLabel || '時事'}・${item.categoryTag || '升中熱門'}`,
      summary: item.summary || '',
      pros: item.pros || '有助促進討論及多角度思考。',
      cons: item.cons || '推行或適應過程中需平衡各方需要。',
      myView: item.myView || '保持理性平衡看法，兼顧長遠發展。',
      actionReflection: item.actionReflection || '作為小六學生，我可以從日常生活小事做起。',
      sampleNote: '',
      _isDailyNews: true,
      _regionLabel: item.regionLabel || '',
      _editionLabel: editionLabel,
      _publishedDate: item.publishedDate || '',
      _sourceName: item.sourceName || '',
      _sourceUrl: safeHttpUrl(item.sourceUrl),
      _interviewAngle: item.interviewAngle || '',
      _sampleQuestions: Array.isArray(item.sampleQuestions) ? item.sampleQuestions.slice() : [],
      _keywords: Array.isArray(item.keywords) ? item.keywords.slice() : []
    };
  }

  function openDailyNewsInCommentary(item, edition = null) {
    selectedDailyTopicForCommentary = buildCommentaryTopicFromNews(item, edition);
    activeTopicId = item.id;
    renderFormulaAndTopics();
    renderDailyNewsSection();
    document.getElementById('ca-commentary-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    showToast(`📰 已將「${item.title}」載入時事點評區！`);
  }

  function renderDailyNewsSection() {
    const sectionsEl = document.getElementById('daily-news-sections');
    const statusBadgeEl = document.getElementById('daily-news-status-badge');
    const editionSelectEl = document.getElementById('daily-news-edition-select');
    const progressEl = document.getElementById('daily-news-read-progress');
    const retainedEl = document.getElementById('daily-news-retained-count');
    const slotBarEl = document.getElementById('daily-news-slot-bar');
    const toggleAllBtn = document.getElementById('btn-toggle-all-interview');
    if (!sectionsEl) return;

    const hkInfo = getHKTimeInfo();
    updateDailyNewsCountdownUI(hkInfo);

    const releasedHot = getReleasedHotEditions(hkInfo);
    const archiveEntries = getReleasedArchiveIndex(hkInfo);
    if (releasedHot.length === 0 && loadedArchivedEditions.size === 0) {
      sectionsEl.innerHTML = '<div class="empty-state">暫時未有時事資料，請稍後按「檢查更新」。</div>';
      return;
    }

    let edition = releasedHot.find(ed => ed.id === activeDailyEditionId) || loadedArchivedEditions.get(activeDailyEditionId);
    if (!edition) {
      edition = releasedHot[0] || Array.from(loadedArchivedEditions.values())[0];
      activeDailyEditionId = edition ? edition.id : '';
    }
    if (!edition) {
      sectionsEl.innerHTML = '<div class="empty-state">暫時未有時事資料，請稍後按「檢查更新」。</div>';
      return;
    }

    const readSet = new Set(Array.isArray(state?.prep?.readNewsIds) ? state.prep.readNewsIds : []);

    if (editionSelectEl) {
      editionSelectEl.innerHTML = '';
      if (releasedHot.length > 0) {
        const hotGroup = document.createElement('optgroup');
        hotGroup.label = '近期更新（直接檢視）';
        releasedHot.forEach((ed, idx) => {
          const items = getEditionItems(ed);
          const readCnt = items.filter(it => readSet.has(it.id)).length;
          const opt = document.createElement('option');
          opt.value = ed.id;
          opt.textContent = `${ed.date} ${ed.slot} 期（已讀 ${readCnt}/${items.length}）${idx === 0 ? '・最新' : ''}`;
          opt.selected = ed.id === edition.id;
          hotGroup.appendChild(opt);
        });
        editionSelectEl.appendChild(hotGroup);
      }

      if (archiveEntries.length > 0) {
        const archGroup = document.createElement('optgroup');
        archGroup.label = '歷史存檔（永久保留）';
        archiveEntries.forEach(entry => {
          const opt = document.createElement('option');
          opt.value = entry.id;
          opt.textContent = `${entry.date} ${entry.slot} 期（存檔 ${entry.articleCount || 12} 篇）`;
          opt.selected = entry.id === edition.id;
          archGroup.appendChild(opt);
        });
        editionSelectEl.appendChild(archGroup);
      }
    }

    if (statusBadgeEl) {
      if (edition.id === hkInfo.activeEditionId) {
        statusBadgeEl.textContent = `🟢 最新時段已開啟（${edition.date} ${edition.slot} 期）`;
      } else if (edition.date === hkInfo.todayHK) {
        statusBadgeEl.textContent = `🗂️ 今日保留期數（${edition.date} ${edition.slot} 期）`;
      } else {
        statusBadgeEl.textContent = `📚 歷史保留存檔（${edition.date} ${edition.slot} 期）`;
      }
    }

    const editionItems = getEditionItems(edition);
    const readCount = editionItems.filter(it => readSet.has(it.id)).length;
    if (progressEl) {
      progressEl.textContent = `📖 本期已讀 ${readCount} / ${editionItems.length} 篇`;
    }
    if (retainedEl) {
      retainedEl.textContent = `🗃️ 已永久保留 ${releasedHot.length + archiveEntries.length} 期`;
    }
    if (toggleAllBtn) {
      toggleAllBtn.textContent = dailyNewsAllExpanded ? '🎯 收合全部考點' : '🎯 展開全部考點';
    }

    if (slotBarEl) {
      slotBarEl.innerHTML = `<span class="slot-bar-label">📅 ${escapeHtml(edition.date)} 時段：</span>`;
      DAILY_UPDATE_SLOTS.forEach(slot => {
        const targetId = makeClientEditionId(edition.date, slot);
        const targetReleaseAt = makeClientReleaseAtHKT(edition.date, slot);
        const isAvailable =
          releasedHot.some(ed => ed.id === targetId) ||
          archiveEntries.some(entry => entry.id === targetId) ||
          loadedArchivedEditions.has(targetId);
        const isCurrentSlot = edition.id === targetId;
        const isFutureToday = edition.date === hkInfo.todayHK && targetReleaseAt > hkInfo.activeReleaseAtHKT;
        const icon = SLOT_ICONS[slot] || '🕒';

        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.slotId = targetId;
        btn.dataset.slot = slot;

        if (isCurrentSlot) {
          btn.className = 'slot-pill is-active';
          btn.setAttribute('aria-pressed', 'true');
          btn.textContent = `${icon} ${slot} 期`;
        } else if (isAvailable) {
          btn.className = 'slot-pill is-available';
          btn.setAttribute('aria-pressed', 'false');
          btn.textContent = `${icon} ${slot} 期`;
          btn.addEventListener('click', async () => {
            const loaded = await ensureEditionLoaded(targetId);
            if (!loaded) {
              showToast('載入該時段存檔時發生問題，請稍後重試。');
              return;
            }
            activeDailyEditionId = targetId;
            renderDailyNewsSection();
          });
        } else {
          btn.className = 'slot-pill is-pending';
          btn.disabled = true;
          btn.setAttribute('aria-pressed', 'false');
          btn.textContent = `${icon} ${slot} 期（${isFutureToday ? '待開啟' : '未收錄'}）`;
        }

        slotBarEl.appendChild(btn);
      });
    }

    sectionsEl.innerHTML = '';
    const regionsToRender = DAILY_NEWS_REGIONS.filter(
      reg => dailyNewsRegionFilter === 'all' || reg.key === dailyNewsRegionFilter
    );

    regionsToRender.forEach(reg => {
      const articles = Array.isArray(edition.regions?.[reg.key]) ? edition.regions[reg.key] : [];
      const regionWrap = document.createElement('section');
      regionWrap.className = `news-region-section region-${reg.key}`;
      regionWrap.setAttribute('aria-label', `${reg.title}（${articles.length} 篇）`);

      regionWrap.innerHTML = `
        <div class="news-region-header">
          <div class="news-region-title-group">
            <span class="badge ${reg.badgeClass}">${reg.icon} ${escapeHtml(reg.title)}</span>
            <h3 class="news-region-title">${escapeHtml(reg.title)}精選（${articles.length} 篇）</h3>
          </div>
          <span class="news-region-subtitle">${escapeHtml(reg.subtitle)}</span>
        </div>
        <div class="news-cards-grid"></div>
      `;

      const grid = regionWrap.querySelector('.news-cards-grid');
      if (articles.length === 0) {
        grid.innerHTML = '<div class="empty-state">本區暫無新聞內容。</div>';
      } else {
        articles.forEach((item, idx) => {
          const isRead = readSet.has(item.id);
          const isCommenting = activeTopicId === item.id;
          const safeUrl = safeHttpUrl(item.sourceUrl);
          const questions = Array.isArray(item.sampleQuestions) ? item.sampleQuestions : [];
          const keywords = Array.isArray(item.keywords) ? item.keywords : [];

          const card = document.createElement('article');
          card.className = `news-card${isRead ? ' is-read' : ''}${isCommenting ? ' is-commenting' : ''}`;
          card.innerHTML = `
            <div class="news-card-top">
              <div class="news-card-badges">
                <span class="news-rank-badge" aria-label="第 ${item.rank || idx + 1} 篇">${item.rank || idx + 1}</span>
                <span class="badge ${reg.badgeClass}">${escapeHtml(item.categoryTag || '升中熱門')}</span>
              </div>
              <button type="button" class="news-read-btn" aria-pressed="${isRead ? 'true' : 'false'}">
                ${isRead ? '✓ 已讀' : '標記已讀'}
              </button>
            </div>
            <h4 class="news-headline">${escapeHtml(item.title)}</h4>
            <div class="news-meta">
              <span class="news-source-meta">📰 資料來源：${safeUrl
                ? `<a class="news-source-inline" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.sourceName || '新聞來源')} ↗</a>`
                : escapeHtml(item.sourceName || '新聞資訊')}</span>
              <span class="news-date-meta">📅 ${escapeHtml(item.publishedDate || edition.date)}</span>
            </div>
            <p class="news-summary">${escapeHtml(item.summary)}</p>
            ${keywords.length ? `
              <div class="news-keywords">
                ${keywords.map(kw => `<span class="news-keyword-chip">#${escapeHtml(kw)}</span>`).join('')}
              </div>
            ` : ''}
            <details class="news-interview-drawer"${dailyNewsAllExpanded ? ' open' : ''}>
              <summary>🎯 升中面試考點（題目・正反思考）</summary>
              <div class="news-drawer-body">
                ${item.interviewAngle ? `<p class="news-drawer-angle">💡 ${escapeHtml(item.interviewAngle)}</p>` : ''}
                ${questions.length ? `
                  <div>
                    <strong>考官可能提問：</strong>
                    <ol class="news-questions-list">
                      ${questions.map(q => `<li>${escapeHtml(q)}</li>`).join('')}
                    </ol>
                  </div>
                ` : ''}
                <div class="news-drawer-pros-cons">
                  <div class="news-drawer-mini-box"><strong>👍 正面：</strong>${escapeHtml(item.pros)}</div>
                  <div class="news-drawer-mini-box"><strong>🤔 思考：</strong>${escapeHtml(item.cons)}</div>
                </div>
                ${safeUrl ? `<a class="news-source-link" href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer">🔗 閱讀原文來源（${escapeHtml(item.sourceName || '原文')}） ↗</a>` : ''}
              </div>
            </details>
            <div class="news-card-footer">
              <button type="button" class="btn ${isCommenting ? 'btn-accent' : 'btn-soft'} btn-sm btn-comment-news">
                ${isCommenting ? '✍️ 正在下方時事點評練習中' : '💬 用 3 步公式點評此新聞'}
              </button>
            </div>
          `;

          card.querySelector('.news-read-btn').addEventListener('click', () => {
            toggleNewsReadStatus(item.id);
          });

          card.querySelector('.btn-comment-news').addEventListener('click', () => {
            openDailyNewsInCommentary(item, edition);
          });

          grid.appendChild(card);
        });
      }

      sectionsEl.appendChild(regionWrap);
    });
  }

  function getAllTopics() {
    const base = seedData.prep.currentAffairsTopics || [];
    const custom = state.prep.customTopics || [];
    return [...base, ...custom];
  }

  function renderFormulaAndTopics() {
    const formulaGrid = document.getElementById('formula-steps-grid');
    if (formulaGrid) {
      formulaGrid.innerHTML = (seedData.prep.formulaSteps || []).map(step => `
        <div class="formula-card">
          <div class="form-actions">
            <span class="formula-step-num">${step.step}</span>
            <h3>${escapeHtml(step.title)}</h3>
          </div>
          <div class="formula-subtitle">${escapeHtml(step.subtitle)}</div>
          <p class="helper-text">${escapeHtml(step.guide)}</p>
          <ul class="formula-phrases">
            ${(step.starterPhrases || []).map(p => `<li>「${escapeHtml(p)}」</li>`).join('')}
          </ul>
        </div>
      `).join('');
    }

    const baseAndCustom = getAllTopics();
    const displayTopics = [...baseAndCustom];
    if (selectedDailyTopicForCommentary && !baseAndCustom.some(t => t.id === selectedDailyTopicForCommentary.id)) {
      displayTopics.unshift(selectedDailyTopicForCommentary);
    }

    const pillsEl = document.getElementById('ca-topic-pills');
    const detailEl = document.getElementById('ca-topic-detail');
    if (!pillsEl || !detailEl || displayTopics.length === 0) return;

    if (!displayTopics.some(t => t.id === activeTopicId)) {
      activeTopicId = displayTopics[0].id;
    }

    pillsEl.innerHTML = '';
    displayTopics.forEach(tp => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `pill-btn${tp.id === activeTopicId ? ' active' : ''}`;
      if (tp._isDailyNews) {
        const shortTitle = tp.title.length > 20 ? `${tp.title.slice(0, 20)}…` : tp.title;
        btn.textContent = `🕒 ${tp._regionLabel || '時事'}：${shortTitle}`;
      } else {
        btn.textContent = tp.title;
      }
      btn.addEventListener('click', () => {
        activeTopicId = tp.id;
        renderFormulaAndTopics();
        renderDailyNewsSection();
      });
      pillsEl.appendChild(btn);
    });

    const current = displayTopics.find(t => t.id === activeTopicId) || displayTopics[0];
    const savedNote = state.prep.topicNotes[current.id] !== undefined
      ? state.prep.topicNotes[current.id]
      : (current.sampleNote || '');
    const alreadySavedCustom = (state.prep.customTopics || []).some(
      t => t.id === current.id || t.title === current.title
    );
    const sampleQuestions = Array.isArray(current._sampleQuestions) ? current._sampleQuestions : [];
    const currentSafeUrl = safeHttpUrl(current._sourceUrl);

    detailEl.innerHTML = `
      <div class="card-header" style="margin-bottom:0;">
        <div>
          <span class="badge badge-amber">${escapeHtml(current.tag || '時事焦點')}</span>
          <h3 class="subsection-title" style="margin-top:6px;margin-bottom:0;">${escapeHtml(current.title)}</h3>
        </div>
      </div>
      ${(current._isDailyNews || sampleQuestions.length > 0) ? `
        <div class="ca-daily-banner">
          <div class="ca-daily-banner-top">
            <span class="badge badge-mint">${current._isDailyNews ? `🕒 升中熱門時事帶入練習（${escapeHtml(current._editionLabel || current._publishedDate || '')}）` : '⭐ 已收藏每日時事話題'}</span>
            ${!alreadySavedCustom ? `<button type="button" class="btn btn-outline btn-sm" id="btn-save-daily-to-custom">⭐ 收藏為自訂時事話題</button>` : '<span class="helper-text">✓ 已收藏至自訂話題</span>'}
          </div>
          ${(current._sourceName || currentSafeUrl) ? `
            <div class="news-meta">
              <span class="news-source-meta">📰 資料來源：${currentSafeUrl
                ? `<a class="news-source-inline" href="${escapeHtml(currentSafeUrl)}" target="_blank" rel="noopener noreferrer">${escapeHtml(current._sourceName || '閱讀原文來源')} ↗</a>`
                : escapeHtml(current._sourceName)}</span>
              ${current._publishedDate ? `<span class="news-date-meta">📅 ${escapeHtml(current._publishedDate)}</span>` : ''}
            </div>
          ` : ''}
          ${current._interviewAngle ? `<p class="helper-text" style="margin:0;">💡 ${escapeHtml(current._interviewAngle)}</p>` : ''}
          ${sampleQuestions.length ? `
            <div class="ca-daily-questions-box">
              <h4>🎯 考官可能提問</h4>
              <ol class="news-questions-list">
                ${sampleQuestions.map(q => `<li>${escapeHtml(q)}</li>`).join('')}
              </ol>
            </div>
          ` : ''}
        </div>
      ` : ''}
      <div class="topic-box">
        <h4>1️⃣ 新聞摘要</h4>
        <p style="margin:0;">${escapeHtml(current.summary)}</p>
      </div>
      <div class="topic-pros-cons">
        <div class="topic-box">
          <h4>👍 正面好處</h4>
          <p style="margin:0;">${escapeHtml(current.pros)}</p>
        </div>
        <div class="topic-box">
          <h4>🤔 挑戰與顧慮</h4>
          <p style="margin:0;">${escapeHtml(current.cons)}</p>
        </div>
      </div>
      <div class="topic-pros-cons">
        <div class="topic-box">
          <h4>2️⃣ 參考個人立場</h4>
          <p style="margin:0;">${escapeHtml(current.myView)}</p>
        </div>
        <div class="topic-box">
          <h4>3️⃣ 建議與小學生行動</h4>
          <p style="margin:0;">${escapeHtml(current.actionReflection)}</p>
        </div>
      </div>
      <label class="field">
        <span class="field-label">📝 我的專屬思考與補充筆記（自動儲存）</span>
        <textarea id="ca-user-note" class="textarea" rows="3" placeholder="寫低你打算用邊一個親身例子回答這條時事題...">${escapeHtml(savedNote)}</textarea>
      </label>
    `;

    detailEl.querySelector('#btn-save-daily-to-custom')?.addEventListener('click', () => {
      if ((state.prep.customTopics || []).some(t => t.id === current.id || t.title === current.title)) {
        showToast('此話題已收藏在自訂列表中。');
        return;
      }
      const savedCopy = {
        id: current.id,
        title: current.title,
        tag: current.tag,
        summary: current.summary,
        pros: current.pros,
        cons: current.cons,
        myView: current.myView,
        actionReflection: current.actionReflection,
        sampleNote: '',
        _editionLabel: current._editionLabel || '',
        _publishedDate: current._publishedDate || '',
        _sourceName: current._sourceName || '',
        _sourceUrl: currentSafeUrl,
        _interviewAngle: current._interviewAngle || '',
        _sampleQuestions: sampleQuestions.slice()
      };
      state.prep.customTopics.push(savedCopy);
      selectedDailyTopicForCommentary = null;
      activeTopicId = savedCopy.id;
      saveState();
      renderFormulaAndTopics();
      showToast('⭐ 已收藏為自訂時事話題！');
    });

    detailEl.querySelector('#ca-user-note').addEventListener('input', e => {
      state.prep.topicNotes[current.id] = e.target.value;
      saveState();
    });
  }

  function renderBooks() {
    const grid = document.getElementById('books-grid');
    if (!grid) return;
    grid.innerHTML = '';

    if (state.prep.books.length === 0) {
      grid.innerHTML = '<div class="empty-state">尚未有好書分享卡，按右上角「+ 新增好書分享卡」建立第一本！</div>';
      return;
    }

    state.prep.books.forEach(bk => {
      const card = document.createElement('article');
      card.className = 'book-card';
      card.innerHTML = `
        <div class="book-head">
          <div>
            <h3 class="book-title">《${escapeHtml(bk.title)}》</h3>
            <div class="book-author">作者：${escapeHtml(bk.author)}</div>
          </div>
          <span class="badge badge-forest">${escapeHtml(bk.lang)}</span>
        </div>
        <div>
          <div class="book-section-lbl">最深刻情節</div>
          <p class="book-text">${escapeHtml(bk.memorablePlot)}</p>
        </div>
        <div>
          <div class="book-section-lbl">推薦給考官的原因</div>
          <p class="book-text">${escapeHtml(bk.recommendReason)}</p>
        </div>
        <div class="school-card-footer">
          <button type="button" class="btn btn-outline btn-sm btn-edit-book">✏️ 編輯</button>
          <button type="button" class="btn btn-danger-ghost btn-sm btn-delete-book">刪除</button>
        </div>
      `;

      card.querySelector('.btn-edit-book').addEventListener('click', () => openBookModal(bk));
      card.querySelector('.btn-delete-book').addEventListener('click', () => {
        if (!confirm(`確定要刪除好書分享卡《${bk.title}》嗎？`)) return;
        state.prep.books = state.prep.books.filter(b => b.id !== bk.id);
        saveState();
        renderBooks();
      });

      grid.appendChild(card);
    });
  }

  function openBookModal(book = null) {
    document.getElementById('book-edit-id').value = book ? book.id : '';
    document.getElementById('book-modal-title').textContent = book ? `✏️ 編輯好書：${book.title}` : '📖 新增好書分享卡';
    document.getElementById('bk-title').value = book ? book.title : '';
    document.getElementById('bk-lang').value = book ? book.lang : '中文';
    document.getElementById('bk-author').value = book ? book.author : '';
    document.getElementById('bk-plot').value = book ? book.memorablePlot : '';
    document.getElementById('bk-reason').value = book ? book.recommendReason : '';
    openModal('book-modal');
  }

  function setupDailyNews() {
    document.querySelectorAll('#daily-news-region-pills .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        dailyNewsRegionFilter = btn.dataset.region || 'all';
        document.querySelectorAll('#daily-news-region-pills .pill-btn').forEach(b => {
          b.classList.toggle('active', b === btn);
        });
        renderDailyNewsSection();
      });
    });

    document.getElementById('daily-news-edition-select')?.addEventListener('change', async e => {
      const selectedId = e.target.value;
      const loaded = await ensureEditionLoaded(selectedId);
      if (!loaded) {
        showToast('載入該存檔期數失敗，請稍後重試。');
        renderDailyNewsSection();
        return;
      }
      activeDailyEditionId = selectedId;
      renderDailyNewsSection();
    });

    document.getElementById('btn-toggle-all-interview')?.addEventListener('click', () => {
      dailyNewsAllExpanded = !dailyNewsAllExpanded;
      renderDailyNewsSection();
    });

    document.getElementById('btn-refresh-daily-news')?.addEventListener('click', async () => {
      const btn = document.getElementById('btn-refresh-daily-news');
      if (btn) btn.disabled = true;
      try {
        await loadDailyNewsData({ bustCache: true });
        const released = getReleasedHotEditions();
        if (released.length > 0) {
          activeDailyEditionId = released[0].id;
        }
        renderDailyNewsSection();
        showToast('🔄 已檢查並同步最新時段（00:00 / 08:00 / 16:00）時事內容！');
      } finally {
        if (btn) btn.disabled = false;
      }
    });

    if (dailyNewsClockIntervalId) clearInterval(dailyNewsClockIntervalId);
    dailyNewsClockIntervalId = setInterval(async () => {
      const hkInfo = getHKTimeInfo();
      updateDailyNewsCountdownUI(hkInfo);
      if (hkInfo.activeEditionId !== lastKnownHKActiveEditionId) {
        await loadDailyNewsData({ bustCache: true });
        const released = getReleasedHotEditions(hkInfo);
        if (released.length > 0) {
          activeDailyEditionId = released[0].id;
        }
        renderDailyNewsSection();
        showToast(`🕒 ${hkInfo.activeSlot} 新一期升中時事（12 篇）已開啟！`);
      }
    }, 60000);
  }

  function setupPrep() {
    setupDailyNews();

    document.getElementById('btn-add-topic')?.addEventListener('click', () => {
      document.getElementById('topic-form').reset();
      openModal('topic-modal');
    });

    document.getElementById('topic-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const topic = {
        id: `ca-custom-${Date.now()}`,
        title: document.getElementById('tp-title').value.trim(),
        tag: document.getElementById('tp-tag').value.trim() || '自訂話題',
        summary: document.getElementById('tp-summary').value.trim(),
        pros: document.getElementById('tp-pros').value.trim() || '可與爸媽一起補充討論',
        cons: document.getElementById('tp-cons').value.trim() || '可思考不同持份者角度',
        myView: document.getElementById('tp-view').value.trim() || '保持理性平衡看法',
        actionReflection: document.getElementById('tp-action').value.trim() || '從日常生活小事做起',
        sampleNote: ''
      };
      if (!topic.title) return;
      state.prep.customTopics.push(topic);
      activeTopicId = topic.id;
      saveState();
      renderFormulaAndTopics();
      renderDailyNewsSection();
      closeModal('topic-modal');
      showToast('📰 已新增時事話題！');
    });

    document.getElementById('btn-add-book')?.addEventListener('click', () => openBookModal(null));

    document.getElementById('book-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const editId = document.getElementById('book-edit-id').value;
      const book = {
        id: editId || `book-${Date.now()}`,
        title: document.getElementById('bk-title').value.trim(),
        lang: document.getElementById('bk-lang').value,
        author: document.getElementById('bk-author').value.trim(),
        memorablePlot: document.getElementById('bk-plot').value.trim(),
        recommendReason: document.getElementById('bk-reason').value.trim()
      };
      if (!book.title || !book.author) return;

      if (editId) {
        const idx = state.prep.books.findIndex(b => b.id === editId);
        if (idx >= 0) state.prep.books[idx] = book;
      } else {
        state.prep.books.push(book);
      }

      saveState();
      renderBooks();
      closeModal('book-modal');
      showToast(editId ? '已更新好書分享卡！' : '📖 已新增好書分享卡！');
    });
  }

  // =========================================================================
  // 9. Tab 6 — Practice Simulator (Randomizer, Mock Timer, Web Audio, Recorder)
  // =========================================================================

  function pickRandomFromList(list, lastId) {
    if (!list.length) return null;
    if (list.length === 1) return list[0];
    const pool = list.filter(item => item.id !== lastId);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function drawRandomQuestions() {
    const all = seedData.questions.questions || [];
    const zhList = all.filter(q => q.lang === 'zh');
    const enList = all.filter(q => q.lang === 'en');

    const zh = pickRandomFromList(zhList, lastRandomZhId);
    const en = pickRandomFromList(enList, lastRandomEnId);
    if (zh) lastRandomZhId = zh.id;
    if (en) lastRandomEnId = en.id;

    const zhCard = document.getElementById('flip-card-zh');
    const enCard = document.getElementById('flip-card-en');
    const wasFlipped = (zhCard?.classList.contains('is-flipped')) || (enCard?.classList.contains('is-flipped'));

    zhCard?.classList.remove('is-flipped');
    enCard?.classList.remove('is-flipped');

    const applyContent = () => {
      if (zh) {
        document.getElementById('random-zh-cat').textContent = zh.category;
        document.getElementById('random-zh-q').textContent = zh.question;
        document.getElementById('random-zh-framework').innerHTML = (zh.framework || []).map(f => `<li>${escapeHtml(f)}</li>`).join('');
        document.getElementById('random-zh-tip').textContent = zh.tip ? `🌟 ${zh.tip}` : '';
      }
      if (en) {
        document.getElementById('random-en-cat').textContent = en.category;
        document.getElementById('random-en-q').textContent = en.question;
        document.getElementById('random-en-framework').innerHTML = (en.framework || []).map(f => `<li>${escapeHtml(f)}</li>`).join('');
        document.getElementById('random-en-tip').textContent = en.tip ? `🌟 ${en.tip}` : '';
      }
    };

    if (wasFlipped) {
      setTimeout(applyContent, 240);
    } else {
      applyContent();
    }
  }

  // Web Audio gentle chime
  function ensureAudioContext() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    if (!audioCtx) audioCtx = new Ctx();
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playGentleChime() {
    if (!document.getElementById('chk-timer-sound')?.checked) return;
    try {
      const ctx = ensureAudioContext();
      if (!ctx) return;

      const notes = [523.25, 659.25, 783.99]; // C5 -> E5 -> G5 soft major triad chime
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const start = ctx.currentTime + idx * 0.16;

        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.16, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.85);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.9);
      });
    } catch (err) {
      console.warn('Web Audio chime unavailable:', err);
    }
  }

  function updateTimerUI() {
    const digitsEl = document.getElementById('timer-display');
    const barEl = document.getElementById('timer-progress-bar');
    const statusEl = document.getElementById('timer-status-text');
    const startBtn = document.getElementById('btn-timer-start');
    if (!digitsEl) return;

    digitsEl.textContent = formatSecondsMMSS(timerRemainingSec);
    digitsEl.classList.toggle('timer-warning', timerRemainingSec > 0 && timerRemainingSec <= 10);

    const pct = timerTotalSec > 0 ? Math.max(0, Math.min(100, (timerRemainingSec / timerTotalSec) * 100)) : 0;
    barEl.style.width = `${pct}%`;

    if (timerRunning) {
      startBtn.textContent = '⏸ 暫停計時';
      statusEl.textContent = timerRemainingSec <= 10 ? '⏳ 最後 10 秒，準備簡潔收尾！' : '計時進行中，保持自然從容節奏...';
    } else {
      startBtn.textContent = timerRemainingSec === 0 ? '▶ 重新開始' : (timerRemainingSec < timerTotalSec ? '▶ 繼續計時' : '▶ 開始計時');
      if (timerRemainingSec === 0) {
        statusEl.textContent = '🔔 時間到！做得非常好！';
      } else if (timerRemainingSec < timerTotalSec) {
        statusEl.textContent = '已暫停';
      } else {
        statusEl.textContent = '準備好就按開始計時';
      }
    }
  }

  function stopTimerInterval() {
    if (timerIntervalId) {
      clearInterval(timerIntervalId);
      timerIntervalId = null;
    }
    timerRunning = false;
  }

  function setTimerDuration(seconds) {
    stopTimerInterval();
    timerTotalSec = seconds;
    timerRemainingSec = seconds;
    document.querySelectorAll('#timer-mode-group .pill-btn').forEach(btn => {
      btn.classList.toggle('active', Number(btn.dataset.seconds) === seconds);
    });
    updateTimerUI();
  }

  function toggleTimer() {
    ensureAudioContext();
    if (timerRunning) {
      timerRemainingSec = Math.max(0, Math.ceil((timerEndEpoch - Date.now()) / 1000));
      stopTimerInterval();
      updateTimerUI();
      return;
    }

    if (timerRemainingSec <= 0) {
      timerRemainingSec = timerTotalSec;
    }
    timerRunning = true;
    timerEndEpoch = Date.now() + timerRemainingSec * 1000;
    updateTimerUI();

    timerIntervalId = setInterval(() => {
      const left = Math.ceil((timerEndEpoch - Date.now()) / 1000);
      if (left <= 0) {
        timerRemainingSec = 0;
        stopTimerInterval();
        updateTimerUI();
        playGentleChime();
      } else {
        timerRemainingSec = left;
        updateTimerUI();
      }
    }, 200);
  }

  // Voice Recorder via MediaRecorder API
  function detectRecorderFormat() {
    if (typeof MediaRecorder === 'undefined') return { mimeType: '', ext: 'webm' };
    const candidates = [
      { mimeType: 'audio/webm;codecs=opus', ext: 'webm' },
      { mimeType: 'audio/webm', ext: 'webm' },
      { mimeType: 'audio/mp4', ext: 'm4a' },
      { mimeType: 'audio/ogg;codecs=opus', ext: 'ogg' }
    ];
    for (const c of candidates) {
      if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(c.mimeType)) {
        return c;
      }
    }
    return { mimeType: '', ext: 'webm' };
  }

  function renderRecordings() {
    const listEl = document.getElementById('recordings-list');
    if (!listEl) return;
    listEl.innerHTML = '';

    sessionRecordings.forEach((rec, index) => {
      const item = document.createElement('div');
      item.className = 'recording-item';
      item.innerHTML = `
        <div class="recording-item-top">
          <span>🎧 練習錄音 #${sessionRecordings.length - index}（${escapeHtml(rec.durationStr)}）</span>
          <div class="form-actions">
            <a href="${rec.url}" download="${escapeHtml(rec.filename)}" class="btn btn-outline btn-sm">⬇️ 下載</a>
            <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="刪除錄音">✕</button>
          </div>
        </div>
        <audio controls src="${rec.url}"></audio>
      `;

      item.querySelector('.btn-danger-ghost').addEventListener('click', () => {
        URL.revokeObjectURL(rec.url);
        sessionRecordings.splice(index, 1);
        renderRecordings();
      });

      listEl.appendChild(item);
    });
  }

  async function toggleRecording() {
    const btn = document.getElementById('btn-record-toggle');
    const badge = document.getElementById('rec-status-badge');
    const statusText = document.getElementById('rec-status-text');
    const recDurEl = document.getElementById('rec-duration');
    const noteEl = document.getElementById('rec-compatibility-note');

    if (mediaRecorder && mediaRecorder.state === 'recording') {
      mediaRecorder.stop();
      return;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
      noteEl.textContent = '⚠️ 目前瀏覽環境不支援網頁錄音（請確認使用 HTTPS 或 localhost 並允許麥克風權限）。';
      showToast('無法啟動錄音，請檢查瀏覽器安全環境與權限');
      return;
    }

    try {
      activeStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const format = detectRecorderFormat();
      const options = format.mimeType ? { mimeType: format.mimeType } : undefined;
      mediaRecorder = options ? new MediaRecorder(activeStream, options) : new MediaRecorder(activeStream);
      recChunks = [];

      mediaRecorder.ondataavailable = e => {
        if (e.data && e.data.size > 0) {
          recChunks.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        if (recIntervalId) {
          clearInterval(recIntervalId);
          recIntervalId = null;
        }
        const elapsedSec = Math.max(1, Math.round((Date.now() - recStartEpoch) / 1000));
        const blobType = mediaRecorder.mimeType || format.mimeType || 'audio/webm';
        const blob = new Blob(recChunks, { type: blobType });
        const url = URL.createObjectURL(blob);
        const nowStr = new Date().toISOString().slice(11, 19).replace(/:/g, '');

        sessionRecordings.unshift({
          url,
          filename: `go2secondary-practice-${nowStr}.${format.ext}`,
          durationStr: formatSecondsMMSS(elapsedSec)
        });

        if (activeStream) {
          activeStream.getTracks().forEach(t => t.stop());
          activeStream = null;
        }

        btn.textContent = '🎙️ 開始錄音';
        btn.classList.remove('btn-primary');
        btn.classList.add('btn-accent');
        badge.classList.remove('recording');
        statusText.textContent = '已完成錄音';
        recDurEl.textContent = '00:00';
        renderRecordings();
        showToast('🎧 錄音完成，現在可以按播放鍵重聽啦！');
      };

      mediaRecorder.start();
      recStartEpoch = Date.now();
      btn.textContent = '⏹️ 停止錄音';
      btn.classList.remove('btn-accent');
      btn.classList.add('btn-primary');
      badge.classList.add('recording');
      statusText.textContent = '錄音中...';

      recIntervalId = setInterval(() => {
        const sec = Math.floor((Date.now() - recStartEpoch) / 1000);
        recDurEl.textContent = formatSecondsMMSS(sec);
      }, 250);
    } catch (err) {
      console.warn('Microphone access error:', err);
      noteEl.textContent = '⚠️ 未能存取麥克風：請於瀏覽器網址列允許麥克風權限後再試。';
      showToast('請先允許瀏覽器存取麥克風權限');
    }
  }

  function setupPracticeCenter() {
    drawRandomQuestions();

    document.getElementById('btn-draw-random')?.addEventListener('click', drawRandomQuestions);

    ['flip-card-zh', 'flip-card-en'].forEach(id => {
      const card = document.getElementById(id);
      if (!card) return;
      card.addEventListener('click', () => card.classList.toggle('is-flipped'));
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          card.classList.toggle('is-flipped');
        }
      });
    });

    document.querySelectorAll('#timer-mode-group .pill-btn').forEach(btn => {
      btn.addEventListener('click', () => setTimerDuration(Number(btn.dataset.seconds)));
    });
    document.getElementById('btn-timer-start')?.addEventListener('click', toggleTimer);
    document.getElementById('btn-timer-reset')?.addEventListener('click', () => setTimerDuration(timerTotalSec));
    updateTimerUI();

    document.getElementById('btn-record-toggle')?.addEventListener('click', toggleRecording);

    document.getElementById('btn-log-practice-win')?.addEventListener('click', () => {
      state.achievements.unshift({
        id: `ach-${Date.now()}`,
        date: getDateOffsetISO(0),
        tag: '克服緊張完成練習',
        stars: '⭐⭐⭐',
        note: '剛在實戰練習中心完成了中英文抽題與模擬計時練習！'
      });
      saveState();
      renderAchievements();
      showToast('🌟 已把這次練習貼到「成就牆」啦！');
    });
  }

  // =========================================================================
  // 10. Tab 7 — Encouragement Gacha, 4-7-8 Breathing & Achievement Wall
  // =========================================================================

  function getAllQuotes() {
    const base = seedData.encouragements.quotes || [];
    const custom = state.customQuotes || [];
    return [...base, ...custom];
  }

  function triggerConfetti() {
    const layer = document.getElementById('confetti-layer');
    if (!layer) return;
    layer.innerHTML = '';
    const colors = ['#F4A261', '#2D6A4F', '#E76F51', '#74C69D', '#FFD166'];
    for (let i = 0; i < 24; i++) {
      const piece = document.createElement('span');
      piece.className = 'confetti-piece';
      piece.style.left = `${45 + (Math.random() * 14 - 7)}%`;
      piece.style.top = `${45 + (Math.random() * 14 - 7)}%`;
      piece.style.background = colors[i % colors.length];
      piece.style.setProperty('--tx', `${Math.round((Math.random() - 0.5) * 280)}px`);
      piece.style.setProperty('--ty', `${Math.round((Math.random() - 0.65) * 180)}px`);
      layer.appendChild(piece);
    }
    setTimeout(() => { layer.innerHTML = ''; }, 1250);
  }

  function drawEncouragementCard() {
    const quotes = getAllQuotes();
    if (!quotes.length) return;
    const pool = quotes.length > 1 ? quotes.filter(q => q.id !== lastQuoteId) : quotes;
    const picked = pool[Math.floor(Math.random() * pool.length)];
    lastQuoteId = picked.id;

    document.getElementById('gacha-tag').textContent = picked.tag || '愛的打氣';
    document.getElementById('gacha-author').textContent = `來自：${picked.author || '爸爸媽媽'}`;
    document.getElementById('gacha-message').textContent = picked.message;

    const card = document.getElementById('gacha-card-display');
    card.classList.remove('pop-in');
    void card.offsetWidth;
    card.classList.add('pop-in');
    triggerConfetti();
  }

  function renderCustomQuotes() {
    const countEl = document.getElementById('custom-quotes-count');
    const listEl = document.getElementById('custom-quotes-list');
    if (!listEl) return;

    countEl.textContent = String(state.customQuotes.length);
    listEl.innerHTML = '';

    if (state.customQuotes.length === 0) {
      listEl.innerHTML = '<p class="helper-text">暫未新增自訂卡片，爸媽可以隨時寫張新打氣卡給小朋友抽！</p>';
      return;
    }

    state.customQuotes.forEach((q, idx) => {
      const row = document.createElement('div');
      row.className = 'custom-quote-item';
      row.innerHTML = `
        <div>
          <strong>${escapeHtml(q.author)}</strong> · <span class="badge badge-amber">${escapeHtml(q.tag || '加油')}</span>
          <div style="margin-top:4px;">${escapeHtml(q.message)}</div>
        </div>
        <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="刪除打氣卡">✕</button>
      `;
      row.querySelector('.btn-danger-ghost').addEventListener('click', () => {
        state.customQuotes.splice(idx, 1);
        saveState();
        renderCustomQuotes();
      });
      listEl.appendChild(row);
    });
  }

  // 4-7-8 Breathing State Machine
  function clearBreathingTimers() {
    breathTimeoutIds.forEach(id => clearTimeout(id));
    breathTimeoutIds = [];
    if (breathCountdownId) {
      clearInterval(breathCountdownId);
      breathCountdownId = null;
    }
  }

  function stopBreathing() {
    breathRunning = false;
    clearBreathingTimers();
    const circle = document.getElementById('breath-circle');
    const phaseEl = document.getElementById('breath-phase-label');
    const countEl = document.getElementById('breath-countdown');
    const btn = document.getElementById('btn-breath-toggle');
    if (circle) circle.className = 'breath-circle';
    if (phaseEl) phaseEl.textContent = '準備開始';
    if (countEl) countEl.textContent = '4-7-8';
    if (btn) btn.textContent = '🌬️ 開始深呼吸引導';
  }

  function runBreathPhase(label, seconds, className) {
    const circle = document.getElementById('breath-circle');
    const phaseEl = document.getElementById('breath-phase-label');
    const countEl = document.getElementById('breath-countdown');
    if (!circle || !phaseEl || !countEl) return;

    circle.className = `breath-circle ${className}`;
    phaseEl.textContent = label;
    let left = seconds;
    countEl.textContent = `${left}s`;

    if (breathCountdownId) clearInterval(breathCountdownId);
    breathCountdownId = setInterval(() => {
      left -= 1;
      if (left > 0) {
        countEl.textContent = `${left}s`;
      }
    }, 1000);
  }

  function runBreathCycle() {
    if (!breathRunning) return;
    clearBreathingTimers();

    runBreathPhase('慢慢用鼻吸氣', 4, 'phase-inhale');

    breathTimeoutIds.push(setTimeout(() => {
      if (!breathRunning) return;
      runBreathPhase('輕輕閉氣', 7, 'phase-hold');
    }, 4000));

    breathTimeoutIds.push(setTimeout(() => {
      if (!breathRunning) return;
      runBreathPhase('用口緩緩呼氣', 8, 'phase-exhale');
    }, 11000));

    breathTimeoutIds.push(setTimeout(() => {
      if (!breathRunning) return;
      breathCycles += 1;
      document.getElementById('breath-cycle-count').textContent = `已完成 ${breathCycles} 個循環`;
      runBreathCycle();
    }, 19000));
  }

  function renderRelaxTips() {
    const container = document.getElementById('relax-tips-list');
    if (!container) return;
    container.innerHTML = (seedData.encouragements.relaxTips || []).map(t => `
      <div class="relax-tip-card">
        <h4>🌿 ${escapeHtml(t.title)}</h4>
        <p>${escapeHtml(t.detail)}</p>
      </div>
    `).join('');
  }

  function renderAchievements() {
    const wall = document.getElementById('achievements-wall');
    const badge = document.getElementById('achievements-count-badge');
    if (!wall) return;

    badge.textContent = `已累積 ${state.achievements.length} 個進步`;
    wall.innerHTML = '';

    if (state.achievements.length === 0) {
      wall.innerHTML = '<div class="empty-state">尚未記錄成就，每次練習完就在上面記下一個小進步吧！</div>';
      return;
    }

    state.achievements.forEach((ach, idx) => {
      const card = document.createElement('article');
      card.className = 'achievement-item';
      card.innerHTML = `
        <div class="achievement-top">
          <span class="badge badge-mint">${escapeHtml(ach.tag)}</span>
          <span class="achievement-date">${escapeHtml(ach.date)}</span>
        </div>
        <p class="achievement-note">${escapeHtml(ach.note)}</p>
        <div class="achievement-bottom">
          <span>${escapeHtml(ach.stars || '⭐⭐⭐')}</span>
          <button type="button" class="btn btn-danger-ghost btn-sm" aria-label="刪除紀錄">刪除</button>
        </div>
      `;
      card.querySelector('.btn-danger-ghost').addEventListener('click', () => {
        state.achievements.splice(idx, 1);
        saveState();
        renderAchievements();
      });
      wall.appendChild(card);
    });
  }

  function setupRelaxZone() {
    document.getElementById('btn-draw-gacha')?.addEventListener('click', drawEncouragementCard);

    const quoteForm = document.getElementById('add-quote-form');
    document.getElementById('btn-toggle-add-quote')?.addEventListener('click', () => {
      quoteForm.classList.toggle('hidden');
    });
    document.getElementById('btn-cancel-quote')?.addEventListener('click', () => {
      quoteForm.classList.add('hidden');
    });

    quoteForm?.addEventListener('submit', e => {
      e.preventDefault();
      const author = document.getElementById('quote-author').value.trim();
      const tag = document.getElementById('quote-tag').value.trim() || '爸媽的話';
      const message = document.getElementById('quote-message').value.trim();
      if (!author || !message) return;

      const newQuote = { id: `enc-custom-${Date.now()}`, author, tag, message };
      state.customQuotes.unshift(newQuote);
      saveState();
      renderCustomQuotes();
      quoteForm.reset();
      quoteForm.classList.add('hidden');

      document.getElementById('gacha-tag').textContent = newQuote.tag;
      document.getElementById('gacha-author').textContent = `來自：${newQuote.author}`;
      document.getElementById('gacha-message').textContent = newQuote.message;
      triggerConfetti();
      showToast('💛 父母打氣卡已放入扭蛋機！');
    });

    document.getElementById('btn-breath-toggle')?.addEventListener('click', () => {
      if (breathRunning) {
        stopBreathing();
      } else {
        breathRunning = true;
        document.getElementById('btn-breath-toggle').textContent = '⏹️ 停止呼吸引導';
        runBreathCycle();
      }
    });

    const achDateInput = document.getElementById('ach-date');
    if (achDateInput) achDateInput.value = getDateOffsetISO(0);

    document.getElementById('achievement-form')?.addEventListener('submit', e => {
      e.preventDefault();
      const date = document.getElementById('ach-date').value || getDateOffsetISO(0);
      const tag = document.getElementById('ach-tag').value;
      const stars = document.getElementById('ach-stars').value;
      const note = document.getElementById('ach-note').value.trim();
      if (!note) return;

      state.achievements.unshift({
        id: `ach-${Date.now()}`,
        date,
        tag,
        stars,
        note
      });
      document.getElementById('ach-note').value = '';
      saveState();
      renderAchievements();
      showToast('🏆 已貼上進步成就牆！');
    });
  }

  // =========================================================================
  // 11. Export / Import JSON Backup & Reset
  // =========================================================================

  function setupBackupFooter() {
    document.getElementById('btn-export-data')?.addEventListener('click', () => {
      const payload = {
        app: 'go2secondary',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: state
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `go2secondary-backup-${getDateOffsetISO(0)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast('📤 已匯出 JSON 備份檔案！');
    });

    const fileInput = document.getElementById('import-file-input');
    document.getElementById('btn-import-data')?.addEventListener('click', () => {
      fileInput?.click();
    });

    fileInput?.addEventListener('change', async e => {
      const file = e.target.files?.[0];
      if (!file) return;
      try {
        const text = await file.text();
        const parsed = JSON.parse(text);
        if (!parsed || parsed.app !== 'go2secondary' || !parsed.data) {
          throw new Error('Invalid backup format');
        }
        if (!confirm('確定要匯入這個備份檔案嗎？目前瀏覽器內的個人編輯將會被備份內容覆蓋。')) {
          fileInput.value = '';
          return;
        }
        state = mergeWithDefaults(parsed.data, createDefaultState(seedData));
        saveState();
        renderAllViews();
        showToast('📥 成功還原備份資料！');
      } catch (err) {
        console.error('Import error:', err);
        showToast('匯入失敗：請確認選擇的是有效的 go2secondary 備份 .json 檔案。');
      } finally {
        fileInput.value = '';
      }
    });

    document.getElementById('btn-reset-all-data')?.addEventListener('click', () => {
      if (!confirm('確定要重設本機所有資料回到初始預設狀態嗎？建議先匯出備份！')) return;
      localStorage.removeItem(STORAGE_KEY);
      state = createDefaultState(seedData);
      saveState();
      renderAllViews();
      showToast('🔄 已重設本機資料至初始狀態');
    });
  }

  // =========================================================================
  // 12. Master Render & Bootstrap
  // =========================================================================

  function renderAllViews() {
    updateGreetingHeader();
    updateSidebarSummary();
    renderCountdown();
    renderMilestones();
    renderChecklist();
    renderQuestionBank();
    renderIntroEditor();
    renderHighlights();
    renderSchools();
    renderDailyNewsSection();
    renderFormulaAndTopics();
    renderBooks();
    renderCustomQuotes();
    renderRelaxTips();
    renderAchievements();
  }

  function setupGlobalEvents() {
    document.querySelectorAll('.nav-btn[data-tab]').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.querySelectorAll('[data-close-modal]').forEach(btn => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-overlay').forEach(overlay => {
      overlay.addEventListener('click', e => {
        if (e.target === overlay && overlay.id !== 'pin-overlay') {
          overlay.classList.add('hidden');
        }
      });
    });

    document.getElementById('btn-dismiss-offline')?.addEventListener('click', () => {
      document.getElementById('offline-fallback-banner')?.classList.add('hidden');
    });
  }

  document.addEventListener('DOMContentLoaded', async () => {
    await loadInitialData();
    setupGlobalEvents();
    setupPinAndSettings();
    setupDashboard();
    setupQuestionBank();
    setupProfileHub();
    setupSchools();
    setupPrep();
    setupPracticeCenter();
    setupRelaxZone();
    setupBackupFooter();
    renderAllViews();

    if (state.settings.pinEnabled) {
      showPinOverlay();
    }
  });
})();
