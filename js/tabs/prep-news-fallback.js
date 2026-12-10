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
};
