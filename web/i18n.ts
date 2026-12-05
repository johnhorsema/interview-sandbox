import type { Language } from '../src/protocol.js';

// Each entry contains independently authored Traditional and Simplified Chinese.
export const translations: Record<string, readonly [string, string]> = {
  'Interview Sandbox: Community Center': ['面試沙盤：社區中心', '面试沙盘：社区中心'],
  'Interview Sandbox': ['面試沙盤', '面试沙盘'], 'Community Center': ['社區中心', '社区中心'],
  "A cork board, a waiting room, and a panel that hasn't met you yet.": ['軟木看板、等候室，以及尚未見過你的面試官。', '软木看板、等候室，以及尚未见过你的面试官。'],
  'Enter the lobby': ['進入大廳', '进入大厅'], 'Choose your language': ['選擇語言', '选择语言'],
  'Language': ['語言', '语言'],
  'Leave the interview to change language.': ['請先離開面試，再切換語言。', '请先离开面试，再切换语言。'],
  'First-person view of a community center lobby with a job board': ['第一人稱視角的社區中心大廳，設有徵才看板', '第一人称视角的社区中心大厅，设有招聘公告栏'],
  'Composure': ['鎮定', '镇定'], 'Momentum': ['動力', '动力'], 'Impression': ['印象', '印象'], 'unknown': ['未知', '未知'],
  'Drag to look · WASD or arrows to walk · click anything to inspect': ['拖曳環顧 · WASD 或方向鍵移動 · 點選物件查看', '拖动环顾 · WASD 或方向键移动 · 点击物件查看'],
  'Refresh job postings': ['更新職缺', '更新职位'], '↻ New postings': ['↻ 新職缺', '↻ 新职位'],
  'Junior': ['初階', '初级'], 'Senior': ['資深', '高级'], 'Manager': ['主管', '管理层'],
  '${amount}/hr': ['每小時 ${amount}', '每小时 ${amount}'], '${amount}k/yr': ['年薪 ${amount} 千', '年薪 ${amount} 千'],
  'Stubs {count}/3': ['職缺存根 {count}/3', '职位存根 {count}/3'],
  'Tear a stub off a posting to keep it.': ['撕下職缺單上的存根，即可保留。', '撕下招聘单上的存根，即可保留。'],
  "I'm calling {company} about the {title} ({level}) role.": ['我想詢問 {company} 的{title}（{level}）職缺。', '我想咨询 {company} 的{title}（{level}）职位。'],
  'Copy line for GM': ['複製給主持人的台詞', '复制给主持人的台词'],
  'Put stub back': ['放回存根', '放回存根'], 'Discard stub': ['丟棄存根', '丢弃存根'],
  'Stub taken': ['已取走存根', '已取走存根'], 'Hands full (3/3)': ['已滿（3/3）', '已满（3/3）'],
  'Tear the stub': ['撕下存根', '撕下存根'], "What you'll do": ['工作內容', '工作内容'], 'What we need': ['應徵條件', '应聘条件'],
  'Discard a stub in the top right to make room.': ['請丟棄右上角的一張存根，騰出空間。', '请丢弃右上角的一张存根，腾出空间。'],
  'Close': ['關閉', '关闭'], 'Back to the board': ['返回徵才看板', '返回招聘公告栏'],
  'Stub torn. It is in your top-right corner.': ['已撕下存根，收在右上角。', '已撕下存根，收在右上角。'],
  'Copied': ['已複製', '已复制'], 'Select the line above': ['請選取上方文字', '请选择上方文字'],
  'New postings pinned to the board.': ['徵才看板已貼上新職缺。', '招聘公告栏已贴上新职位。'],
  'No stubs yet': ['尚無存根', '暂无存根'],
  'Nobody here has your name. Tear a stub off a posting on the job board first.': ['這裡還沒有你的登記資料。請先到徵才看板撕下一張職缺存根。', '这里还没有你的登记信息。请先到招聘公告栏撕下一张职位存根。'],
  'Back to the lobby': ['返回大廳', '返回大厅'], 'Which stub are you holding?': ['你拿的是哪張存根？', '你拿的是哪张存根？'],
  'Pick the posting you are here for.': ['選擇你要應徵的職缺。', '选择你要应聘的职位。'],
  'Not yet, go back out': ['還沒準備好，先出去', '还没准备好，先出去'],
  'You are here for the {title} role. Walk through the Interview room door when ready.': ['你要應徵的是{title}。準備好後，走進面試室。', '你要应聘的是{title}。准备好后，走进面试室。'],
  'Interview conversation': ['面試對話', '面试对话'], 'Recording duration': ['錄音時長', '录音时长'],
  'Begin interview': ['開始面試', '开始面试'], 'Reconnect interview': ['重新連線面試', '重新连接面试'], 'Connecting…': ['連線中…', '连接中…'],
  'Record answer': ['錄製回答', '录制回答'], 'Send recording': ['傳送錄音', '发送录音'], 'Allow microphone…': ['請允許使用麥克風…', '请允许使用麦克风…'],
  'Stop reply': ['停止回覆', '停止回复'], 'Discard recording': ['捨棄錄音', '丢弃录音'], 'Sound on': ['聲音開啟', '声音开启'], 'Sound off': ['聲音關閉', '声音关闭'],
  'Or type your answer': ['或輸入你的回答', '或输入你的回答'], 'Send answer': ['傳送回答', '发送回答'],
  'Enter to send · Shift+Enter for a new line': ['Enter 傳送 · Shift+Enter 換行', 'Enter 发送 · Shift+Enter 换行'],
  'Recordings are sent to OpenRouter when you select Send recording. Audio replies use Fish Audio.': ['選取「傳送錄音」後，錄音會傳送至 OpenRouter。語音回覆使用 Fish Audio。', '选择“发送录音”后，录音会发送至 OpenRouter。语音回复使用 Fish Audio。'],
  'Copy scene code': ['複製場景代碼', '复制场景代码'], 'Stand up and leave': ['起身離開', '起身离开'],
  'Interview Sandbox scene code. Please continue as my GM:': ['面試沙盤場景代碼。請擔任我的主持人，繼續推演：', '面试沙盘场景代码。请担任我的主持人，继续推演：'],
  'Copied. Paste it into the chat': ['已複製，請貼到對話中', '已复制，请粘贴到对话中'],
  'Begin when you are ready. No microphone access is requested until you record.': ['準備好就開始。只有錄音時才會要求麥克風權限。', '准备好就开始。只有录音时才会请求麦克风权限。'],
  'Connecting to the interview server…': ['正在連線至面試伺服器…', '正在连接面试服务器…'],
  'Interviewer speaking… You can stop the reply to answer.': ['面試官正在說話…你可以停止回覆並作答。', '面试官正在说话…你可以停止回复并作答。'],
  'Your turn. Record an answer or type below.': ['輪到你了。請錄製回答，或在下方輸入。', '轮到你了。请录制回答，或在下方输入。'],
  'Waiting for microphone permission. You can cancel and type instead.': ['正在等待麥克風權限。你可以取消並改用文字作答。', '正在等待麦克风权限。你可以取消并改用文字作答。'],
  'Recording. Select Send recording when you finish (up to 90 seconds).': ['錄音中。完成後請選取「傳送錄音」（最長 90 秒）。', '录音中。完成后请选择“发送录音”（最长 90 秒）。'],
  'Preparing your recording…': ['正在處理錄音…', '正在处理录音…'], 'Interviewer speaking…': ['面試官正在說話…', '面试官正在说话…'],
  'Interviewer is considering your answer…': ['面試官正在思考你的回答…', '面试官正在思考你的回答…'],
  'Speech playback failed. You can still read the reply and type an answer.': ['語音播放失敗。你仍可閱讀回覆並輸入回答。', '语音播放失败。你仍可阅读回复并输入回答。'],
  'Audio output is unavailable. Text replies will still work.': ['無法播放音訊，文字回覆仍可使用。', '无法播放音频，文字回复仍可使用。'],
  'Reply stopped.': ['已停止回覆。', '已停止回复。'], 'No reply was received.': ['未收到回覆。', '未收到回复。'],
  'You can try another answer.': ['你可以再試著回答。', '你可以再试着回答。'], 'You': ['你', '你'], 'Interviewer': ['面試官', '面试官'],
  'Could not send your answer. Reconnect to the interview server.': ['無法傳送回答，請重新連線至面試伺服器。', '无法发送回答，请重新连接面试服务器。'],
  'Connection closed. Reconnect to begin a new interview for this scene.': ['連線已中斷。重新連線，即可在此場景開始新面試。', '连接已断开。重新连接，即可在此场景开始新面试。'],
  'I am ready. Please introduce yourself as appropriate and ask the first interview question.': ['我準備好了。請適時自我介紹，並提出第一道面試問題。', '我准备好了。请适时自我介绍，并提出第一道面试问题。'],
  'Could not start the interview. Check that the server is running, then try again.': ['無法開始面試。請確認伺服器正在運作，然後再試一次。', '无法开始面试。请确认服务器正在运行，然后重试。'],
  'Could not upload the recording. Please try again or type your answer.': ['無法上傳錄音，請重試或輸入回答。', '无法上传录音，请重试或输入回答。'],
  'Recording failed. Please try again.': ['錄音失敗，請再試一次。', '录音失败，请重试。'],
  'No active microphone recording.': ['目前沒有進行中的錄音。', '当前没有进行中的录音。'],
  'That recording was too short. Please speak for at least a moment.': ['錄音太短，請說一段話再傳送。', '录音太短，请说一段话再发送。'],
  'Microphone capture is unavailable. Use a supported browser on localhost or HTTPS, or type your answer.': ['無法使用麥克風錄音。請在 localhost 或 HTTPS 網址使用支援的瀏覽器，或改用文字作答。', '无法使用麦克风录音。请在 localhost 或 HTTPS 地址使用支持的浏览器，或改用文字作答。'],
  'Microphone permission was denied. Allow it in browser settings, or type your answer below.': ['麥克風權限遭拒。請在瀏覽器設定中允許使用，或在下方輸入回答。', '麦克风权限被拒绝。请在浏览器设置中允许使用，或在下方输入回答。'],
  'Could not access your microphone. Check your input device, or type your answer below.': ['無法存取麥克風。請檢查輸入裝置，或在下方輸入回答。', '无法访问麦克风。请检查输入设备，或在下方输入回答。'],
  'Recording was discarded when you left this tab.': ['你離開此分頁時，錄音已捨棄。', '你离开此标签页时，录音已丢弃。'],
  'The request was invalid. Please reconnect and try again.': ['請求無效，請重新連線後再試。', '请求无效，请重新连接后重试。'],
  'Finish or stop the current reply first.': ['請先完成或停止目前的回覆。', '请先完成或停止当前回复。'],
  'The recording is too large. Please record a shorter answer.': ['錄音過大，請錄製較短的回答。', '录音过大，请录制较短的回答。'],
  'No usable audio was received. Please record again or type your answer.': ['未收到可用的音訊，請重新錄音或輸入回答。', '未收到可用的音频，请重新录音或输入回答。'],
  'OpenRouter could not complete this request. Check model availability, credentials, and rate limits.': ['OpenRouter 無法完成請求。請檢查模型可用性、憑證及速率限制。', 'OpenRouter 无法完成请求。请检查模型可用性、凭据及速率限制。'],
  'Save openrouter_key in the server .env file and restart the server to enable AI interviews.': ['請在伺服器的 .env 檔案中設定 openrouter_key，並重新啟動伺服器，以啟用 AI 面試。', '请在服务器的 .env 文件中设置 openrouter_key，并重启服务器，以启用 AI 面试。'],
  'The voice request timed out. Please try again.': ['語音請求逾時，請再試一次。', '语音请求超时，请重试。'],
  'Job board': ['徵才看板', '招聘公告栏'], "Cork, staples, and a decade of other people's hopes.": ['軟木、釘書針，還有十年來人們寄託的希望。', '软木、订书钉，还有十年来人们寄托的希望。'],
  'Water cooler': ['飲水機', '饮水机'], 'The jug gurgles once, like it has an opinion.': ['水桶咕嚕了一聲，彷彿有話要說。', '水桶咕噜了一声，仿佛有话要说。'],
  'Folding table': ['折疊桌', '折叠桌'], 'Free newsletters and a sign-in sheet with a coffee ring. Most names stop halfway down the page.': ['免費刊物和一張留著咖啡杯痕的簽到表。姓名只填到半頁。', '免费刊物和一张留着咖啡杯印的签到表。姓名只填到半页。'],
  'Waiting room': ['等候室', '等候室'], 'Warm light spills out. A few people are already seated inside.': ['溫暖的燈光灑了出來，裡面已坐著幾個人。', '温暖的灯光洒了出来，里面已坐着几个人。'],
  'Interview room': ['面試室', '面试室'], 'Lobby': ['大廳', '大厅'], 'Secretary': ['秘書', '秘书'],
  'She checks her clipboard, then glances your way. The badge on her lanyard says INTERVIEWS.': ['她查看手上的資料板，接著朝你瞥了一眼。她的識別證上寫著「面試」。', '她查看手上的写字板，接着朝你瞥了一眼。她的工作牌上写着“面试”。'],
  'Candidate': ['應徵者', '应聘者'], 'She grips a résumé folder and mouths an answer to herself.': ['她緊握履歷資料夾，默念著回答。', '她紧握简历文件夹，默念着回答。'],
  'He holds a phone but keeps glancing at the interview room door.': ['他拿著手機，卻不斷望向面試室的門。', '他拿着手机，却不断望向面试室的门。'],
  'She gives you a small, polite nod.': ['她禮貌地向你輕輕點頭。', '她礼貌地向你轻轻点头。'],
  'He sits very straight, folder on his lap.': ['他坐得筆直，資料夾放在腿上。', '他坐得笔直，文件夹放在腿上。'],
  'Eyes half-closed, breathing slowly in and out.': ['雙眼微閉，緩緩地吸氣、吐氣。', '双眼微闭，缓缓地吸气、呼气。'],
  'Barista': ['咖啡師', '咖啡师'], 'Pull espresso and steam milk through the morning rush': ['在早晨尖峰時段製作濃縮咖啡及奶泡', '在早高峰时段制作浓缩咖啡及奶泡'],
  'Keep the bar, grinders and counter spotless': ['保持吧台、磨豆機與檯面整潔', '保持吧台、磨豆机与台面整洁'], 'Greet regulars and remember their orders': ['招呼熟客並記住他們的喜好', '招呼熟客并记住他们的喜好'],
  'Early starts, from 5:30 AM': ['早班自上午 5:30 開始', '早班自上午 5:30 开始'], 'On your feet for six hours': ['需站立工作六小時', '需站立工作六小时'],
  'Line Cook': ['廚師', '厨师'], 'Prep ingredients before service': ['營業前準備食材', '营业前准备食材'], 'Run one station during the dinner rush': ['晚餐尖峰時段負責一個料理區', '晚餐高峰时段负责一个烹饪工位'],
  'Follow food-safety and cleaning logs': ['遵循食品安全及清潔紀錄規範', '遵循食品安全及清洁记录规范'], 'Fast hands in a hot kitchen': ['能在高溫廚房中俐落作業', '能在高温厨房中利落操作'], 'Evenings and weekends': ['晚間及週末上班', '晚间及周末上班'],
  'Stock Associate': ['理貨員', '理货员'], 'Unload deliveries and shelve stock': ['卸貨並將商品上架', '卸货并将商品上架'], 'Rotate product and check expiry dates': ['輪替商品並檢查效期', '轮换商品并检查保质期'],
  'Keep aisles clear and tidy': ['保持走道暢通整潔', '保持过道畅通整洁'], 'Lift up to 20 kg': ['可搬運最重 20 公斤物品', '可搬运最重 20 公斤物品'], 'No experience needed, training provided': ['無經驗可，提供訓練', '无需经验，提供培训'],
  'Receptionist': ['櫃台接待人員', '前台接待员'], 'Answer phones and greet walk-ins': ['接聽電話並接待訪客', '接听电话并接待访客'], 'Book and confirm appointments': ['安排並確認預約', '安排并确认预约'],
  'Sort mail and deliveries': ['整理郵件及包裹', '整理邮件及包裹'], 'Calm under pressure': ['能在壓力下保持冷靜', '能在压力下保持冷静'], 'Basic computer skills': ['具備基本電腦操作能力', '具备基本电脑操作能力'],
  'Dog Walker': ['遛狗員', '遛狗员'], 'Walk dogs in small groups on set routes': ['依固定路線帶小群犬隻散步', '按固定路线带小群犬只散步'], 'Log feeding and walks in the app': ['在應用程式記錄餵食與散步情況', '在应用中记录喂食与散步情况'],
  'Report injuries or behavior changes': ['回報受傷或行為變化', '报告受伤或行为变化'], 'Reliable and punctual': ['可靠且守時', '可靠且守时'], 'Not afraid of big dogs': ['不怕大型犬', '不怕大型犬'],
  'Senior Accountant': ['資深會計師', '高级会计师'], 'Own month-end close for three entities': ['負責三家公司的月底結帳', '负责三家公司的月末结账'], 'Prepare audit schedules and reconciliations': ['編製查核明細及調節表', '编制审计明细及对账表'],
  'Mentor two junior accountants': ['指導兩位初階會計人員', '指导两位初级会计人员'], '5+ years in accounting': ['具五年以上會計經驗', '具备五年以上会计经验'], 'CPA or equivalent preferred': ['具會計師或同等資格者佳', '持注册会计师或同等资格者优先'],
  'Senior Software Engineer': ['資深軟體工程師', '高级软件工程师'], 'Design and ship backend services': ['設計並交付後端服務', '设计并交付后端服务'], 'Review code and set technical direction': ['審查程式碼並制定技術方向', '审查代码并制定技术方向'],
  'Join on-call one week in six': ['每六週輪值待命一週', '每六周轮值待命一周'], '6+ years building production systems': ['具六年以上正式環境系統開發經驗', '具备六年以上生产系统开发经验'], 'Clear written communication': ['具備清晰的書面溝通能力', '具备清晰的书面沟通能力'],
  'Senior Nurse Coordinator': ['資深護理協調師', '高级护理协调员'], 'Coordinate patient flow across two wards': ['協調兩個病房的病患流動', '协调两个病区的患者流动'], 'Train new staff on protocols': ['訓練新進人員熟悉作業規範', '培训新员工熟悉操作规范'],
  'Handle escalations with families': ['處理家屬的重大反映事項', '处理家属的重大投诉与诉求'], 'Registered nurse, 5+ years': ['具護理師資格及五年以上經驗', '具备护士执业资格及五年以上经验'], 'Comfortable with night rotations': ['可接受夜班輪值', '可接受夜班轮值'],
  'Senior Designer': ['資深設計師', '高级设计师'], 'Lead design for the brand and web team': ['主導品牌與網站團隊的設計', '主导品牌与网站团队的设计'], 'Run client presentations': ['主持客戶提案簡報', '主持客户提案演示'],
  'Critique and guide junior designers': ['評析作品並指導初階設計師', '点评作品并指导初级设计师'], '5+ years of portfolio work': ['具五年以上設計作品經歷', '具备五年以上设计作品经历'], 'Strong typography and layout': ['擅長字體運用及版面配置', '擅长字体运用及版式设计'],
  'Senior Logistics Planner': ['資深物流規劃師', '高级物流规划师'], 'Plan weekly freight routes': ['規劃每週貨運路線', '规划每周货运路线'], 'Negotiate rates with carriers': ['與承運商協商運費', '与承运商协商运费'],
  'Resolve delays before customers notice': ['在客戶察覺前處理延誤', '在客户察觉前处理延误'], '4+ years in freight or supply chain': ['具四年以上貨運或供應鏈經驗', '具备四年以上货运或供应链经验'], 'Fluent in spreadsheets': ['熟練使用試算表', '熟练使用电子表格'],
  'Operations Manager': ['營運經理', '运营经理'], 'Run a 40-person warehouse team': ['管理 40 人的倉儲團隊', '管理 40 人的仓储团队'], 'Own safety, cost and on-time targets': ['負責安全、成本及準時交付目標', '负责安全、成本及准时交付目标'],
  'Report weekly to the regional director': ['每週向區域總監報告', '每周向区域总监汇报'], '8+ years, 3 in management': ['具八年以上經驗，其中三年為管理職', '具备八年以上经验，其中三年为管理岗'], 'Calm during peak season': ['旺季仍能保持冷靜', '旺季仍能保持冷静'],
  'Branch Manager': ['分店經理', '分店经理'], 'Lead staff and hit quarterly targets': ['帶領員工達成季度目標', '带领员工达成季度目标'], 'Handle hiring, rosters and complaints': ['處理招募、排班及客訴', '处理招聘、排班及客诉'],
  'Represent the branch to head office': ['代表分店與總公司溝通', '代表分店与总公司沟通'], '7+ years in retail or banking': ['具七年以上零售或銀行業經驗', '具备七年以上零售或银行业经验'], 'A record of turning teams around': ['具帶領團隊轉型改善的實績', '有带领团队扭转局面的业绩'],
  'Restaurant General Manager': ['餐廳總經理', '餐厅总经理'], 'Own the P&L for a 120-seat restaurant': ['負責 120 席餐廳的損益', '负责 120 座餐厅的损益'], 'Hire, train and schedule the team': ['招募、訓練並安排團隊班表', '招聘、培训并安排团队班次'],
  'Keep service and food quality consistent': ['維持穩定的服務與餐食品質', '维持稳定的服务与餐品质量'], '6+ years, 2 as a GM or assistant GM': ['具六年以上經驗，其中兩年為總經理或副總經理', '具备六年以上经验，其中两年为总经理或副总经理'],
  'Engineering Manager': ['工程經理', '工程经理'], 'Manage a team of eight engineers': ['管理八人工程團隊', '管理八人工程团队'], 'Plan roadmaps with product and design': ['與產品及設計團隊規劃發展藍圖', '与产品及设计团队规划路线图'],
  'Run hiring and performance reviews': ['主持招募及績效考核', '主持招聘及绩效考核'], '8+ years, 2+ managing people': ['具八年以上經驗，其中兩年以上為人員管理', '具备八年以上经验，其中两年以上为人员管理'], 'Hands-on technical credibility': ['具備扎實的實務技術能力', '具备扎实的实操技术能力'],
  'Hospital Services Manager': ['醫院服務經理', '医院服务经理'], 'Oversee admissions and patient services': ['監督住院登記及病患服務', '监督入院登记及患者服务'], 'Manage a $4M budget': ['管理 400 萬美元預算', '管理 400 万美元预算'],
  'Lead regulatory audits': ['主導法規遵循查核', '主导合规审计'], '8+ years in healthcare administration': ['具八年以上醫療行政經驗', '具备八年以上医疗行政经验'], 'Decisive in a crisis': ['危機中能果斷決策', '危机中能果断决策'],
  'Mon–Fri, 9 to 5': ['週一至週五，9:00–17:00', '周一至周五，9:00–17:00'], 'Weekends and evenings': ['週末及晚間', '周末及晚间'], 'Rotating shifts': ['輪班制', '轮班制'],
  'Mon–Thu, 8 to 4': ['週一至週四，8:00–16:00', '周一至周四，8:00–16:00'], 'Overnight, 10 PM to 6 AM': ['大夜班，22:00–6:00', '夜班，22:00–6:00'], 'Flexible hours': ['彈性工時', '弹性工时'], 'Hybrid, 3 days on site': ['混合辦公，每週三天到班', '混合办公，每周三天到岗'],
  'just past nine': ['九點剛過', '九点刚过'], 'a little after noon': ['中午剛過', '中午刚过'], 'just past two': ['兩點剛過', '两点刚过'], 'nearly four': ['將近四點', '将近四点'], 'half past five': ['五點半', '五点半'],
  'pale sun slants through half-closed blinds': ['淡淡的陽光斜照進半掩的百葉窗', '淡淡的阳光斜照进半掩的百叶窗'], 'bright sun glares off a parked car outside the window': ['明亮的陽光從窗外停著的車上反射進來', '明亮的阳光从窗外停着的车上反射进来'],
  'rain streaks the window': ['雨水在窗上劃出一道道痕跡', '雨水在窗上划出一道道痕迹'], 'the window is turning orange and gray': ['窗外逐漸染上橘色與灰色', '窗外逐渐染上橙色与灰色'], 'the street lamps outside are just coming on': ['外面的路燈剛亮起', '外面的路灯刚亮起'],
  'the overhead tubes hum faintly': ['頭頂的日光燈微微嗡鳴', '头顶的日光灯微微嗡鸣'], 'a warm ceiling light leaves the corners dim': ['溫暖的頂燈照著房間，角落依然昏暗', '温暖的顶灯照着房间，角落依然昏暗'], 'the light is low and yellowish': ['燈光昏暗泛黃', '灯光昏暗泛黄'],
  'navy blazer': ['深藍色西裝外套', '藏蓝色西装外套'], 'gray sweater and good shoes': ['灰色毛衣和一雙體面的鞋', '灰色毛衣和一双体面的鞋'], 'borrowed jacket, a size too big': ['借來的大一號外套', '借来的大一号外套'], 'white shirt, still creased from the bag': ['還留著包裝摺痕的白襯衫', '还留着包装折痕的白衬衫'],
  'the chair sits a little too low': ['覺得椅子有點太低', '觉得椅子有点太低'], 'your palms are damp against your knees': ['放在膝上的手心微微出汗', '放在膝上的手心微微出汗'], 'your heart is knocking against your ribs': ['心跳正撞擊著胸口', '心跳正撞击着胸口'], 'your collar feels a size too tight': ['覺得領口緊了一號', '觉得领口紧了一号'],
  'across from you': ['對面', '对面'], 'on the left': ['左側', '左侧'], 'on the right': ['右側', '右侧'], 'in the middle': ['中間', '中间'],
  'woman': ['女士', '女士'], 'man': ['男士', '男士'], 'her': ['她', '她'], 'him': ['他', '他'], 'she': ['她', '她'], 'he': ['他', '他'],
  'the {person} {position}': ['{position}的{person}', '{position}的{person}'],
  'a water pitcher and two glasses': ['一壺水和兩個玻璃杯', '一壶水和两个玻璃杯'], 'two coffee mugs': ['兩個咖啡杯', '两个咖啡杯'], 'a closed laptop': ['一台闔上的筆記型電腦', '一台合上的笔记本电脑'],
  'a notebook with a pen across it': ['一本上面橫放著筆的筆記本', '一本上面横放着笔的笔记本'], 'a laptop open at the far corner, its screen dark': ['遠處角落一台打開但螢幕未亮的筆記型電腦', '远处角落一台打开但屏幕未亮的笔记本电脑'],
  'a thin stack of paper squared in front of {person}': ['{person}面前一疊整齊的薄紙', '{person}面前一叠整齐的薄纸'],
  'two meters': ['兩公尺', '两米'], 'two and a half meters': ['兩公尺半', '两米半'], 'three meters': ['三公尺', '三米'], 'three and a half meters': ['三公尺半', '三米半'],
  "It's {time}; {outside}, and {light}.": ['現在是{time}；{outside}，{light}。', '现在是{time}；{outside}，{light}。'],
  'One person sits': ['一個人坐在', '一个人坐在'], 'Two people sit': ['兩個人坐在', '两个人坐在'], 'Three people sit': ['三個人坐在', '三个人坐在'],
  ', with an extra chair pulled up at one end': ['，桌子一端還多放了一張椅子', '，桌子一端还多放了一张椅子'],
  '{people} across the table, about {distance} away{extra}; {speaker} looks up and speaks first.': ['{people}桌子對面，距離大約{distance}{extra}；{speaker}抬起頭，先開了口。', '{people}桌子对面，距离大约{distance}{extra}；{speaker}抬起头，先开了口。'],
  'Between you sit {items}.': ['你們之間擺著{items}。', '你们之间摆着{items}。'], 'In your {outfit}, {reaction}.': ['你穿著{outfit}，{reaction}。', '你穿着{outfit}，{reaction}。'],
};

const STORAGE_KEY = 'interview-language';
let language: Language = 'en';

export function resolveLanguage(value: string): Language {
  const parts = value.toLowerCase().replaceAll('_', '-').split('-');
  if (parts[0] !== 'zh') return 'en';
  if (parts.includes('hant')) return 'zh-Hant';
  if (parts.includes('hans')) return 'zh-Hans';
  return parts.some(part => ['tw', 'hk', 'mo'].includes(part)) ? 'zh-Hant' : 'zh-Hans';
}

export function getLanguage(): Language { return language; }

export function setLanguage(value: string): Language {
  language = resolveLanguage(value);
  if (typeof document !== 'undefined') document.documentElement.lang = language;
  try { localStorage.setItem(STORAGE_KEY, language); } catch { /* Storage may be blocked. */ }
  return language;
}

export function initializeLanguage(): Language {
  let saved: string | null = null;
  try { saved = localStorage.getItem(STORAGE_KEY); } catch { /* Use the browser preference. */ }
  return setLanguage(saved && ['en', 'zh-Hant', 'zh-Hans'].includes(saved)
    ? saved : typeof navigator !== 'undefined' ? navigator.languages?.[0] || navigator.language : 'en');
}

export function translate(key: string, locale: Language, values: Record<string, string | number> = {}): string {
  const entry = Object.hasOwn(translations, key) ? translations[key] : undefined;
  const text = locale === 'en' ? key : entry?.[locale === 'zh-Hant' ? 0 : 1] ?? key;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => Object.hasOwn(values, name) ? String(values[name]) : match);
}

export function t(key: string, values?: Record<string, string | number>): string {
  return translate(key, language, values);
}

export function formatPay(pay: string): string {
  const match = /^\$(\d+)(\/hr|k\/yr)$/.exec(pay);
  return match ? t(match[2] === '/hr' ? '${amount}/hr' : '${amount}k/yr', { amount: match[1]! }) : pay;
}

export function joinList(items: string[]): string {
  return new Intl.ListFormat(language, { style: 'long', type: 'conjunction' }).format(items);
}

// Canvas text must wrap Chinese without requiring spaces, while preserving Latin words.
export function wrapText(text: string, maxWidth: number, measure: (text: string) => number): string[] {
  const words = text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\s]+\s*|\s+/gu) ?? [];
  const lines: string[] = [];
  let line = '';
  const append = (piece: string) => {
    if (line && measure(line + piece) > maxWidth) { lines.push(line.trimEnd()); line = ''; }
    line += piece;
  };
  for (const word of words) {
    if (measure(word) > maxWidth) for (const character of word) append(character);
    else append(word);
  }
  if (line) lines.push(line.trimEnd());
  return lines;
}
