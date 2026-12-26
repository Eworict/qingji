/* ============================================================================
 * 轻记 QingJi — 核心引擎 (nlp.js)
 * 模块：分类词典 / 中文自然语言极速记账解析 / 校园等值换算 / 消费体检五维评估 / AA最少转账清算
 * 100% 离线原生 JS，零外网依赖，完美兼容 file:// 双击打开
 * ============================================================================ */
(function (global) {
  'use strict';

  const QingJi = (global.QingJi = global.QingJi || {});

  /* ------------------------------ 日期工具 ------------------------------ */
  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function formatDate(d) {
    const dt = d instanceof Date ? d : new Date(d);
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;
  }

  function parseDateString(str) {
    if (!str || typeof str !== 'string') return new Date();
    const m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!m) return new Date();
    return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  }

  function addDays(baseDate, offsetDays) {
    const dt = baseDate instanceof Date
      ? new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate())
      : parseDateString(baseDate);
    dt.setDate(dt.getDate() + offsetDays);
    return dt;
  }

  function getMonthKey(dateStrOrDate) {
    const d = typeof dateStrOrDate === 'string' ? parseDateString(dateStrOrDate) : dateStrOrDate;
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`;
  }

  function getDaysInMonth(year, month1Based) {
    return new Date(year, month1Based, 0).getDate();
  }

  function getWeekdayCN(dateStrOrDate) {
    const d = typeof dateStrOrDate === 'string' ? parseDateString(dateStrOrDate) : dateStrOrDate;
    const names = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
    return names[d.getDay()];
  }

  function formatFriendlyDate(dateStr, refDate) {
    const ref = refDate ? new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()) : new Date();
    const todayStr = formatDate(ref);
    const yesterdayStr = formatDate(addDays(ref, -1));
    const beforeYesterdayStr = formatDate(addDays(ref, -2));
    const d = parseDateString(dateStr);
    const md = `${d.getMonth() + 1}月${d.getDate()}日`;
    const wd = getWeekdayCN(d);
    if (dateStr === todayStr) return `今天 · ${md} ${wd}`;
    if (dateStr === yesterdayStr) return `昨天 · ${md} ${wd}`;
    if (dateStr === beforeYesterdayStr) return `前天 · ${md} ${wd}`;
    if (d.getFullYear() !== ref.getFullYear()) {
      return `${d.getFullYear()}年${md} ${wd}`;
    }
    return `${md} · ${wd}`;
  }

  /* ------------------------------ 分类体系 ------------------------------ */
  const CATEGORIES = [
    // 支出分类 (8)
    {
      id: 'food',
      name: '餐饮美食',
      type: 'expense',
      emoji: '🍜',
      color: '#0D9488',
      darkColor: '#2DD4BF',
      bgLight: 'rgba(13, 148, 136, 0.11)',
      bgDark: 'rgba(45, 212, 191, 0.14)',
      essential: true,
      keywords: [
        '食堂', '饭堂', '早餐', '早饭', '午餐', '午饭', '晚餐', '晚饭', '夜宵', '宵夜',
        '外卖', '美团', '饿了么', '黄焖鸡', '麻辣烫', '麻辣香锅', '香锅', '拉面', '牛肉面',
        '盖浇饭', '盖饭', '鸡腿饭', '猪脚饭', '炒饭', '煲仔饭', '米线', '螺蛳粉', '酸辣粉',
        '饺子', '馄饨', '包子', '煎饼', '烤冷面', '手抓饼', '汉堡', '麦当劳', '肯德基', 'KFC',
        '塔斯汀', '华莱士', '必胜客', '沙县', '兰州', '面馆', '快餐', '便当', '饭团', '全家',
        '罗森', '711', '便利店', '烧腊', '轻食', '沙拉', '食堂充卡', '饭卡', '吃面', '吃饭',
        '食堂打饭', '小炒', '火锅', '烤鱼', '自助餐', '鸡公煲', '铁板烧', '烤肉饭', '炸鸡',
        '滨寿司', '寿司郎', '海底捞', '萨莉亚'
      ]
    },
    {
      id: 'drink',
      name: '奶茶零食',
      type: 'expense',
      emoji: '☕',
      color: '#F59E0B',
      darkColor: '#FBBF24',
      bgLight: 'rgba(245, 158, 11, 0.12)',
      bgDark: 'rgba(251, 191, 36, 0.15)',
      essential: false,
      impulse: true,
      keywords: [
        '奶茶', '瑞幸', 'luckin', '库迪', '星巴克', '霸王茶姬', '喜茶', '奈雪', '蜜雪冰城',
        '蜜雪', '茶百道', '古茗', '沪上阿姨', '一点点', 'CoCo', '书亦', '茶颜悦色', '咖啡',
        '拿铁', '美式', '生椰', '伯牙绝弦', '果茶', '柠檬茶', '啵啵', '冰美式', '零食',
        '薯片', '辣条', '饼干', '蛋糕', '面包', '甜品', '冰淇淋', '雪糕', '水果', '草莓',
        '车厘子', '可乐', '饮料', '矿泉水', '酸奶', '牛奶', '糖果', '巧克力', '坚果', '小食'
      ]
    },
    {
      id: 'transport',
      name: '交通出行',
      type: 'expense',
      emoji: '🚇',
      color: '#2563EB',
      darkColor: '#60A5FA',
      bgLight: 'rgba(37, 99, 235, 0.11)',
      bgDark: 'rgba(96, 165, 250, 0.15)',
      essential: true,
      keywords: [
        '地铁', '公交', '滴滴', '打车', '拼车', '高德打车', '网约车', '出租车', '高铁',
        '火车', '动车', '12306', '机票', '飞机', '单车', '共享单车', '哈啰', '青桔', '美团单车',
        '电动车', '充电', '校车', '大巴', '客车', '车票', '交通卡', '羊城通', '一卡通', '月卡',
        '骑行', '回学校', '去车站', '去机场', '通勤'
      ]
    },
    {
      id: 'study',
      name: '学习资料',
      type: 'expense',
      emoji: '📚',
      color: '#7C3AED',
      darkColor: '#A78BFA',
      bgLight: 'rgba(124, 58, 237, 0.11)',
      bgDark: 'rgba(167, 139, 250, 0.15)',
      essential: true,
      keywords: [
        '教材', '课本', '真题', '考研', '四级', '六级', '雅思', '托福', '教资', '考公',
        '资料', '打印', '复印', '文具', '笔记本', '中性笔', '书', '购书', '当当', '孔夫子',
        '二手书', '网课', '课程', '报名费', '考试费', '题库', '单词', '复习', '实验报告',
        '论文', '查重', '知网', '专业课', '习题集', '英语', '高数', '线代', '计算机', '辅导书',
        '图书馆', '自习室', '墨水', '文件夹', '草稿纸'
      ]
    },
    {
      id: 'daily',
      name: '数码日用',
      type: 'expense',
      emoji: '🛍️',
      color: '#0EA5E9',
      darkColor: '#38BDF8',
      bgLight: 'rgba(14, 165, 233, 0.11)',
      bgDark: 'rgba(56, 189, 248, 0.15)',
      essential: true,
      keywords: [
        '超市', '日用', '洗衣液', '纸巾', '抽纸', '卷纸', '洗发水', '沐浴露', '牙膏', '牙刷',
        '垃圾袋', '衣架', '收纳', '毛巾', '拖鞋', '雨伞', '杯子', '保温杯', '药品', '感冒药',
        '校医院', '医院', '理发', '剪头发', '快递', '寄快递', '数据线', '充电宝', '充电头',
        '耳机', '鼠标', '键盘', 'U盘', '硬盘', '手机壳', '钢化膜', '支架', '台灯', '电池',
        '数码', '京东', '淘宝', '拼多多', '天猫', '百货', '生活用品', '口罩', '护眼仪', '风扇'
      ]
    },
    {
      id: 'social',
      name: '娱乐社交',
      type: 'expense',
      emoji: '🎮',
      color: '#E11D48',
      darkColor: '#FB7185',
      bgLight: 'rgba(225, 29, 72, 0.10)',
      bgDark: 'rgba(251, 113, 133, 0.15)',
      essential: false,
      impulse: true,
      keywords: [
        '聚餐', '聚会', 'AA', 'aa', '烤肉', '请客', '团建', '社团', '联谊',
        '电影', '电影票', '影院', 'KTV', '唱歌', '剧本杀', '密室', '桌游', '网吧', '台球',
        '游戏', 'Steam', 'steam', '原神', '王者', '皮肤', '充值', '点券', 'Switch', '手办',
        '盲盒', '会员', '大会员', 'B站', '网易云', 'QQ音乐', '爱奇艺', '腾讯视频', '优酷',
        '演唱会', 'livehouse', '音乐节', '展览', '门票', '景点', '旅游', '旅行', '发红包',
        '礼物', '生日', '鲜花', '约会', '看展', '游乐场', '健身', '球馆', '羽毛球'
      ]
    },
    {
      id: 'fashion',
      name: '服饰美妆',
      type: 'expense',
      emoji: '👕',
      color: '#EC4899',
      darkColor: '#F472B6',
      bgLight: 'rgba(236, 72, 153, 0.11)',
      bgDark: 'rgba(244, 114, 182, 0.15)',
      essential: false,
      impulse: true,
      keywords: [
        '衣服', 'T恤', 't恤', '短袖', '长袖', '卫衣', '外套', '羽绒服', '冲锋衣', '衬衫',
        '裤子', '牛仔裤', '裙子', '鞋子', '运动鞋', '球鞋', '板鞋', '袜子', '内衣', '帽子',
        '包包', '背包', '双肩包', '优衣库', 'ZARA', '耐克', '阿迪', '安踏', '李宁', '得物',
        '护肤', '洗面奶', '面霜', '水乳', '防晒', '面膜', '口红', '彩妆', '化妆品', '香水',
        '眉笔', '粉底', '眼镜', '美瞳', '穿搭', '服饰'
      ]
    },
    {
      id: 'housing',
      name: '住宿水电',
      type: 'expense',
      emoji: '⚡',
      color: '#64748B',
      darkColor: '#94A3B8',
      bgLight: 'rgba(100, 116, 139, 0.12)',
      bgDark: 'rgba(148, 163, 184, 0.16)',
      essential: true,
      keywords: [
        '电费', '水费', '水电', '水电费', '网费', '校园网', '宽带', '话费', '流量', '手机费',
        '宿舍', '寝室', '房租', '住宿', '桶装水', '饮用水', '洗衣机', '烘干', '吹风机',
        '空调费', '暖气', '物业', '公费', '班费', '舍费', '热水费', '洗澡'
      ]
    },
    // 收入分类 (3)
    {
      id: 'allowance',
      name: '生活费',
      type: 'income',
      emoji: '💳',
      color: '#059669',
      darkColor: '#34D399',
      bgLight: 'rgba(5, 150, 105, 0.11)',
      bgDark: 'rgba(52, 211, 153, 0.15)',
      essential: true,
      keywords: [
        '生活费', '爸妈', '父母', '家里打钱', '妈妈转', '爸爸转', '老爸', '老妈', '家用',
        '月费', '零花钱', '打生活费', '转生活费'
      ]
    },
    {
      id: 'parttime',
      name: '兼职/奖学金',
      type: 'income',
      emoji: '🏆',
      color: '#0D9488',
      darkColor: '#2DD4BF',
      bgLight: 'rgba(13, 148, 136, 0.12)',
      bgDark: 'rgba(45, 212, 191, 0.16)',
      essential: true,
      keywords: [
        '兼职', '家教', '奖学金', '助学金', '国家励志', '勤工助学', '助研', '助教', '实习',
        '工资', '薪水', '发薪', '劳务费', '稿费', '外包', '接单', '比赛奖金', '奖金', '补贴',
        '津贴', '辅导', '代课'
      ]
    },
    {
      id: 'other_in',
      name: '其他收入',
      type: 'income',
      emoji: '💰',
      color: '#10B981',
      darkColor: '#6EE7B7',
      bgLight: 'rgba(16, 185, 129, 0.11)',
      bgDark: 'rgba(110, 231, 183, 0.15)',
      essential: true,
      keywords: [
        '二手', '闲鱼', '卖出', '出掉', '报销', '退款', '退费', '返现', '红包', '抢红包',
        '转账收款', '收款', '收到', '理财', '利息', '余额宝', '分红', '压岁钱', '回血', '收入'
      ]
    }
  ];

  const CATEGORY_MAP = {};
  CATEGORIES.forEach((c) => {
    CATEGORY_MAP[c.id] = c;
  });

  function getCategory(id) {
    return CATEGORY_MAP[id] || CATEGORY_MAP.food;
  }

  function getCategoriesByType(type) {
    return CATEGORIES.filter((c) => c.type === type);
  }

  /* ------------------------ 中文自然语言记账解析 ------------------------ */
  const INCOME_STRONG_PATTERNS = [
    /(收入|入账|进账|到账|发工资|工资|薪资|发薪|兼职|家教|奖学金|助学金|勤工助学|助研|助教|生活费|报销|返现|退款|退费|稿费|补贴|津贴|实习工资|转账收款|收款|二手卖出|闲鱼卖|卖出|收到|回血|抢红包|收红包|爸妈打钱|家里打钱|奖金|分红|利息)/i
  ];
  const EXPENSE_OVERRIDE_PATTERNS = [
    /(发红包|给.{0,6}转|花了|消费|支出|买了|请客|付款|充了|充值|交了|AA|aa)/
  ];

  function extractDateFromText(text, refDate) {
    const ref = refDate ? new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()) : new Date();
    let working = text;
    let dateStr = formatDate(ref);
    let matchedLabel = '今天';
    let dateFound = false;

    // 1. 完整日期 YYYY-MM-DD / YYYY/MM/DD
    const fullIso = working.match(/(20\d{2})[-/.年](\d{1,2})[-/.月](\d{1,2})[日号]?/);
    if (fullIso) {
      const y = Number(fullIso[1]);
      const m = Number(fullIso[2]);
      const d = Number(fullIso[3]);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        dateStr = `${y}-${pad2(m)}-${pad2(d)}`;
        matchedLabel = `${m}月${d}日`;
        working = working.replace(fullIso[0], ' ');
        dateFound = true;
      }
    }

    // 2. 中文月日 M月D日 / M月D号
    if (!dateFound) {
      const cnMd = working.match(/(\d{1,2})月(\d{1,2})[日号]/);
      if (cnMd) {
        const m = Number(cnMd[1]);
        const d = Number(cnMd[2]);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          let y = ref.getFullYear();
          const candidate = new Date(y, m - 1, d);
          if (candidate - ref > 7 * 86400000) y -= 1;
          dateStr = `${y}-${pad2(m)}-${pad2(d)}`;
          matchedLabel = `${m}月${d}日`;
          working = working.replace(cnMd[0], ' ');
          dateFound = true;
        }
      }
    }

    // 3. 短日期 MM-DD 或 MM/DD (避免误匹配小数点)
    if (!dateFound) {
      const shortMd = working.match(/(?:^|\s)(\d{1,2})[-/](\d{1,2})(?=\s|$|[^\d])/);
      if (shortMd) {
        const m = Number(shortMd[1]);
        const d = Number(shortMd[2]);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          let y = ref.getFullYear();
          const candidate = new Date(y, m - 1, d);
          if (candidate - ref > 7 * 86400000) y -= 1;
          dateStr = `${y}-${pad2(m)}-${pad2(d)}`;
          matchedLabel = `${m}月${d}日`;
          working = working.replace(shortMd[0], ' ');
          dateFound = true;
        }
      }
    }

    // 4. 相对中文日期
    if (!dateFound) {
      const relRules = [
        { re: /大前天/, offset: -3, label: '大前天' },
        { re: /前天|前日/, offset: -2, label: '前天' },
        { re: /昨天|昨日|昨晚/, offset: -1, label: '昨天' },
        { re: /今天|今日|刚刚|刚才|今晚|今早/, offset: 0, label: '今天' },
        { re: /(\d{1,2})\s*天前/, dynamic: true }
      ];
      for (const rule of relRules) {
        const m = working.match(rule.re);
        if (m) {
          const offset = rule.dynamic ? -Math.min(60, Number(m[1])) : rule.offset;
          dateStr = formatDate(addDays(ref, offset));
          matchedLabel = rule.dynamic ? `${Math.abs(offset)}天前` : rule.label;
          working = working.replace(m[0], ' ');
          dateFound = true;
          break;
        }
      }
    }

    return { dateStr, dateLabel: matchedLabel, dateFound, cleaned: working };
  }

  function extractAmountFromText(text) {
    let working = text;
    let amount = null;
    let matchedToken = '';

    // 1. 口语：16块半 / 12元半
    const halfMatch = working.match(/(\d+)\s*[块元]\s*半/);
    if (halfMatch) {
      amount = Number(halfMatch[1]) + 0.5;
      matchedToken = halfMatch[0];
      working = working.replace(halfMatch[0], ' ');
      return { amount: roundMoney(amount), matchedToken, cleaned: working };
    }

    // 2. 口语：16块5 / 9块9 / 16块5毛 / 16元8角 / 16块52
    const spokenMatch = working.match(/(\d+)\s*[块元]\s*(\d{1,2})(?:\s*[毛角](?:\s*(\d)\s*分?)?)?/);
    if (spokenMatch) {
      const yuan = Number(spokenMatch[1]);
      const fracStr = spokenMatch[2];
      const fen = spokenMatch[3] ? Number(spokenMatch[3]) : 0;
      let decimal = 0;
      if (fracStr.length === 1) {
        decimal = Number(fracStr) / 10 + fen / 100;
      } else {
        decimal = Number(fracStr) / 100;
      }
      amount = yuan + decimal;
      matchedToken = spokenMatch[0];
      working = working.replace(spokenMatch[0], ' ');
      return { amount: roundMoney(amount), matchedToken, cleaned: working };
    }

    // 3. 明确货币符号或单位：¥28.9 / ￥16.5 / 20元 / 50块 / 120rmb
    const currencyPrefix = working.match(/[¥￥]\s*(\d+(?:\.\d{1,2})?)/);
    if (currencyPrefix) {
      amount = Number(currencyPrefix[1]);
      matchedToken = currencyPrefix[0];
      working = working.replace(currencyPrefix[0], ' ');
      return { amount: roundMoney(amount), matchedToken, cleaned: working };
    }

    const unitSuffix = working.match(/(\d+(?:\.\d{1,2})?)\s*(?:块钱|元|块|rmb|RMB|CNY)/);
    if (unitSuffix) {
      amount = Number(unitSuffix[1]);
      matchedToken = unitSuffix[0];
      working = working.replace(unitSuffix[0], ' ');
      return { amount: roundMoney(amount), matchedToken, cleaned: working };
    }

    // 4. 扫描独立数字，避开「3号食堂 / 2号楼 / 1号线 / 6寸 / 第2次」等序数或量词数字
    const nonMoneyAfter = /^(?:号食堂|号楼|号门|号线|号院|号|栋|舍|寝|室|楼|路|班|年|月|日|天|人|位|个|杯|顿|份|本|页|张|斤|两|克|寸|米|公里|分钟|小时|折|次|级|期|代|G|GB|TB|kg|ml|L)/i;
    const numRe = /\d+(?:\.\d{1,2})?/g;
    const candidates = [];
    let m;
    while ((m = numRe.exec(working)) !== null) {
      const idx = m.index;
      const val = Number(m[0]);
      const beforeChar = idx > 0 ? working[idx - 1] : '';
      const afterSlice = working.slice(idx + m[0].length);
      const isOrdinal = beforeChar === '第' || nonMoneyAfter.test(afterSlice);
      const isCodeLike = /[A-Za-z]/.test(beforeChar) && m[0].length <= 2; // e.g. B2
      candidates.push({
        raw: m[0],
        val,
        index: idx,
        isOrdinal,
        isCodeLike,
        hasDecimal: m[0].includes('.')
      });
    }

    const cleanCandidates = candidates.filter((c) => !c.isOrdinal && !c.isCodeLike && c.val > 0);
    let chosen = null;
    if (cleanCandidates.length > 0) {
      // 优先选择带小数的最后一项，否则选最后一个合法数字（最符合中文“项目 金额”习惯）
      const decimalOnes = cleanCandidates.filter((c) => c.hasDecimal);
      chosen = decimalOnes.length > 0
        ? decimalOnes[decimalOnes.length - 1]
        : cleanCandidates[cleanCandidates.length - 1];
    } else if (candidates.length > 0) {
      // 如果全被过滤，取最后一项正数作为兜底
      const positives = candidates.filter((c) => c.val > 0);
      if (positives.length > 0) chosen = positives[positives.length - 1];
    }

    if (chosen) {
      amount = chosen.val;
      matchedToken = chosen.raw;
      working = working.slice(0, chosen.index) + ' ' + working.slice(chosen.index + chosen.raw.length);
    }

    return {
      amount: amount !== null && Number.isFinite(amount) && amount > 0 ? roundMoney(amount) : null,
      matchedToken,
      cleaned: working
    };
  }

  function detectType(text) {
    // 明确支出短语优先处理（如“给室友发红包 50”）
    if (/(发红包|给.{0,6}(?:转|买|发)|交了|充了|请客)/.test(text) && !/(收到|收款|收入|报销|退款|奖学金|生活费)/.test(text)) {
      return 'expense';
    }
    for (const pat of INCOME_STRONG_PATTERNS) {
      if (pat.test(text)) return 'income';
    }
    return 'expense';
  }

  function detectCategory(text, type) {
    const lower = text.toLowerCase();
    const pool = CATEGORIES.filter((c) => c.type === type);
    let bestCat = null;
    let bestScore = 0;

    for (const cat of pool) {
      let score = 0;
      for (const kw of cat.keywords) {
        const kwLower = kw.toLowerCase();
        if (lower.includes(kwLower)) {
          // 更具体的长词权重更高
          score += kw.length >= 3 ? 4 : kw.length === 2 ? 2.5 : 1.5;
        }
      }
      // 特定场景消歧：聚餐/AA/团建优先归类娱乐社交，奶茶咖啡优先奶茶零食
      if (cat.id === 'social' && /(聚餐|AA|aa|社团|团建|发红包|KTV|电影|剧本杀)/.test(text)) {
        score += 4;
      }
      if (cat.id === 'drink' && /(瑞幸|奶茶|咖啡|拿铁|霸王茶姬|蜜雪|喜茶|果茶|柠檬茶|零食)/.test(text)) {
        score += 3;
      }
      if (cat.id === 'housing' && /(电费|水费|水电|网费|校园网|房租|桶装水)/.test(text)) {
        score += 3;
      }
      if (score > bestScore) {
        bestScore = score;
        bestCat = cat.id;
      }
    }

    if (bestCat) return { category: bestCat, matched: true };
    return {
      category: type === 'income' ? 'other_in' : 'food',
      matched: false
    };
  }

  function cleanNote(text, categoryId) {
    let note = text
      .replace(/[¥￥]/g, ' ')
      .replace(/(?:^|\s)(?:花了|花费|消费了|消费|支出了|支出|用了|收入了|收入|入账了|入账|进账|付款|买了点)(?=\s|$)/g, ' ')
      .replace(/(?:^|\s)(?:收入|支出)(?=\s|$)/g, ' ')
      .replace(/(收入|支出)$/g, '')
      .replace(/[，,。；;：:！!]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!note) {
      note = getCategory(categoryId).name;
    }
    return note;
  }

  function parseQuickInput(rawText, refDate) {
    const trimmed = String(rawText || '').trim();
    if (!trimmed) {
      return {
        raw: '',
        valid: false,
        type: 'expense',
        amount: null,
        category: 'food',
        date: formatDate(refDate || new Date()),
        dateLabel: '今天',
        note: '',
        categoryMatched: false
      };
    }

    const dateRes = extractDateFromText(trimmed, refDate);
    const amountRes = extractAmountFromText(dateRes.cleaned);
    const type = detectType(trimmed);
    const catRes = detectCategory(trimmed, type);
    const note = cleanNote(amountRes.cleaned, catRes.category);

    return {
      raw: trimmed,
      valid: amountRes.amount !== null && amountRes.amount > 0,
      type,
      amount: amountRes.amount,
      category: catRes.category,
      categoryMatched: catRes.matched,
      date: dateRes.dateStr,
      dateLabel: dateRes.dateLabel,
      note
    };
  }

  /* -------------------------- 金额与校园等值换算 -------------------------- */
  function roundMoney(v) {
    return Math.round((Number(v) + Number.EPSILON) * 100) / 100;
  }

  function formatMoney(v, withSymbol) {
    const n = Number(v || 0);
    const formatted = Math.abs(n).toLocaleString('zh-CN', {
      minimumFractionDigits: Math.abs(n) >= 1000 && Number.isInteger(roundMoney(n)) ? 0 : 2,
      maximumFractionDigits: 2
    });
    const sign = n < 0 ? '-' : '';
    return withSymbol ? `${sign}¥${formatted}` : `${sign}${formatted}`;
  }

  function formatMoneyFixed(v, withSymbol) {
    const n = Number(v || 0);
    const formatted = Math.abs(n).toLocaleString('zh-CN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2
    });
    const sign = n < 0 ? '-' : '';
    return withSymbol ? `${sign}¥${formatted}` : `${sign}${formatted}`;
  }

  function getCampusEquivalents(amount) {
    const val = Math.max(0, Number(amount || 0));
    const meals = Math.round(val / 15);
    const coffees = Math.round(val / 9.9);
    const rides = Math.round(val / 4);
    const prints = Math.round(val / 0.2);
    return {
      meals,
      coffees,
      rides,
      prints,
      shortText: `≈ ${meals} 顿食堂 / ${coffees} 杯瑞幸`
    };
  }

  const DREAM_CATALOG = [
    { name: 'MacBook Air 补贴', emoji: '💻', price: 6999 },
    { name: 'iPad Air 学习平板', emoji: '📱', price: 4799 },
    { name: '云南 / 川西毕业旅行', emoji: '🏔️', price: 3200 },
    { name: 'Nintendo Switch 主机', emoji: '🎮', price: 2099 },
    { name: '索尼 / AirPods 降噪耳机', emoji: '🎧', price: 1399 },
    { name: '热门演唱会内场门票', emoji: '🎤', price: 880 },
    { name: '客制化机械键盘', emoji: '⌨️', price: 499 },
    { name: '往返高铁车票', emoji: '🚄', price: 320 },
    { name: '热门大作游戏 / 书籍礼包', emoji: '📚', price: 160 }
  ];

  function getDreamMilestones(savedAmount) {
    let remaining = Math.max(0, Number(savedAmount || 0));
    const picks = [];

    for (const item of DREAM_CATALOG) {
      if (remaining >= item.price && picks.length < 3) {
        const count = Math.min(3, Math.floor(remaining / item.price));
        picks.push({ ...item, count });
        remaining -= count * item.price;
      }
    }

    if (picks.length === 0) {
      const meals = Math.max(1, Math.floor(savedAmount / 15));
      picks.push({ name: '食堂豪华加鸡腿大餐', emoji: '🍗', price: 15, count: meals });
    }

    const headline = picks
      .map((p) => (p.count > 1 ? `${p.count} 份${p.name}` : `1 份${p.name}`))
      .join(' + ');

    return {
      picks,
      headline,
      leftover: roundMoney(remaining),
      suggestedGoal: picks[0]
    };
  }

  /* ------------------------ 消费健康五维评估引擎 ------------------------ */
  function evaluateFinancialHealth(transactions, monthlyBudget, refDate) {
    const ref = refDate ? new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()) : new Date();
    const curMonthKey = getMonthKey(ref);
    const daysInMonth = getDaysInMonth(ref.getFullYear(), ref.getMonth() + 1);
    const dayOfMonth = Math.max(1, ref.getDate());
    const budget = Math.max(100, Number(monthlyBudget || 1500));

    const monthTxs = (transactions || []).filter((t) => getMonthKey(t.date) === curMonthKey);
    const expenses = monthTxs.filter((t) => t.type === 'expense');
    const incomes = monthTxs.filter((t) => t.type === 'income');

    const monthExpense = roundMoney(expenses.reduce((s, t) => s + Number(t.amount || 0), 0));
    const monthIncome = roundMoney(incomes.reduce((s, t) => s + Number(t.amount || 0), 0));
    const netBalance = roundMoney(monthIncome - monthExpense);
    const budgetRatio = monthExpense / budget;
    const savingsRatio = monthIncome > 0 ? (monthIncome - monthExpense) / monthIncome : (monthExpense === 0 ? 0.5 : -0.2);

    // 分类汇总
    const catTotals = {};
    expenses.forEach((t) => {
      catTotals[t.category] = roundMoney((catTotals[t.category] || 0) + Number(t.amount || 0));
    });

    const catEntries = Object.entries(catTotals)
      .map(([id, total]) => ({
        id,
        cat: getCategory(id),
        total,
        ratio: monthExpense > 0 ? total / monthExpense : 0
      }))
      .sort((a, b) => b.total - a.total);

    // 1. 预算控制力 (budgetControl: 0-100)
    const elapsedRatio = dayOfMonth / daysInMonth;
    let budgetScore;
    if (monthExpense === 0) {
      budgetScore = 92;
    } else if (budgetRatio <= 0.72) {
      budgetScore = Math.round(98 - budgetRatio * 18);
    } else if (budgetRatio <= 1.0) {
      budgetScore = Math.round(85 - ((budgetRatio - 0.72) / 0.28) * 28);
    } else {
      budgetScore = Math.max(18, Math.round(57 - (budgetRatio - 1.0) * 60));
    }
    // 如果上半月就花超进度很多，略微扣分提醒
    if (budgetRatio > elapsedRatio + 0.28 && monthExpense > 200) {
      budgetScore = Math.max(20, budgetScore - Math.round((budgetRatio - elapsedRatio - 0.28) * 30));
    }
    budgetScore = clamp(budgetScore, 15, 100);

    // 2. 储蓄结余率 (savingsRate: 0-100)
    let savingsScore;
    if (monthIncome <= 0 && monthExpense === 0) {
      savingsScore = 75;
    } else if (monthIncome <= 0) {
      savingsScore = clamp(Math.round(70 - budgetRatio * 40), 22, 72);
    } else if (savingsRatio >= 0.45) {
      savingsScore = clamp(Math.round(92 + (savingsRatio - 0.45) * 20), 92, 100);
    } else if (savingsRatio >= 0.2) {
      savingsScore = Math.round(74 + ((savingsRatio - 0.2) / 0.25) * 18);
    } else if (savingsRatio >= 0) {
      savingsScore = Math.round(52 + (savingsRatio / 0.2) * 22);
    } else {
      savingsScore = clamp(Math.round(50 + savingsRatio * 55), 18, 50);
    }

    // 3. 消费均衡度 (balance: 0-100) — 香农熵 + 必需品健康度
    let balanceScore = 76;
    if (catEntries.length >= 2 && monthExpense > 0) {
      const H = catEntries.reduce((acc, e) => acc - (e.ratio > 0 ? e.ratio * Math.log(e.ratio) : 0), 0);
      const maxH = Math.log(Math.min(6, Math.max(catEntries.length, 4)));
      const normEntropy = clamp(H / (maxH || 1), 0, 1);
      const topEntry = catEntries[0];
      const penalty = (!topEntry.cat.essential && topEntry.ratio > 0.42) ? (topEntry.ratio - 0.42) * 55 : 0;
      const studyBonus = (catTotals.study || 0) > 0 ? 5 : 0;
      balanceScore = clamp(Math.round(45 + normEntropy * 48 + studyBonus - penalty), 28, 98);
    } else if (catEntries.length === 1) {
      balanceScore = catEntries[0].cat.essential ? 68 : 42;
    }

    // 4. 理性克制度 (rationality: 0-100) — 奶茶/娱乐/服饰冲动占比 + 单笔异常尖峰
    const impulseSpend = roundMoney(
      (catTotals.drink || 0) + (catTotals.social || 0) + (catTotals.fashion || 0)
    );
    const impulseRatio = monthExpense > 0 ? impulseSpend / monthExpense : 0;
    const maxSingleExpense = expenses.reduce((mx, t) => Math.max(mx, Number(t.amount || 0)), 0);
    const maxNonEssentialSingle = expenses
      .filter((t) => !getCategory(t.category).essential)
      .reduce((mx, t) => Math.max(mx, Number(t.amount || 0)), 0);

    let rationalityScore = 94 - impulseRatio * 68;
    if (maxNonEssentialSingle > budget * 0.2) {
      rationalityScore -= ((maxNonEssentialSingle / budget) - 0.2) * 45;
    }
    if (monthExpense === 0) rationalityScore = 88;
    rationalityScore = clamp(Math.round(rationalityScore), 20, 99);

    // 5. 记账活跃度 (consistency: 0-100) — 近14天记录天数 & 连续天数
    const recent14Set = new Set();
    const allDateSet = new Set((transactions || []).map((t) => t.date));
    for (let i = 0; i < 14; i++) {
      const ds = formatDate(addDays(ref, -i));
      if (allDateSet.has(ds)) recent14Set.add(ds);
    }
    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const ds = formatDate(addDays(ref, -i));
      if (allDateSet.has(ds)) streak++;
      else if (i === 0) continue; // 允许今天暂未记账时延续昨日连击
      else break;
    }
    const activeDays14 = recent14Set.size;
    const consistencyScore = monthTxs.length === 0
      ? 25
      : clamp(Math.round((activeDays14 / 10) * 78 + Math.min(22, streak * 3.2)), 25, 100);

    // 综合得分（加权）
    const totalScore = clamp(
      Math.round(
        budgetScore * 0.28 +
        savingsScore * 0.22 +
        balanceScore * 0.16 +
        rationalityScore * 0.20 +
        consistencyScore * 0.14
      ),
      0,
      100
    );

    let grade = { code: 'C', label: 'C 吃土预警', tone: 'rose', desc: '本月消费节奏偏快，建议开启严格预算保护。' };
    if (totalScore >= 88) {
      grade = { code: 'S', label: 'S 理财大师', tone: 'emerald', desc: '收支自律且结构极其健康，堪称校园理财经典范！' };
    } else if (totalScore >= 75) {
      grade = { code: 'A', label: 'A 精打细算', tone: 'teal', desc: '整体消费控制优秀，保持微调就能稳稳攒下小金库。' };
    } else if (totalScore >= 60) {
      grade = { code: 'B', label: 'B 消费均衡', tone: 'amber', desc: '日常开销基本平稳，注意盯紧奶茶和聚餐的隐形流失。' };
    }

    const dimensions = [
      {
        key: 'budgetControl',
        label: '预算控制力',
        score: budgetScore,
        detail: `本月已用预算 ${(budgetRatio * 100).toFixed(1)}%（¥${formatMoney(monthExpense)} / ¥${formatMoney(budget)}）`
      },
      {
        key: 'savingsRate',
        label: '储蓄结余率',
        score: savingsScore,
        detail: monthIncome > 0
          ? `本月储蓄率 ${(savingsRatio * 100).toFixed(1)}%，净结余 ${formatMoney(netBalance, true)}`
          : '本月尚未录入收入，补录生活费或兼职收入可精准评估'
      },
      {
        key: 'balance',
        label: '消费均衡度',
        score: balanceScore,
        detail: catEntries.length > 0
          ? `覆盖 ${catEntries.length} 个分类，最大项为${catEntries[0].cat.name}（${(catEntries[0].ratio * 100).toFixed(1)}%）`
          : '暂无支出结构数据'
      },
      {
        key: 'rationality',
        label: '理性克制度',
        score: rationalityScore,
        detail: `弹性享乐项（奶茶/娱乐/服饰）占比 ${(impulseRatio * 100).toFixed(1)}%（${formatMoney(impulseSpend, true)}）`
      },
      {
        key: 'consistency',
        label: '记账活跃度',
        score: consistencyScore,
        detail: `近14天有 ${activeDays14} 天坚持记账，当前连续记录 ${streak} 天`
      }
    ];

    // 生成 AI 感「校园消费诊断处方」
    const prescriptions = buildPrescriptions({
      monthExpense,
      monthIncome,
      budget,
      budgetRatio,
      dayOfMonth,
      daysInMonth,
      catTotals,
      catEntries,
      impulseSpend,
      impulseRatio,
      expenses,
      maxSingleExpense,
      streak
    });

    // 本月每日预测 & 剩余日均可用
    const remainingDays = Math.max(1, daysInMonth - dayOfMonth + 1);
    const remainingBudget = roundMoney(budget - monthExpense);
    const dailyAllowance = remainingBudget > 0 ? roundMoney(remainingBudget / remainingDays) : 0;

    return {
      score: totalScore,
      grade,
      dimensions,
      prescriptions,
      summary: {
        monthExpense,
        monthIncome,
        netBalance,
        budget,
        budgetRatio,
        savingsRatio,
        remainingBudget,
        remainingDays,
        dailyAllowance,
        streak,
        activeDays14,
        topCategory: catEntries[0] || null,
        impulseSpend,
        impulseRatio
      }
    };
  }

  function buildPrescriptions(ctx) {
    const list = [];
    const {
      monthExpense, budget, budgetRatio, dayOfMonth, daysInMonth,
      catTotals, catEntries, impulseSpend, impulseRatio, expenses
    } = ctx;

    if (monthExpense === 0) {
      return [
        {
          severity: 'info',
          tag: '等待体检样本',
          title: '录下你的第一笔校园账单',
          metric: '0 笔',
          body: '在「消费总览」顶部的闪电记账栏输入如“二食堂黄焖鸡 16.5”，系统将实时生成你的专属五维消费处方。'
        }
      ];
    }

    // 处方 1：餐饮与奶茶结构诊断
    const foodTotal = catTotals.food || 0;
    const drinkTotal = catTotals.drink || 0;
    const drinkRatio = drinkTotal / monthExpense;
    const drinkCount = expenses.filter((t) => t.category === 'drink').length;
    if (drinkRatio >= 0.14 || drinkCount >= 4) {
      list.push({
        severity: 'warn',
        tag: '奶茶拿铁雷达',
        title: '饮品零食正在悄悄吞噬生活费',
        metric: `${formatMoney(drinkTotal, true)} · ${drinkCount}笔`,
        body: `本月奶茶/咖啡零食共花 ${formatMoney(drinkTotal, true)}（占总支出 ${(drinkRatio * 100).toFixed(1)}%），约等于 ${Math.round(drinkTotal / 15)} 顿食堂正餐。建议把“每日一杯”改成“隔日奖励”，每月轻松回血 ¥${Math.round(drinkTotal * 0.45)}。`
      });
    } else {
      list.push({
        severity: 'good',
        tag: '饮食结构健康',
        title: '正餐为主、零食克制的优质饮食账单',
        metric: `餐饮 ${formatMoney(foodTotal, true)}`,
        body: `本月奶茶零食仅占 ${(drinkRatio * 100).toFixed(1)}%（${formatMoney(drinkTotal, true)}），三餐支出占比合理。继续保持自带保温杯，学习效率与钱包厚度双赢！`
      });
    }

    // 处方 2：单笔最大支出复盘
    const sortedExp = [...expenses].sort((a, b) => Number(b.amount) - Number(a.amount));
    const topTx = sortedExp[0];
    if (topTx) {
      const cat = getCategory(topTx.category);
      const share = ((topTx.amount / monthExpense) * 100).toFixed(1);
      list.push({
        severity: !cat.essential && topTx.amount >= 80 ? 'warn' : 'info',
        tag: '最大单笔复盘',
        title: `单笔最高：${topTx.note}`,
        metric: `${formatMoney(topTx.amount, true)}`,
        body: `该笔「${cat.name}」支出占本月总消费的 ${share}%。${
          cat.id === 'study'
            ? '属于高回报的自我投资，值得肯定！'
            : cat.essential
              ? '属于刚性日常开支，可关注校园团购或优惠券进一步降本。'
              : '属于弹性社交/享受支出，建议为同类消费提前设好“心理冷静线”（如超 ¥60 冷静 12 小时）。'
        }`
      });
    }

    // 处方 3：月末预算安全水位预测
    const dailyAvg = monthExpense / Math.max(1, dayOfMonth);
    const projected = roundMoney(dailyAvg * daysInMonth);
    const remainingDays = Math.max(1, daysInMonth - dayOfMonth + 1);
    const safeDaily = Math.max(0, roundMoney((budget - monthExpense) / remainingDays));

    if (budgetRatio >= 0.9 || projected > budget * 1.08) {
      list.push({
        severity: 'alert',
        tag: '月末水位预警',
        title: `按当前节奏预计月末花到 ${formatMoney(projected, true)}`,
        metric: `预算 ${(budgetRatio * 100).toFixed(0)}%`,
        body: `本月日均消费 ${formatMoney(dailyAvg, true)}，高于预算安全线。未来 ${remainingDays} 天建议将日支出控制在 ${formatMoney(safeDaily, true)} 以内，优先回归食堂并暂停非必要网购。`
      });
    } else {
      list.push({
        severity: 'good',
        tag: '月末安全预测',
        title: `预计月末结余预算 ${formatMoney(Math.max(0, budget - projected), true)}`,
        metric: `日均可花 ${formatMoney(safeDaily, true)}`,
        body: `当前预算使用率为 ${(budgetRatio * 100).toFixed(1)}%，按日均 ${formatMoney(dailyAvg, true)} 推算完全在安全区间内。剩余 ${remainingDays} 天每天有 ${formatMoney(safeDaily, true)} 额度，多余结余可直接转入「心愿罐」！`
      });
    }

    // 处方 4：学习投资 & 下周省钱行动建议
    const studyTotal = catTotals.study || 0;
    const weeklySaveTarget = Math.max(25, Math.round((impulseSpend * 0.25) / 2) * 5 || 35);
    list.push({
      severity: 'info',
      tag: '下周行动处方',
      title: studyTotal > 0 ? '保持成长投入，定投下周微储蓄' : '开启下周「无痛省钱」挑战',
      metric: `目标省 ${formatMoney(weeklySaveTarget, true)}`,
      body: `${
        studyTotal > 0
          ? `本月学习资料投入 ${formatMoney(studyTotal, true)}（占 ${((studyTotal / monthExpense) * 100).toFixed(1)}%），自我投资意识很强。`
          : `本月尚未记录学习类开支，弹性消费占比 ${(impulseRatio * 100).toFixed(1)}%。`
      }下周试试少点 1 次外卖 + 少买 1 杯奶茶，立刻省出 ${formatMoney(weeklySaveTarget, true)} 投入你的心愿罐！`
    });

    return list;
  }

  /* ---------------------- 宿舍公费最少转账清算算法 ---------------------- */
  function calculateMinTransfers(members) {
    const valid = (members || [])
      .map((m, idx) => ({
        id: m.id || `m_${idx}`,
        name: String(m.name || `成员${idx + 1}`).trim() || `成员${idx + 1}`,
        note: String(m.note || '').trim(),
        paidCents: Math.max(0, Math.round(Number(m.paid || 0) * 100))
      }));

    const n = valid.length;
    if (n === 0) {
      return {
        total: 0,
        perPerson: 0,
        balances: [],
        transfers: [],
        naiveCount: 0,
        savedCount: 0,
        maxErrorYuan: 0
      };
    }

    const totalCents = valid.reduce((sum, m) => sum + m.paidCents, 0);
    const baseShare = Math.floor(totalCents / n);
    const remainder = totalCents % n;

    // 余数分摊到前 remainder 位成员，确保 sum(shareCents) === totalCents，收支严格守恒！
    const balances = valid.map((m, idx) => {
      const shareCents = baseShare + (idx < remainder ? 1 : 0);
      const netCents = m.paidCents - shareCents; // >0 应收，<0 应付
      return {
        id: m.id,
        name: m.name,
        note: m.note,
        paid: m.paidCents / 100,
        share: shareCents / 100,
        net: netCents / 100,
        paidCents: m.paidCents,
        shareCents,
        netCents
      };
    });

    const debtors = balances
      .filter((b) => b.netCents < 0)
      .map((b) => ({ id: b.id, name: b.name, remain: -b.netCents }));
    const creditors = balances
      .filter((b) => b.netCents > 0)
      .map((b) => ({ id: b.id, name: b.name, remain: b.netCents }));

    const transfers = [];

    // 阶段 1：优先精确一对一抵消（同一笔钱正好抵消两人，直接减少后续拆分）
    for (let i = 0; i < debtors.length; i++) {
      if (debtors[i].remain === 0) continue;
      for (let j = 0; j < creditors.length; j++) {
        if (creditors[j].remain === 0) continue;
        if (debtors[i].remain === creditors[j].remain) {
          const amt = debtors[i].remain;
          transfers.push({
            fromId: debtors[i].id,
            from: debtors[i].name,
            toId: creditors[j].id,
            to: creditors[j].name,
            amountCents: amt,
            amount: amt / 100
          });
          debtors[i].remain = 0;
          creditors[j].remain = 0;
          break;
        }
      }
    }

    // 阶段 2：贪心最大债务人 -> 最大债权人匹配，保证转账笔数最少
    while (true) {
      debtors.sort((a, b) => b.remain - a.remain);
      creditors.sort((a, b) => b.remain - a.remain);
      const d = debtors[0];
      const c = creditors[0];
      if (!d || !c || d.remain <= 0 || c.remain <= 0) break;

      const pay = Math.min(d.remain, c.remain);
      transfers.push({
        fromId: d.id,
        from: d.name,
        toId: c.id,
        to: c.name,
        amountCents: pay,
        amount: pay / 100
      });
      d.remain -= pay;
      c.remain -= pay;
    }

    // 校验守恒误差
    const verifyMap = {};
    balances.forEach((b) => {
      verifyMap[b.id] = b.paidCents;
    });
    transfers.forEach((t) => {
      verifyMap[t.fromId] += t.amountCents;
      verifyMap[t.toId] -= t.amountCents;
    });
    let maxErrorCents = 0;
    balances.forEach((b) => {
      maxErrorCents = Math.max(maxErrorCents, Math.abs(verifyMap[b.id] - b.shareCents));
    });

    const naiveCount = n > 1 ? Math.max(transfers.length, (n * (n - 1)) / 2) : 0;

    return {
      total: totalCents / 100,
      perPerson: roundMoney(totalCents / 100 / n),
      balances,
      transfers,
      naiveCount,
      savedCount: Math.max(0, naiveCount - transfers.length),
      maxErrorYuan: maxErrorCents / 100
    };
  }

  function formatQuickSplitText(opts) {
    const title = (opts.title || '聚餐 AA 账单').trim();
    const total = roundMoney(opts.total || 0);
    const discount = roundMoney(opts.discount || 0);
    const people = Math.max(1, Math.floor(Number(opts.people || 1)));
    const sharedFees = (opts.sharedFees || []).filter((f) => Number(f.amount) > 0);
    const sharedFeeSum = roundMoney(sharedFees.reduce((s, f) => s + Number(f.amount), 0));
    const extras = (opts.extras || []).filter((e) => Number(e.amount) > 0);
    const extraSum = roundMoney(extras.reduce((s, e) => s + Number(e.amount), 0));
    const netTotal = Math.max(0, roundMoney(total + sharedFeeSum - discount));
    const sharedPool = Math.max(0, roundMoney(netTotal - extraSum));
    const basePerPerson = roundMoney(sharedPool / people);

    const lines = [
      `【${title} · AA 结算单】`,
      `主账单原价：¥${formatMoneyFixed(total)}`
    ];
    if (sharedFees.length > 0) {
      const feeDetail = sharedFees
        .map((f) => `${(f.name || '其他费用').trim()} ¥${formatMoneyFixed(f.amount)}`)
        .join('、');
      lines.push(`其他共同费用：+¥${formatMoneyFixed(sharedFeeSum)}（${feeDetail}）`);
    }
    if (discount > 0) {
      lines.push(`优惠立减：-¥${formatMoneyFixed(discount)}`);
    }
    lines.push(`最终总实付：¥${formatMoneyFixed(netTotal)}（共 ${people} 人）`);
    lines.push(`基础人均应付：¥${formatMoneyFixed(basePerPerson)} / 人`);
    if (extras.length > 0) {
      lines.push('--- 个人额外加点明细 ---');
      extras.forEach((e) => {
        const personTotal = roundMoney(basePerPerson + Number(e.amount));
        lines.push(`• ${e.name || '加点同学'}：额外 ¥${formatMoneyFixed(e.amount)} → 合计应付 ¥${formatMoneyFixed(personTotal)}`);
      });
    }
    lines.push('麻烦大家按上方金额微信转账给我，收到回复 👌（由「轻记 QingJi」计算）');
    return {
      text: lines.join('\n'),
      netTotal,
      sharedFeeSum,
      sharedPool,
      extraSum,
      basePerPerson
    };
  }

  function formatDormSettlementText(result, groupName) {
    const title = (groupName || '宿舍公费结算').trim();
    const lines = [
      `【${title} · 最简转账清单】`,
      `公费总额：¥${formatMoneyFixed(result.total)}（${result.balances.length} 人均摊，人均 ¥${formatMoneyFixed(result.perPerson)}）`,
      '--- 各人垫付 ---'
    ];
    result.balances.forEach((b) => {
      const tag = b.net > 0.005 ? `应收 ¥${formatMoneyFixed(b.net)}` : b.net < -0.005 ? `应付 ¥${formatMoneyFixed(-b.net)}` : '已结清';
      lines.push(`• ${b.name}：实付 ¥${formatMoneyFixed(b.paid)}${b.note ? `（${b.note}）` : ''} → ${tag}`);
    });
    lines.push('--- 最少转账方案（仅需 ' + result.transfers.length + ' 笔）---');
    if (result.transfers.length === 0) {
      lines.push('🎉 大家垫付完全均衡，无需转账！');
    } else {
      result.transfers.forEach((t, i) => {
        lines.push(`${i + 1}. ${t.from} ──▶ ${t.to}：¥${formatMoneyFixed(t.amount)}`);
      });
    }
    lines.push('转完在群里接龙打 ✅（由「轻记 QingJi」最少转账算法生成）');
    return lines.join('\n');
  }

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  /* ------------------------------ 导出挂载 ------------------------------ */
  QingJi.DateUtil = {
    pad2,
    formatDate,
    parseDateString,
    addDays,
    getMonthKey,
    getDaysInMonth,
    getWeekdayCN,
    formatFriendlyDate
  };

  QingJi.Categories = {
    list: CATEGORIES,
    map: CATEGORY_MAP,
    get: getCategory,
    byType: getCategoriesByType
  };

  QingJi.NLP = {
    parseQuickInput,
    roundMoney,
    formatMoney,
    formatMoneyFixed,
    getCampusEquivalents,
    getDreamMilestones,
    evaluateFinancialHealth,
    calculateMinTransfers,
    formatQuickSplitText,
    formatDormSettlementText
  };
})(typeof window !== 'undefined' ? window : globalThis);
