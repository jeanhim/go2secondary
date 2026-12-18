/* ==========================================================================
   Tab 5 — Built-in Fallback Daily News Dataset (Agent 05)
   Used ONLY when ./data/daily-news.json cannot be fetched (e.g., offline mode)
   ========================================================================== */

export const FALLBACK_DAILY_NEWS = {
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
            summary: '行政長官李家超會見來港出席第 28 屆國家及地區奧委會協會全體代表大會的國際奧委會主席考文垂，這項雲集世界各地體育領袖的大型體壇會議首度在港舉辦。特區政府強調將善用啟德體育園新場館及「M」品牌計劃推動「體育＋盛事」經濟，並持續加強青少年運動員培訓及校園全民運動風氣，展現香港作為亞洲國際體育交流平台的新活力。',
            interviewAngle: '結合香港最新國際體育盛事、啟德體育園基建及體育精神，非常適合連結自身運動與團隊經歷作答。',
            sampleQuestions: [
              '香港首次主辦大型國際奧委會協會會議並推動「體育＋盛事」，對香港和青少年有什麼好處？',
              'Which sport do you enjoy most, and what values has it taught you?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '香港首次主辦大型國際奧委會協會會議並推動「體育＋盛事」，對香港和青少年有什麼好處？',
                strategy: '作答步驟：1. 從城市角度說明如何吸引國際交流與旅遊活力；2. 從青少年角度談啟發運動熱情、觀摩世界級競技與堅毅精神；3. 提醒大型賽事同時兼顧社區運動場地配合。',
                sampleAnswer: '我覺得香港首次主辦這個國際體育會議並推動「體育＋盛事」，是一舉兩得的好事。對香港來說，既可向全世界展示啟德體育園等先進設施，帶動旅遊和經濟活力；對青少年而言，有機會在自己城市欣賞世界級比賽與體育論壇，能激勵我們更重視日常體能鍛煉，並從運動員身上學會遵守規則、面對輸贏和團結合作。'
              },
              {
                lang: 'en',
                question: 'Which sport do you enjoy most, and what values has it taught you?',
                strategy: 'Approach: 1. Name one sport you truly enjoy (such as badminton, swimming, or running); 2. Share one personal challenge you overcame; 3. Name clear values like teamwork, fairness, and perseverance.',
                sampleAnswer: 'My favourite sport is badminton because it is fast, exciting, and helps me stay healthy after studying. Last year I often lost close matches when I felt nervous, yet practising footwork with my school teammates every week taught me patience and teamwork. Through sport, I learned to respect opponents, shake hands warmly win or lose, and never give up too quickly.'
              }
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
            summary: '環保署於 2026 年 11 月底提前達成全港 223 個公共屋邨共設逾 1,400 個智能廚餘回收桶的「一座一桶」目標，讓居民落樓即可參與回收並透過「綠綠賞」電子積分計劃換領日用品。連同「綠在區區」網絡擴展，香港整體每日廚餘收集量由 2021 年約 130 公噸增至 2026 年上半年約 400 公噸，成功將大量剩餘食物轉化為電力或堆肥資源，減輕堆填區負荷。',
            interviewAngle: '香港最新減廢與智慧環保里程碑，考官常看重小六同學能否提出從源頭「惜食減廢」的做法。',
            sampleQuestions: [
              '政府在屋邨增設智能廚餘機後，為什麼我們仍然要先從源頭「減少浪費食物」做起？',
              'How can families and students use smart recycling facilities like GREEN$ to help Hong Kong?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '政府在屋邨增設智能廚餘機後，為什麼我們仍然要先從源頭「減少浪費食物」做起？',
                strategy: '作答步驟：1. 先肯定智能廚餘機方便轉廢為能的好處；2. 指出生產、運輸與處理廚餘本身仍消耗大量電力和食水；3. 舉出小學生具體惜食習慣（點餐量力而為、飯盒吃光）。',
                sampleAnswer: '雖然屋邨智能廚餘機可以把剩飯變成電力和肥料，但減少浪費始終要從源頭開始。因為種植蔬菜、飼養牲畜、煮食以至運送廚餘去回收廠，每一步都要耗費食水和能源。因此，我日常吃午飯和出外用膳都會按自己食量點餐，做到「光盤不剩飯」，同時鼓勵家人有需要時再善用廚餘機回收果皮菜葉，雙管齊下才最環保。'
              },
              {
                lang: 'en',
                question: 'How can families and students use smart recycling facilities like GREEN$ to help Hong Kong?',
                strategy: 'Approach: 1. Describe sorting food waste or clean plastics at home; 2. Explain how scanning rewards motivates younger children and families; 3. Add why cutting waste first still comes first.',
                sampleAnswer: 'Families can keep a small covered container in the kitchen for fruit peels and food scraps, then bring them cleanly to estate smart bins after dinner. Collecting GREEN$ points also turns recycling into a fun family habit, especially when students help grandparents scan the app. Most importantly, combining smart recycling with finishing every meal helps protect Hong Kong’s landfills.'
              }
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
            summary: '教育局局長蔡若蓮於立法會回應質詢時強調，政府不會採取「一刀切」方式禁止全港中小學攜帶手機，指出「禁用不等於自動學會善用」，政策重心應是按校本需要訂立管理原則，並全面提升學生使用智能設備及人工智能的資訊素養。同時，特區政府亦著手審視逾 600 條現行法例，研究在保護未成年兒童與防範 AI 誤用方面加強制度把關。',
            interviewAngle: '直資及官津中學高頻辯論／立場題：「一刀切禁止」vs「培養自律與數碼素養」正反論點清晰。',
            sampleQuestions: [
              '你同意學校不應「一刀切」禁帶手機，而應教導學生自律善用嗎？請說出正反意見。',
              'Why is digital literacy more important than simply banning smartphones for teenagers?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '你同意學校不應「一刀切」禁帶手機，而應教導學生自律善用嗎？請說出正反意見。',
                strategy: '作答步驟：1. 提出一正（留給放學聯絡家長及教導自制力）與一反（上課容易分心或產生比較與私隱風險）；2. 表達「指導自律＋清楚校規」的平衡立場；3. 舉出自己管好手機的做法。',
                sampleAnswer: '我認為不「一刀切」禁用、改為教導自律配合校規會更恰當。支持不完全禁止的理由，是同學放學往返需要聯絡家人，也能在老師指引下學會尊重場合收好電話；不過反對或擔心的一方亦有道理，若學生缺乏自制力，手機通知和短片確實容易影響課堂專心。因此我覺得應該像學校目前做法一樣，上課期間規定關機放進書包，只在放學後合理使用。'
              },
              {
                lang: 'en',
                question: 'Why is digital literacy more important than simply banning smartphones for teenagers?',
                strategy: 'Approach: 1. Explain a blanket ban cannot teach self-control forever; 2. Highlight spotting fake news, protecting privacy, and focusing in class; 3. Mention one personal habit you practise.',
                sampleAnswer: 'Simply banning smartphones only hides the problem during school hours, whereas digital literacy prepares students to use technology wisely for life. Teenagers need guidance on how to check reliable sources, protect personal photos, and avoid endless scrolling before sleep. At home, keeping my phone away from my desk while doing homework helps me stay calm and focused.'
              }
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
            summary: '2026 年 12 月 1 日於福建廈門舉行的聯合國教科文組織非遺政府間委員會第 21 屆常會上，中國申報的「中餐——中國人關於食物烹飪及享用的知識和實踐」歷經 18 年努力成功列入人類非物質文化遺產代表作名錄，使中國世界非遺項目增至 46 項。評審肯定中餐融合順應四時節氣、多元地方菜系技藝（包括粵菜烹飪）以及尊老愛幼、闔家團圓共餐的生活智慧。',
            interviewAngle: '新鮮出爐的文化熱題！從日常飲食切入「非遺保護、敬老禮儀與中華文化走向世界」。',
            sampleQuestions: [
              '「中餐」不只講求味道，更包含什麼傳統智慧與家庭文化，值得列入世界非遺？',
              'If you could introduce one traditional Chinese or Cantonese dish to foreign friends, what would you choose?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '「中餐」不只講求味道，更包含什麼傳統智慧與家庭文化，值得列入世界非遺？',
                strategy: '作答步驟：1. 指出「順應時節與珍惜食材」的生活智慧（如冬至喝湯、不浪費邊角料）；2. 談餐桌上的孝敬長輩與團圓分享禮儀；3. 舉香港日常飲茶或家常菜例子。',
                sampleAnswer: '中餐能夠成為世界非遺，是因為它既講求技藝，也藏著滿滿人情味和生活智慧。一方面，傳統中菜講究按照春夏秋冬挑選當造食材，例如秋天潤肺、冬天煲熱湯暖胃，展現尊重自然的健康觀念；另一方面，我們跟家人圍在圓桌吃飯，總是先讓長輩起筷或夾菜給公公婆婆，把感恩與團聚的情感代代相傳下去。'
              },
              {
                lang: 'en',
                question: 'If you could introduce one traditional Chinese or Cantonese dish to foreign friends, what would you choose?',
                strategy: 'Approach: 1. Name one concrete Hong Kong or Cantonese dish (like steamed dim sum or lotus root soup); 2. Describe its flavour and fresh ingredients simply; 3. Mention the warm tradition of sharing around one table.',
                sampleAnswer: 'I would introduce traditional Cantonese dim sum, especially steamed shrimp dumplings known as har gow, because they show both delicate cooking skills and warm family culture. Chefs fold the thin wrapper carefully around fresh shrimp so it tastes light and natural. More importantly, eating dim sum together with tea teaches everyone to slow down, pour tea for elders first, and share happy stories.'
              }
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
            summary: '第十屆大灣區青少年體育文化嘉年華於 2026 年 12 月初在深圳鹽田生物圈三號碳中和園區舉行，吸引逾 6,000 名粵港澳青少年同場互動。活動把攀岩、匹克球等新興運動與 AI 體育科技體驗、低碳環保科普及「長幼懷舊運動」結合，並邀請奧運冠軍與少年代表共同發出體育倡議，鼓勵三地青年透過健康運動建立深厚友誼與環保意識。',
            interviewAngle: '融合大灣區青少年交流、體育強身、碳中和園區與長幼同樂，內容豐富又極貼合小六生。',
            sampleQuestions: [
              '透過體育嘉年華讓粵港澳三地青少年同場切磋並體驗環保科技，有什麼特別意義？',
              'What can young people from Hong Kong and the Greater Bay Area learn from each other through sports?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '透過體育嘉年華讓粵港澳三地青少年同場切磋並體驗環保科技，有什麼特別意義？',
                strategy: '作答步驟：1. 說明運動比賽是跨城市破冰與培養互信的橋樑；2. 點出加入碳中和科普與長幼同樂的創意價值；3. 分享自己期望參與這類交流活動的原因。',
                sampleAnswer: '我覺得這類結合運動、環保與科技的嘉年華非常有心思，因為同學只要一起上場比賽或組隊遊戲，很容易就能打破陌生感，在互相加油之中交到來自不同城市的朋友。同時，把活動設在碳中和園區，也能讓大家邊流汗邊認識節能知識和尊重長輩的傳統遊戲，是真正把品德、健康和環保放進同一堂生動課堂裡。'
              },
              {
                lang: 'en',
                question: 'What can young people from Hong Kong and the Greater Bay Area learn from each other through sports?',
                strategy: 'Approach: 1. Highlight communication and teamwork across cities; 2. Mention exchanging training skills and positive sportsmanship; 3. Add building lasting friendships.',
                sampleAnswer: 'Through friendly matches and sports camps across the Greater Bay Area, students can practise clear communication and build mutual trust without worrying about unfamiliar accents. We can share different training methods, pick up new skills from strong teammates, and cheer for each other when a match gets tough. Most wonderfully, sport creates honest friendships that continue long after the game finishes.'
              }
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
            summary: '中國商飛在 2026 年 12 月初舉行的中國國際航空航天博覽會期間簽署合共 250 架國產 C919 及 C909 客機新訂單，當中專為高海拔機場起降研發的 C919 高原型客機首次從上海展開試飛里程並獲多家航空公司訂購，展現我國在大型民航客機與支線客機上的自主研發實力。新聞亦提到工程團隊須克服高原氣壓低、天氣多變等嚴峻挑戰。',
            interviewAngle: '國產大飛機 C919 已成為香港市民熟悉的大灣區與內地航線主角，可連結工程夢想與自主創新精神。',
            sampleQuestions: [
              '國產客機 C919 獲得大量訂單並發展出適合高海拔起降的高原型號，背後需要什麼科研精神？',
              'What inspires you most about the development of home-grown passenger aircraft like the C919?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '國產客機 C919 獲得大量訂單並發展出適合高海拔起降的高原型號，背後需要什麼科研精神？',
                strategy: '作答步驟：1. 點出航空研發安全標準極高，需要無數次耐心測試與精準計算；2. 說明團隊為克服高原稀薄空氣環境不斷改良引擎與材料的毅力；3. 連結自己遇難題不放棄的態度。',
                sampleAnswer: '一架客機載著幾百名乘客，尤其高原型號還要應付稀薄空氣與強風，容不得半點馬虎，所以背後最令人敬佩的是「精益求精」和「堅持測試到底」的科學精神。工程師要花十多年時間反覆計算風洞數據、改良機翼和安全性，才能讓飛機安全飛上高原藍天。這提醒我做科學實驗或溫習數學時，遇到困難不能怕麻煩，把基礎打穩才能走得更遠。'
              },
              {
                lang: 'en',
                question: 'What inspires you most about the development of home-grown passenger aircraft like the C919?',
                strategy: 'Approach: 1. Mention the years of teamwork and safety testing behind large aircraft; 2. Connect special plateau jets to helping distant mountain communities travel; 3. State what students can learn about perseverance.',
                sampleAnswer: 'What inspires me most about the C919 project, especially its new high-altitude model, is the quiet perseverance of thousands of engineers working together over many years. Designing an aircraft that lands safely in thin mountain air demands strict safety checks and honest problem-solving. It shows young students that big scientific dreams only come true step by step through patient learning and teamwork.'
              }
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
            summary: '繼澳洲推行未成年人社媒禁令後，英國最新宣布將於 2027 年 5 月起禁止 16 歲以下青少年使用主流社交媒體，規定科技平台必須承擔年齡審查責任，以減低網絡欺凌、睡前沉迷及心理健康風險。不過，近期美國大學研究追蹤澳洲實施情況後指出部分青少年仍會設法繞過限制，引發全球對「嚴格封禁還是教育疏導」的深入討論。',
            interviewAngle: '2026 年底全球最火熱的青少年教育辯題，結合「英國立法」與「實際執行難度」思考更具深度。',
            sampleQuestions: [
              '澳洲和英國先後立法限制 16 歲以下人士使用社交媒體，但研究發現仍有不少人繞過限制，你認為香港應該立法禁止還是加強教育？',
              'Do you agree with banning social media for children under 16? Why or why not?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '澳洲和英國先後立法限制 16 歲以下人士使用社交媒體，但研究發現仍有不少人繞過限制，你認為香港應該立法禁止還是加強教育？',
                strategy: '作答步驟：1. 肯定立法對保護未成年人與要求平台減低成癮設計的作用；2. 點出單靠禁止難以防止偷用假帳號或轉向隱密網站；3. 主張「平台安全規管＋家校數碼素養教育」雙軌並行。',
                sampleAnswer: '我認為只靠完全禁止並不足夠，香港應該把「要求平台嚴格護童」與「加強學生數碼素養教育」配合起來。雖然英國立法能明確提醒社會保護青少年免受演算法影響，但正如研究發現，如果學生自己不明白原因，還是可能找方法繞過年齡檢查。因此由學校與父母從小教會我們保護私隱、安排健康興趣代替無限滑手機，效果才最長遠。'
              },
              {
                lang: 'en',
                question: 'Do you agree with banning social media for children under 16? Why or why not?',
                strategy: 'Approach: 1. State a balanced view clearly; 2. Give one strong reason supporting age limits (better sleep, less cyberbullying) and one concern (teens may use workarounds); 3. Conclude with teaching safe habits.',
                sampleAnswer: 'I partly agree with strict age limits on social media for young teenagers, though education matters just as much. Age restrictions can reduce late-night screen time, unfair comparison, and cyberbullying while children are still growing. However, some teenagers easily work around rules if nobody guides them. Combining platform safety checks with parents setting clear offline hobbies works best.'
              }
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
            summary: '美國太空總署於 2026 年 12 月初公布同年 8 月升空的「羅曼太空望遠鏡」首批 7 張宇宙深空影像，其超廣角全景視野比著名的哈勃太空望遠鏡大逾 100 倍，有助科學家深入探測遙遠星系、暗物質分布與系外行星。為了推動公眾與青年參與科學，太空總署更同步開放網站邀請全球民眾免費申請「認領」照片中的一個像素並獲得紀念電子證書。',
            interviewAngle: '結合天文科普與公民科學參與！考官喜歡看到學生對宇宙奧秘的好奇心與科學探究熱誠。',
            sampleQuestions: [
              'NASA 公開全新太空望遠鏡照片並讓全球小朋友免費「認領像素」，你認為這對普及科學教育有什麼作用？',
              'If you could explore one mystery in outer space, what would you like scientists to discover next?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: 'NASA 公開全新太空望遠鏡照片並讓全球小朋友免費「認領像素」，你認為這對普及科學教育有什麼作用？',
                strategy: '作答步驟：1. 指出活動把遙遠艱深的天文研究變成個人有份參與的驚喜體驗；2. 說明認領一個像素如何激發好奇心、培養「科學屬於全人類」的視野；3. 分享自己想了解哪方面太空知識。',
                sampleAnswer: '我覺得讓小朋友免費「認領像素」是一個極富創意又溫暖的科普點子，因為這拉近了孩子與遙遠宇宙的距離。原本看似離生活很遠的太空望遠鏡研究，因為這張專屬證書而令每位參加者產生歸屬感和好奇心，進而想多翻書了解銀河和系外行星是怎樣形成。很多偉大科學家的夢想，正是從一個小時候的驚奇瞬間開始的！'
              },
              {
                lang: 'en',
                question: 'If you could explore one mystery in outer space, what would you like scientists to discover next?',
                strategy: 'Approach: 1. Pick one exciting space topic (such as habitable exoplanets or black holes); 2. Explain briefly why it fascinates you; 3. Connect studying space to caring better for Earth.',
                sampleAnswer: 'I would love scientists using new space telescopes to discover whether any distant exoplanets have clean water and safe air suitable for life. Studying faraway worlds sparks endless curiosity in young learners like me about how our universe formed. Even more, seeing how rare and fragile habitable planets seem reminds us to treasure and protect our own Earth right here today.'
              }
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
            summary: '世界氣象組織於 2026 年 12 月 3 日發布最新全球氣候通報指，2026/2027 年出現的厄爾尼諾現象將成為 1950 年有現代氣象儀器紀錄以來最強的一次，預料於 12 月至翌年 1 月達到峰值，持續推高全球氣溫並加劇旱災與特大暴雨。報告警告這波極端天氣可能影響各地農作物收成，令全球額外約 4,900 萬人面臨糧食安全壓力，各地正加緊提早發出防災預警。',
            interviewAngle: '最即時的全球氣候危機新聞，把「氣候變化、節約能源與珍惜糧食」三大升中主題一次串連。',
            sampleQuestions: [
              '厄爾尼諾加劇全球極端天氣並影響糧食供應，我們在香港日常生活中可以怎樣減少碳排放與惜食？',
              'How does extreme weather around the world affect food supply and our daily lives?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '厄爾尼諾加劇全球極端天氣並影響糧食供應，我們在香港日常生活中可以怎樣減少碳排放與惜食？',
                strategy: '作答步驟：1. 解釋氣候升溫導致農田失收，所以浪費食物其實同時浪費背後的耕地與能源；2. 提出 2 至 3 項學生做得到的行動（調高冷氣溫度、乘搭公共交通、點餐吃清光）；3. 呼籲帶動家人同行。',
                sampleAnswer: '看到這則氣象警報後，我明白就算我們身在香港，日常生活中的節能與惜食行動也和地球緊緊相連。首先在吃飯時，我會堅持吃多少點多少，絕不隨便倒掉剩菜，因為全球正面對極端天氣帶來的糧食壓力；其次在家居用電上，我會提醒家人將冷氣維持在攝氏 25.5 度、善用自然通風並盡量坐港鐵或巴士出行，用微小卻持續的習慣一同減低碳排放。'
              },
              {
                lang: 'en',
                question: 'How does extreme weather around the world affect food supply and our daily lives?',
                strategy: 'Approach: 1. Link droughts or heavy floods directly to damaged farms and higher food prices; 2. Mention heatwaves and stronger typhoons affecting students in Hong Kong; 3. Suggest one green habit.',
                sampleAnswer: 'Extreme weather such as severe droughts and sudden floods damages crops around the world, which lowers harvests and raises food prices even in supermarkets here in Hong Kong. Stronger heatwaves and rainstorms can also disrupt outdoor school activities and daily transport. That is why every student should save electricity, value clean water, and never waste food on their plate.'
              }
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
            summary: '世界人工智能大會（WAIC UP! Hong Kong）於 2026 年 12 月 10 至 11 日在香港科學園舉行，並聯合聯合國開發計劃署舉辦專題議程，探討如何收窄不同地區的 AI 發展差距、應對網絡安全風險及推動多方共治。活動獲香港數字政策辦公室及香港人工智能研發院等機構支持，強調必須在可控安全測試護欄內釋放 AI 對教育、醫療與城市服務的潛力。',
            interviewAngle: '新鮮熱辣的香港科技盛事！正好從小六生角度探討「為何發展強大 AI 同時必須建立安全護欄」。',
            sampleQuestions: [
              '世界人工智能大會來到香港科學園討論「AI 安全共治」，為什麼科技愈先進愈需要安全規則？',
              'Why do governments and international organisations need to set safety rules for artificial intelligence?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '世界人工智能大會來到香港科學園討論「AI 安全共治」，為什麼科技愈先進愈需要安全規則？',
                strategy: '作答步驟：1. 用「跑車必須配好煞車系統」作生活比喻，說明能力愈強責任與風險愈大；2. 點出跨國共治有助防範深偽詐騙、私隱外洩與科技鴻溝；3. 表達小學生安全使用 AI 的決心。',
                sampleAnswer: '科技愈強大就愈需要安全規則，就像馬力極高的跑車必須配備最可靠的煞車和交通法例一樣。隨著人工智能幫忙處理大量資料和生成逼真影像，如果缺乏安全護欄，不但容易洩露個人私隱或被人拿去製造假消息詐騙，更會拉闊不同地方的發展鴻溝。這就是為什麼各國專家要來香港共同訂立清楚規則，讓 AI 在安全軌道上安心為人類服務。'
              },
              {
                lang: 'en',
                question: 'Why do governments and international organisations need to set safety rules for artificial intelligence?',
                strategy: 'Approach: 1. Point out AI is used across borders everywhere; 2. Explain safety guardrails stop fake videos, privacy leaks, and unfair decisions; 3. Add global cooperation builds public trust.',
                sampleAnswer: 'Governments and international groups need clear AI safety rules because artificial intelligence crosses every border online. Just like traffic lights protect drivers and pedestrians, shared rules stop harmful scams, protect private information, and make sure powerful systems remain fair and honest. When countries work together responsibly, young learners like us can explore AI tools with confidence.'
              }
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
            summary: '政務司司長陳國基在 2026 年 12 月 4 日主持「AI 城市大腦系統」工作組首次會議，統籌特區政府各政策局與部門攜手合作，研究運用人工智能及實時數據整合城市交通調度、暴雨防災預警與社區公共設施維修需要。當局期望這套智慧中樞能令城市治理更精準迅速，改善市民出行的流暢度及面對極端天氣時的應急安全水平。',
            interviewAngle: '將「智慧城市」與最新「AI 城市大腦」政策結合！面試常問「你想用 AI 改善香港哪一個城市問題」。',
            sampleQuestions: [
              '政府構建「AI 城市大腦系統」，你最希望它先幫香港解決交通、環保還是哪項日常生活難題？',
              'How can artificial intelligence help make public services in a busy city like Hong Kong faster and safer?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '政府構建「AI 城市大腦系統」，你最希望它先幫香港解決交通、環保還是哪項日常生活難題？',
                strategy: '作答步驟：1. 聚焦挑選 1 個自己觀察最深的生活痛點（例如上學繁忙時間交通燈擠塞，或斜坡及暴雨安全預警）；2. 具體設想 AI 如何分析數據作出改善；3. 提醒保留關愛長者的人性化設計。',
                sampleAnswer: '我最希望「AI 城市大腦」優先幫忙改善上學和上班繁忙時間的交通管理與道路安全。因為香港地少人多，只要早上一條隧道塞車，許多同學坐校巴便會遲到；如果 AI 能按實時車流自動微調交通燈秒數，並提早預測暴雨積水路段提醒駕駛者繞道，一定可以大大節省大家的時間與保障行人安全。當然，所有智能服務也應顧及不熟悉電子操作的長者需要。'
              },
              {
                lang: 'en',
                question: 'How can artificial intelligence help make public services in a busy city like Hong Kong faster and safer?',
                strategy: 'Approach: 1. Give one clear urban example (traffic lights or weather flood alerts); 2. Explain how instant data analysis saves human responders time; 3. Mention protecting citizen data and system backups.',
                sampleAnswer: 'In a crowded city like Hong Kong, AI can link data across departments so emergency teams spot traffic jams, broken street lights, or heavy rain flood risks within seconds. Smarter traffic signal timing helps school buses arrive smoothly, while early weather alerts protect residents during typhoons. Of course, strong cybersecurity and reliable human backups are essential to keep city services trustworthy.'
              }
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
            summary: '國家教育部於 2026 年 11 月底正式印發《中小學生人工智能素養框架（2026年版）》，鮮明提出「人機協同中的人類主導」核心理念，並制定涵蓋價值觀、知識、技能與思維四大維度共 12 項具體培養指標。框架亦按年級設計遞進方向，小學側重好奇心啟蒙與安全感知，初中著重原理理解與創意解決問題，力求防範學生依賴或濫用 AI 工具。',
            interviewAngle: '極具思考深度的全國教育新聞：為什麼小學生學 AI 的核心是「人類主導」與價值觀？',
            sampleQuestions: [
              '為什麼國家指引特別強調使用 AI 時要堅持「人類主導」，而不是把它只當成工具操作？',
              'What rules should primary and secondary students follow when using AI for school projects?'
            ],
            questionGuides: [
              {
                lang: 'zh',
                question: '為什麼國家指引特別強調使用 AI 時要堅持「人類主導」，而不是把它只當成工具操作？',
                strategy: '作答步驟：1. 解釋 AI 能快速生成文字或圖片，卻缺乏真實情感與是非判斷能力；2. 點出人類必須負責訂立問題、核對真偽並守住誠信原則；3. 舉自己寫作先擬大綱的學習態度作結。',
                sampleAnswer: '之所以強調「人類主導」，是因為 AI 雖然懂得在海量資料裡拼湊答案，卻沒有良心、沒有溫度，也不一定知道資料對不對。如果學生不懂得自己思考、事事交給機器代勞，久而久之便會失去獨立判斷和創造力。在我看來，AI 應該像一位資料助手，提問方向、思考論點和辨別真假的主角始終是我們自己，這樣學習才能真正長進。'
              },
              {
                lang: 'en',
                question: 'What rules should primary and secondary students follow when using AI for school projects?',
                strategy: 'Approach: 1. State clearly never copy AI text directly as your own work; 2. Mention fact-checking with reliable books or websites; 3. Emphasise keeping human curiosity and private data safe.',
                sampleAnswer: 'Students should follow three clear rules when using AI for schoolwork. First, never copy AI answers word for word; instead, brainstorm your own outline and let AI offer helpful feedback. Second, always double-check facts with trusted books or official sites because AI can make mistakes. Finally, keep personal and classmate information completely private at all times.'
              }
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
};
