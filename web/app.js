/* ============================================================================
 * 轻记 QingJi — 应用核心控制与交互闭环 (app.js)
 * 状态管理 / localStorage 持久化 / Spotlight 闪电记账 / 图表联动 /
 * Web Audio 微音效 / 数字滚动动画 / Undo 撤销 / CSV(UTF-8-SIG) & JSON 导入导出
 * ============================================================================ */
(function (global) {
  'use strict';

  const QingJi = (global.QingJi = global.QingJi || {});
  const { DateUtil, Categories, NLP, Charts } = QingJi;

  const STORAGE_KEY = 'qingji_v1_state';

  /* ------------------------------ 工具函数 ------------------------------ */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function uid(prefix) {
    return `${prefix || 'id'}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function copyToClipboard(text) {
    if (window.QingJiAndroid && typeof window.QingJiAndroid.copyText === 'function') {
      try {
        if (window.QingJiAndroid.copyText(String(text || ''))) return true;
      } catch (_) {}
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {
      // file:// 环境下优雅回退
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (_) {
      return false;
    }
  }

  /* --------------------------- Web Audio 微音效 --------------------------- */
  const SoundFX = {
    ctx: null,
    enabled: true,
    _ensureCtx() {
      if (!this.enabled) return null;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        if (!this.ctx) this.ctx = new AudioCtx();
        if (this.ctx.state === 'suspended') this.ctx.resume();
        return this.ctx;
      } catch (_) {
        return null;
      }
    },
    _tone(freq, startOffset, duration, gainPeak, type) {
      const ctx = this._ensureCtx();
      if (!ctx) return;
      try {
        const now = ctx.currentTime + (startOffset || 0);
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.exponentialRampToValueAtTime(gainPeak || 0.045, now + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + duration + 0.02);
      } catch (_) {}
    },
    tick() {
      this._tone(640, 0, 0.055, 0.025, 'sine');
    },
    success() {
      this._tone(784, 0, 0.09, 0.04, 'triangle');
      this._tone(1046.5, 0.065, 0.14, 0.045, 'sine');
    },
    undo() {
      this._tone(520, 0, 0.08, 0.032, 'sine');
      this._tone(392, 0.055, 0.11, 0.03, 'sine');
    },
    celebrate() {
      this._tone(523.25, 0, 0.12, 0.045, 'triangle');
      this._tone(659.25, 0.08, 0.12, 0.045, 'triangle');
      this._tone(783.99, 0.16, 0.14, 0.048, 'triangle');
      this._tone(1046.5, 0.25, 0.26, 0.055, 'sine');
    }
  };

  /* --------------------------- 数字滚动动画 --------------------------- */
  const animatedNumbers = new WeakMap();

  function animateValue(el, targetValue, formatter, duration) {
    if (!el) return;
    const prev = animatedNumbers.has(el) ? animatedNumbers.get(el) : targetValue;
    const to = Number(targetValue || 0);
    if (Math.abs(to - prev) < 0.005) {
      el.textContent = formatter(to);
      animatedNumbers.set(el, to);
      return;
    }
    const dur = duration || 440;
    const start = performance.now();
    if (el._animRaf) cancelAnimationFrame(el._animRaf);

    function frame(now) {
      const t = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - t, 3);
      const val = prev + (to - prev) * ease;
      el.textContent = formatter(t < 1 ? val : to);
      if (t < 1) {
        el._animRaf = requestAnimationFrame(frame);
      } else {
        el._animRaf = null;
        animatedNumbers.set(el, to);
      }
    }
    el._animRaf = requestAnimationFrame(frame);
  }

  /* --------------------------- 鲜活校园演示数据生成 --------------------------- */
  function createDemoDormMembers() {
    return [
      { id: 'dm_1', name: '张伟', note: '桶装水 & 宿舍电费', paid: 128 },
      { id: 'dm_2', name: '李明', note: '抽纸洗衣液 & 垃圾袋', paid: 64 },
      { id: 'dm_3', name: '王豪', note: '宿舍夜宵烤肉垫付', paid: 216 },
      { id: 'dm_4', name: '陈宇', note: '本月暂未垫付', paid: 0 }
    ];
  }

  function createDemoGoals() {
    return [
      {
        id: 'goal_1',
        title: '降噪耳机基金',
        emoji: '🎧',
        color: '#0D9488',
        target: 1299,
        saved: 860,
        note: '图书馆刷题神器，静音专注提效',
        celebrated: false
      },
      {
        id: 'goal_2',
        title: '寒假旅行基金',
        emoji: '🚄',
        color: '#2563EB',
        target: 2000,
        saved: 1150,
        note: '和室友去大理看洱海日出',
        celebrated: false
      },
      {
        id: 'goal_3',
        title: '客制化机械键盘',
        emoji: '⌨️',
        color: '#D97706',
        target: 499,
        saved: 420,
        note: '差 ¥79 即可圆梦！试试点「+存一笔」',
        celebrated: false
      }
    ];
  }

  function createDemoTransactions(refDate) {
    const today = refDate ? new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate()) : new Date();
    const dom = today.getDate();

    // 智能偏移映射：若打开当天在月初（如1~10号），将核心消费按比例压入本月已过天数，确保本月图表与近14天均丰满！
    const smartOffset = (rawOffset, keepInMonth) => {
      if (!keepInMonth || dom >= 13) return -rawOffset;
      const maxInMonth = Math.max(0, dom - 1);
      const scaled = Math.min(maxInMonth, Math.round((rawOffset / 12) * maxInMonth));
      return -scaled;
    };

    const specs = [
      { off: 0, inM: true, type: 'expense', amount: 16.5, category: 'food', note: '二食堂黄焖鸡米饭' },
      { off: 0, inM: true, type: 'expense', amount: 9.9, category: 'drink', note: '瑞幸生椰拿铁' },
      { off: 0, inM: true, type: 'expense', amount: 4.0, category: 'transport', note: '地铁回学校' },
      { off: 1, inM: true, type: 'income', amount: 240.0, category: 'parttime', note: '周末兼职高中数学家教' },
      { off: 1, inM: true, type: 'expense', amount: 38.5, category: 'study', note: '考研英语历年真题套装' },
      { off: 1, inM: true, type: 'expense', amount: 12.0, category: 'food', note: '南门小吃街烤冷面' },
      { off: 2, inM: true, type: 'expense', amount: 78.0, category: 'social', note: '室友海底捞聚餐 AA' },
      { off: 2, inM: true, type: 'expense', amount: 18.0, category: 'drink', note: '霸王茶姬伯牙绝弦' },
      { off: 3, inM: true, type: 'expense', amount: 21.5, category: 'food', note: '一食堂自选麻辣香锅' },
      { off: 3, inM: true, type: 'expense', amount: 34.9, category: 'daily', note: '校园超市买洗衣液抽纸' },
      { off: 4, inM: true, type: 'expense', amount: 45.0, category: 'housing', note: '402 宿舍均摊电费水费' },
      { off: 4, inM: true, type: 'expense', amount: 8.6, category: 'study', note: '图书馆打印专业课复习提纲' },
      { off: 5, inM: true, type: 'expense', amount: 26.5, category: 'transport', note: '滴滴拼车去高铁南站' },
      { off: 5, inM: true, type: 'expense', amount: 15.0, category: 'food', note: '三食堂兰州牛肉拉面' },
      { off: 6, inM: true, type: 'expense', amount: 15.0, category: 'social', note: 'B站大会员自动续费' },
      { off: 6, inM: true, type: 'expense', amount: 14.0, category: 'drink', note: '奶茶拼单草莓啵啵' },
      { off: 7, inM: true, type: 'income', amount: 1600.0, category: 'allowance', note: '本月生活费到账' },
      { off: 7, inM: true, type: 'expense', amount: 13.0, category: 'drink', note: '图书馆咖啡厅冰美式' },
      { off: 8, inM: true, type: 'expense', amount: 79.0, category: 'fashion', note: '优衣库基础纯棉长袖 T恤' },
      { off: 8, inM: true, type: 'expense', amount: 14.5, category: 'food', note: '二食堂奥尔良鸡腿饭' },
      { off: 9, inM: true, type: 'expense', amount: 69.0, category: 'daily', note: '京东购入静音蓝牙鼠标' },
      { off: 9, inM: true, type: 'expense', amount: 10.8, category: 'transport', note: '校园共享单车 30 天月卡' },
      { off: 10, inM: false, type: 'expense', amount: 56.0, category: 'social', note: '社团迎新聚餐烧烤 AA' },
      { off: 11, inM: true, type: 'income', amount: 320.0, category: 'parttime', note: '学院图书馆勤工助学补贴' },
      { off: 12, inM: false, type: 'expense', amount: 42.0, category: 'study', note: '数据结构与算法教材购入' },
      { off: 12, inM: false, type: 'expense', amount: 11.5, category: 'food', note: '全家便利店饭团+豆浆' }
    ];

    return specs.map((s, idx) => {
      const offsetDays = smartOffset(s.off, s.inM);
      return {
        id: `demo_tx_${idx + 1}`,
        type: s.type,
        amount: s.amount,
        category: s.category,
        note: s.note,
        date: DateUtil.formatDate(DateUtil.addDays(today, offsetDays)),
        createdAt: Date.now() - idx * 60000
      };
    });
  }

  function createDefaultState() {
    return {
      version: 1,
      monthlyBudget: 1500,
      theme: 'light',
      soundEnabled: true,
      transactions: createDemoTransactions(new Date()),
      goals: createDemoGoals(),
      dormMembers: createDemoDormMembers()
    };
  }

  /* ------------------------------ 应用状态 ------------------------------ */
  let state = loadState();
  const ui = {
    activeTab: 'overview',
    trendRange: '14d',
    chartFilterCat: null,
    filterSearch: '',
    filterType: 'all',
    filterCategory: 'all',
    filterSort: 'date_desc',
    quickOverrideType: null,
    quickOverrideCat: null,
    simWeeks: 52,
    aaMode: 'quick',
    aaSharedFees: [],
    aaExtras: [],
    confirmCallback: null
  };

  let donutChart = null;
  let trendChart = null;
  let radarChart = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.transactions)) return createDefaultState();
      return {
        version: 1,
        monthlyBudget: Number(parsed.monthlyBudget) >= 100 ? Number(parsed.monthlyBudget) : 1500,
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        soundEnabled: parsed.soundEnabled !== false,
        transactions: parsed.transactions,
        goals: Array.isArray(parsed.goals) ? parsed.goals : createDemoGoals(),
        dormMembers: Array.isArray(parsed.dormMembers) && parsed.dormMembers.length > 0
          ? parsed.dormMembers
          : createDemoDormMembers()
      };
    } catch (_) {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  /* ------------------------------ Toast 通知（带撤销） ------------------------------ */
  function showToast(message, options) {
    const opts = options || {};
    const container = $('#toast-container');
    if (!container) return;

    const el = document.createElement('div');
    el.className = 'toast';
    const textSpan = document.createElement('span');
    textSpan.textContent = message;
    el.appendChild(textSpan);

    let dismissed = false;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      el.classList.add('out');
      setTimeout(() => el.remove(), 220);
    };

    if (opts.undoLabel && typeof opts.onUndo === 'function') {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'toast-undo';
      btn.textContent = opts.undoLabel;
      btn.addEventListener('click', () => {
        SoundFX.undo();
        opts.onUndo();
        dismiss();
      });
      el.appendChild(btn);
    }

    container.appendChild(el);
    setTimeout(dismiss, opts.duration || (opts.onUndo ? 5800 : 2800));
  }

  /* ------------------------------ 主题与音效 ------------------------------ */
  function applyTheme(theme, redrawCharts) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    $('#icon-theme-moon').classList.toggle('hidden', state.theme === 'dark');
    $('#icon-theme-sun').classList.toggle('hidden', state.theme !== 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', state.theme === 'dark' ? '#0B0E14' : '#F4F3EE');
    if (window.QingJiAndroid && typeof window.QingJiAndroid.setTheme === 'function') {
      try { window.QingJiAndroid.setTheme(state.theme === 'dark'); } catch (_) {}
    }
    saveState();

    if (redrawCharts) {
      if (donutChart) donutChart.draw();
      if (trendChart) trendChart.draw();
      if (radarChart) radarChart.draw();
    }
  }

  function applySoundUI() {
    SoundFX.enabled = !!state.soundEnabled;
    $('#icon-sound-on').classList.toggle('hidden', !state.soundEnabled);
    $('#icon-sound-off').classList.toggle('hidden', state.soundEnabled);
    $('#btn-sound-toggle').classList.toggle('muted', !state.soundEnabled);
  }

  /* ------------------------------ 顶部导航与滑块 ------------------------------ */
  function updateNavSlider() {
    const activeBtn = $(`#main-nav .nav-pill[data-tab="${ui.activeTab}"]`);
    const slider = $('#nav-slider');
    if (!activeBtn || !slider) return;
    slider.style.width = `${activeBtn.offsetWidth}px`;
    slider.style.transform = `translateX(${activeBtn.offsetLeft - 4}px)`;
  }

  function switchTab(tab) {
    if (!['overview', 'health', 'aa', 'goals'].includes(tab)) return;
    ui.activeTab = tab;
    $$('#main-nav .nav-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    $$('.view').forEach((v) => {
      v.classList.toggle('active', v.id === `view-${tab}`);
    });
    updateNavSlider();
    SoundFX.tick();

    // 切入可见视图后重绘 Canvas，确保尺寸精确且带流畅入场动效
    requestAnimationFrame(() => {
      if (tab === 'overview') {
        renderOverviewCharts(true);
      } else if (tab === 'health') {
        renderHealthView(true);
      } else if (tab === 'aa') {
        renderQuickAA();
        renderDormAA();
      } else if (tab === 'goals') {
        renderGoalsView();
      }
    });
  }

  /* ------------------------------ 弹窗管理 ------------------------------ */
  function openModal(id) {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
  }

  function closeModal(id) {
    const overlay = document.getElementById(id);
    if (!overlay) return;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
  }

  function closeAllModals() {
    $$('.modal-overlay.open').forEach((m) => {
      m.classList.remove('open');
      m.setAttribute('aria-hidden', 'true');
    });
  }

  // 供安卓原生返回键调用：优先关弹窗/菜单 -> 回首页 -> 允许双击退出
  window.__qingjiHandleBack = function () {
    const openModalEl = document.querySelector('.modal-overlay.open');
    if (openModalEl) {
      closeAllModals();
      return 'handled';
    }
    const dd = document.getElementById('export-dropdown');
    if (dd && dd.classList.contains('open')) {
      dd.classList.remove('open');
      return 'handled';
    }
    if (ui.activeTab !== 'overview') {
      switchTab('overview');
      return 'handled';
    }
    return 'exit';
  };

  function openConfirm(title, desc, onConfirm, okLabel) {
    $('#confirm-title').textContent = title;
    $('#confirm-desc').textContent = desc;
    $('#confirm-ok-btn').textContent = okLabel || '确认';
    ui.confirmCallback = onConfirm;
    openModal('modal-confirm');
  }

  /* ==========================================================================
   * 视图 1：消费总览 — Spotlight 闪电记账 + KPI + 图表 + 流水账单
   * ========================================================================== */
  function getEffectiveQuickParse() {
    const raw = $('#quick-input').value;
    const parsed = NLP.parseQuickInput(raw, new Date());
    if (!raw.trim()) return parsed;

    if (ui.quickOverrideType) {
      parsed.type = ui.quickOverrideType;
      const catObj = Categories.get(parsed.category);
      if (catObj.type !== parsed.type) {
        parsed.category = parsed.type === 'income' ? 'parttime' : 'food';
      }
    }
    if (ui.quickOverrideCat) {
      const overrideObj = Categories.get(ui.quickOverrideCat);
      if (overrideObj && overrideObj.type === parsed.type) {
        parsed.category = ui.quickOverrideCat;
      }
    }
    return parsed;
  }

  function renderQuickPreview() {
    const raw = $('#quick-input').value.trim();
    const previewEl = $('#quick-preview');
    if (!raw) {
      previewEl.classList.remove('visible');
      ui.quickOverrideType = null;
      ui.quickOverrideCat = null;
      return;
    }

    const p = getEffectiveQuickParse();
    const cat = Categories.get(p.category);

    const typeChip = $('#preview-type');
    typeChip.textContent = p.type === 'income' ? '收入 ⇄' : '支出 ⇄';
    typeChip.className = `preview-chip type-chip ${p.type}`;

    $('#preview-category').textContent = `${cat.emoji} ${cat.name} ▾`;
    $('#preview-date').textContent = `📅 ${p.dateLabel} · ${p.date.slice(5)}`;

    const amtChip = $('#preview-amount');
    if (p.valid) {
      amtChip.textContent = `${p.type === 'income' ? '+' : '-'}¥${NLP.formatMoneyFixed(p.amount)}`;
      amtChip.className = 'preview-chip amount-chip num';
    } else {
      amtChip.textContent = '请输入金额数字';
      amtChip.className = 'preview-chip amount-chip missing';
    }

    $('#preview-note').textContent = p.note ? `备注：${p.note}` : '';
    previewEl.classList.add('visible');
  }

  function commitQuickEntry() {
    const p = getEffectiveQuickParse();
    if (!p.raw) {
      $('#quick-input').focus();
      showToast('请输入消费内容和金额，例如：二食堂黄焖鸡 16.5');
      return;
    }
    if (!p.valid) {
      $('#quick-input').focus();
      showToast('未识别到有效金额，请在末尾加上数字，如：16.5');
      return;
    }

    const tx = {
      id: uid('tx'),
      type: p.type,
      amount: p.amount,
      category: p.category,
      note: p.note,
      date: p.date,
      createdAt: Date.now()
    };

    state.transactions.unshift(tx);
    saveState();

    $('#quick-input').value = '';
    ui.quickOverrideType = null;
    ui.quickOverrideCat = null;
    renderQuickPreview();

    SoundFX.success();
    renderAll(true);

    const cat = Categories.get(tx.category);
    showToast(
      `已入账：${cat.emoji} ${tx.note} ${tx.type === 'income' ? '+' : '-'}¥${NLP.formatMoneyFixed(tx.amount)}`,
      {
        undoLabel: '撤销',
        onUndo: () => {
          state.transactions = state.transactions.filter((item) => item.id !== tx.id);
          saveState();
          renderAll(false);
          showToast('已撤销刚才的记账');
        }
      }
    );
  }

  /* ------------------------------ KPI 渲染 ------------------------------ */
  function renderOverviewKPIs() {
    const now = new Date();
    const health = NLP.evaluateFinancialHealth(state.transactions, state.monthlyBudget, now);
    const s = health.summary;

    // KPI 1: 健康分 + SVG 仪表盘
    Charts.renderHealthGauge($('#kpi-gauge-wrap'), health.score, health.grade.tone);
    animateValue($('#kpi-health-score'), health.score, (v) => String(Math.round(v)), 520);
    const gradeBadge = $('#kpi-health-grade');
    gradeBadge.textContent = health.grade.label;
    gradeBadge.className = `grade-badge ${health.grade.tone}`;
    $('#kpi-health-hint').textContent = `活跃 ${s.activeDays14} 天 · 连记 ${s.streak} 天`;

    // KPI 2: 本月支出 & 预算水位
    $('#kpi-budget-val').textContent = `¥${NLP.formatMoney(s.budget)}`;
    animateValue($('#kpi-month-expense'), s.monthExpense, (v) => `¥${NLP.formatMoneyFixed(v)}`);
    const pctNum = Math.round(s.budgetRatio * 100);
    const pctEl = $('#kpi-budget-pct');
    pctEl.textContent = `${pctNum}%`;
    pctEl.className = `kpi-pct-pill num ${pctNum >= 90 ? 'danger' : pctNum >= 70 ? 'warn' : ''}`;

    const bar = $('#kpi-budget-bar');
    bar.style.width = `${Math.min(100, pctNum)}%`;
    bar.className = `waterline-fill ${pctNum >= 90 ? 'danger' : pctNum >= 70 ? 'warn' : ''}`;

    $('#kpi-daily-allow').textContent = s.remainingBudget >= 0
      ? `日均可花 ¥${NLP.formatMoney(s.dailyAllowance)}`
      : `已超预算 ¥${NLP.formatMoney(Math.abs(s.remainingBudget))}`;
    $('#kpi-equiv').textContent = NLP.getCampusEquivalents(s.monthExpense).shortText;

    // KPI 3: 本月收入 & 结余
    animateValue($('#kpi-month-income'), s.monthIncome, (v) => `¥${NLP.formatMoneyFixed(v)}`);
    const savePct = s.monthIncome > 0 ? Math.round(s.savingsRatio * 100) : 0;
    const savePill = $('#kpi-savings-rate');
    savePill.textContent = s.monthIncome > 0 ? `储蓄率 ${savePct}%` : '暂未录入收入';
    savePill.className = `saving-pill num ${savePct < 0 ? 'negative' : ''}`;

    const netSign = s.netBalance >= 0 ? '+' : '-';
    $('#kpi-net-balance').textContent = `${netSign}¥${NLP.formatMoneyFixed(Math.abs(s.netBalance))}`;
    const curMonthKey = DateUtil.getMonthKey(now);
    const monthCount = state.transactions.filter((t) => DateUtil.getMonthKey(t.date) === curMonthKey).length;
    $('#kpi-tx-count').textContent = `${monthCount} 笔`;

    // KPI 4: 本月智能洞察（动态计算 2 条真实结论）
    const insights = computeSmartInsights(health, now);
    $('#kpi-insights-list').innerHTML = insights
      .map(
        (ins) => `
          <div class="insight-row">
            <span class="insight-ico">${ins.icon}</span>
            <span>${ins.html}</span>
          </div>
        `
      )
      .join('');
  }

  function computeSmartInsights(health, now) {
    const s = health.summary;
    const list = [];

    if (s.topCategory) {
      const pct = (s.topCategory.ratio * 100).toFixed(1);
      list.push({
        icon: s.topCategory.cat.emoji,
        html: `最大开销：<strong>${escapeHtml(s.topCategory.cat.name)}</strong>占本月 <strong>${pct}%</strong>（¥${NLP.formatMoney(s.topCategory.total)}）`
      });
    } else {
      list.push({
        icon: '✨',
        html: '本月暂无支出记录，点击上方<strong>极速体验芯片</strong>立刻试记'
      });
    }

    // 计算近7天 vs 前7天对比
    let last7 = 0;
    let prev7 = 0;
    const todayStr = DateUtil.formatDate(now);
    const d7Str = DateUtil.formatDate(DateUtil.addDays(now, -6));
    const d14Str = DateUtil.formatDate(DateUtil.addDays(now, -13));
    state.transactions.forEach((t) => {
      if (t.type !== 'expense') return;
      if (t.date >= d7Str && t.date <= todayStr) last7 += Number(t.amount || 0);
      else if (t.date >= d14Str && t.date < d7Str) prev7 += Number(t.amount || 0);
    });

    if (prev7 > 10 && last7 > 0) {
      const diffPct = Math.round(((last7 - prev7) / prev7) * 100);
      if (diffPct > 5) {
        list.push({
          icon: '📈',
          html: `近 7 天支出比前一周<strong>多花 ${diffPct}%</strong>，建议适当控制弹性开销`
        });
      } else if (diffPct < -5) {
        list.push({
          icon: '🌿',
          html: `近 7 天比前一周<strong>省下 ${Math.abs(diffPct)}%</strong>，已连续记账 <strong>${s.streak} 天</strong>`
        });
      } else {
        list.push({
          icon: '🎯',
          html: `近两周消费节奏极其平稳，已连续记录 <strong>${s.streak} 天</strong>`
        });
      }
    } else {
      list.push({
        icon: '🔥',
        html: `已连续记账 <strong>${s.streak} 天</strong>，本月预算剩余 <strong>${NLP.formatMoney(Math.max(0, s.remainingBudget), true)}</strong>`
      });
    }

    return list;
  }

  /* ------------------------------ 总览图表渲染 ------------------------------ */
  function renderOverviewCharts(animate) {
    const now = new Date();
    const curMonthKey = DateUtil.getMonthKey(now);

    // 1. 支出分类环形图数据
    const monthExpenses = state.transactions.filter(
      (t) => t.type === 'expense' && DateUtil.getMonthKey(t.date) === curMonthKey
    );
    const catAgg = {};
    let totalMonthExp = 0;
    monthExpenses.forEach((t) => {
      const amt = Number(t.amount || 0);
      catAgg[t.category] = NLP.roundMoney((catAgg[t.category] || 0) + amt);
      totalMonthExp = NLP.roundMoney(totalMonthExp + amt);
    });

    const donutItems = Object.entries(catAgg)
      .map(([id, total]) => {
        const cat = Categories.get(id);
        return {
          id,
          name: cat.name,
          emoji: cat.emoji,
          color: cat.color,
          darkColor: cat.darkColor,
          total,
          pct: totalMonthExp > 0 ? (total / totalMonthExp) * 100 : 0
        };
      })
      .sort((a, b) => b.total - a.total);

    if (donutChart) {
      donutChart.setData(donutItems, totalMonthExp, ui.chartFilterCat, animate);
    }
    renderDonutLegend(donutItems);

    // 2. 每日收支趋势折线面积图
    const daysInMonth = DateUtil.getDaysInMonth(now.getFullYear(), now.getMonth() + 1);
    const dailyBudget = state.monthlyBudget / daysInMonth;
    const series = [];

    const txByDate = {};
    state.transactions.forEach((t) => {
      if (!txByDate[t.date]) txByDate[t.date] = { expense: 0, income: 0, count: 0 };
      if (t.type === 'expense') txByDate[t.date].expense = NLP.roundMoney(txByDate[t.date].expense + Number(t.amount || 0));
      else txByDate[t.date].income = NLP.roundMoney(txByDate[t.date].income + Number(t.amount || 0));
      txByDate[t.date].count += 1;
    });

    if (ui.trendRange === '14d') {
      for (let i = 13; i >= 0; i--) {
        const d = DateUtil.addDays(now, -i);
        const ds = DateUtil.formatDate(d);
        const agg = txByDate[ds] || { expense: 0, income: 0, count: 0 };
        series.push({
          date: ds,
          shortLabel: `${d.getMonth() + 1}/${d.getDate()}`,
          fullLabel: `${d.getMonth() + 1}月${d.getDate()}日 ${DateUtil.getWeekdayCN(d)}`,
          ...agg
        });
      }
    } else {
      const y = now.getFullYear();
      const m = now.getMonth() + 1;
      const maxDay = Math.max(now.getDate(), 7);
      for (let day = 1; day <= Math.min(daysInMonth, maxDay); day++) {
        const d = new Date(y, m - 1, day);
        const ds = DateUtil.formatDate(d);
        const agg = txByDate[ds] || { expense: 0, income: 0, count: 0 };
        series.push({
          date: ds,
          shortLabel: `${day}日`,
          fullLabel: `${m}月${day}日 ${DateUtil.getWeekdayCN(d)}`,
          ...agg
        });
      }
    }

    if (trendChart) {
      trendChart.setData(series, dailyBudget, animate);
    }
  }

  function renderDonutLegend(items) {
    const container = $('#donut-legend');
    const clearBtn = $('#btn-clear-chart-filter');
    clearBtn.classList.toggle('hidden', !ui.chartFilterCat);

    if (!items.length) {
      container.innerHTML = `<div class="empty-state" style="padding:20px 8px;"><div class="empty-state-title">本月暂无支出分类</div></div>`;
      return;
    }

    const isDark = state.theme === 'dark';
    container.innerHTML = items
      .map((item) => {
        const dotColor = isDark ? (item.darkColor || item.color) : item.color;
        const selected = ui.chartFilterCat === item.id ? 'selected' : '';
        return `
          <div class="legend-row ${selected}" data-cat="${item.id}" role="button" tabindex="0">
            <span class="legend-dot" style="background:${dotColor}"></span>
            <div class="legend-main">
              <span class="legend-name">${item.emoji} ${escapeHtml(item.name)}</span>
              <span class="legend-pct num">${item.pct.toFixed(1)}%</span>
            </div>
            <span class="legend-amt num">¥${NLP.formatMoney(item.total)}</span>
          </div>
        `;
      })
      .join('');

    container.querySelectorAll('.legend-row').forEach((row) => {
      const catId = row.dataset.cat;
      row.addEventListener('mouseenter', () => {
        if (donutChart) donutChart.setExternalHover(catId);
      });
      row.addEventListener('mouseleave', () => {
        if (donutChart) donutChart.setExternalHover(null);
      });
      row.addEventListener('click', () => toggleChartCategoryFilter(catId));
    });
  }

  function highlightLegendRow(catId) {
    $$('#donut-legend .legend-row').forEach((row) => {
      row.classList.toggle('hovered', !!catId && row.dataset.cat === catId);
    });
  }

  function toggleChartCategoryFilter(catId) {
    SoundFX.tick();
    ui.chartFilterCat = ui.chartFilterCat === catId ? null : catId;
    if (ui.chartFilterCat) {
      ui.filterCategory = ui.chartFilterCat;
      $('#filter-category').value = ui.chartFilterCat;
    } else {
      ui.filterCategory = 'all';
      $('#filter-category').value = 'all';
    }
    renderOverviewCharts(false);
    renderLedger();
  }

  /* ------------------------------ 账单流水管理中心 ------------------------------ */
  function populateCategoryFilterSelect() {
    const sel = $('#filter-category');
    const prev = sel.value || 'all';
    const expCats = Categories.byType('expense');
    const incCats = Categories.byType('income');
    sel.innerHTML = `
      <option value="all">全部分类</option>
      <optgroup label="支出分类">
        ${expCats.map((c) => `<option value="${c.id}">${c.emoji} ${c.name}</option>`).join('')}
      </optgroup>
      <optgroup label="收入分类">
        ${incCats.map((c) => `<option value="${c.id}">${c.emoji} ${c.name}</option>`).join('')}
      </optgroup>
    `;
    sel.value = prev;
  }

  function renderLedger() {
    const q = ui.filterSearch.trim().toLowerCase();
    const activeCat = ui.chartFilterCat || (ui.filterCategory !== 'all' ? ui.filterCategory : null);

    // 联动筛选胶囊
    const chipEl = $('#active-chart-chip');
    if (ui.chartFilterCat) {
      const c = Categories.get(ui.chartFilterCat);
      $('#active-chart-chip-text').textContent = `图表联动：${c.emoji} ${c.name}`;
      chipEl.classList.remove('hidden');
    } else {
      chipEl.classList.add('hidden');
    }

    let list = state.transactions.filter((t) => {
      if (ui.filterType !== 'all' && t.type !== ui.filterType) return false;
      if (activeCat && t.category !== activeCat) return false;
      if (q) {
        const cat = Categories.get(t.category);
        const hay = `${t.note} ${cat.name} ${t.date} ${t.amount}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (ui.filterSort === 'amount_desc') {
      list.sort((a, b) => Number(b.amount) - Number(a.amount));
    } else if (ui.filterSort === 'amount_asc') {
      list.sort((a, b) => Number(a.amount) - Number(b.amount));
    } else {
      list.sort((a, b) => {
        if (a.date !== b.date) return b.date.localeCompare(a.date);
        return (b.createdAt || 0) - (a.createdAt || 0);
      });
    }

    const totalExp = NLP.roundMoney(list.filter((t) => t.type === 'expense').reduce((s, t) => s + Number(t.amount), 0));
    const totalInc = NLP.roundMoney(list.filter((t) => t.type === 'income').reduce((s, t) => s + Number(t.amount), 0));

    $('#ledger-count-badge').textContent = `${list.length} 笔`;
    $('#ledger-filtered-summary').innerHTML = `
      <span>支出 <strong class="t-exp">¥${NLP.formatMoneyFixed(totalExp)}</strong></span>
      <span>收入 <strong class="t-inc">¥${NLP.formatMoneyFixed(totalInc)}</strong></span>
    `;

    const clearLedgerBtn = $('#btn-clear-ledger');
    if (clearLedgerBtn) {
      clearLedgerBtn.classList.toggle('hidden', state.transactions.length === 0);
    }

    const container = $('#ledger-list');
    if (list.length === 0) {
      if (state.transactions.length === 0) {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-ico">✨</div>
            <div class="empty-state-title">账本已就绪，开始记录你的第一笔吧</div>
            <div>在顶部输入一句话（如「二食堂黄焖鸡 16.5」）即可一秒入账</div>
            <button class="empty-state-action" id="btn-empty-load-demo" type="button">✨ 或载入校园演示数据先看看效果</button>
          </div>
        `;
        const demoBtn = $('#btn-empty-load-demo');
        if (demoBtn) demoBtn.addEventListener('click', restoreDemoData);
      } else {
        container.innerHTML = `
          <div class="empty-state">
            <div class="empty-state-ico">🧾</div>
            <div class="empty-state-title">没有符合条件的账单记录</div>
            <div>试试清空筛选条件，或在顶部输入一句话闪电记一笔</div>
          </div>
        `;
      }
      return;
    }

    const isDark = state.theme === 'dark';
    const refNow = new Date();

    // 当按日期排序时按天分组；按金额排序时以平铺列表展示
    if (ui.filterSort === 'date_desc') {
      const groups = [];
      const groupMap = {};
      list.forEach((tx) => {
        if (!groupMap[tx.date]) {
          groupMap[tx.date] = { date: tx.date, items: [], exp: 0, inc: 0 };
          groups.push(groupMap[tx.date]);
        }
        groupMap[tx.date].items.push(tx);
        if (tx.type === 'expense') groupMap[tx.date].exp = NLP.roundMoney(groupMap[tx.date].exp + Number(tx.amount));
        else groupMap[tx.date].inc = NLP.roundMoney(groupMap[tx.date].inc + Number(tx.amount));
      });

      container.innerHTML = groups
        .map((g) => {
          const sumParts = [];
          if (g.exp > 0) sumParts.push(`<span>支出 ¥${NLP.formatMoneyFixed(g.exp)}</span>`);
          if (g.inc > 0) sumParts.push(`<span style="color:var(--emerald)">收入 +¥${NLP.formatMoneyFixed(g.inc)}</span>`);
          return `
            <div class="day-group">
              <div class="day-group-head">
                <span>${escapeHtml(DateUtil.formatFriendlyDate(g.date, refNow))}</span>
                <div class="day-group-sum num">${sumParts.join('')}</div>
              </div>
              ${g.items.map((tx) => renderTxRow(tx, isDark, false)).join('')}
            </div>
          `;
        })
        .join('');
    } else {
      container.innerHTML = `<div class="day-group">${list.map((tx) => renderTxRow(tx, isDark, true)).join('')}</div>`;
    }

    // 绑定编辑与删除
    container.querySelectorAll('.tx-act-btn.edit').forEach((btn) => {
      btn.addEventListener('click', () => openTxModal(btn.dataset.id));
    });
    container.querySelectorAll('.tx-act-btn.del').forEach((btn) => {
      btn.addEventListener('click', () => deleteTransactionWithUndo(btn.dataset.id));
    });
  }

  function renderTxRow(tx, isDark, showDate) {
    const cat = Categories.get(tx.category);
    const bg = isDark ? cat.bgDark : cat.bgLight;
    const fg = isDark ? (cat.darkColor || cat.color) : cat.color;
    const sign = tx.type === 'income' ? '+' : '-';

    return `
      <div class="tx-row" data-id="${escapeHtml(tx.id)}">
        <div class="tx-avatar" style="background:${bg}">${cat.emoji}</div>
        <div class="tx-main">
          <div class="tx-note">${escapeHtml(tx.note || cat.name)}</div>
          <div class="tx-meta">
            <span class="tx-cat-tag" style="background:${bg};color:${fg}">${escapeHtml(cat.name)}</span>
            ${showDate ? `<span class="num">${escapeHtml(tx.date)}</span>` : ''}
          </div>
        </div>
        <div class="tx-amount num ${tx.type}">${sign}¥${NLP.formatMoneyFixed(tx.amount)}</div>
        <div class="tx-actions">
          <button class="tx-act-btn edit" data-id="${escapeHtml(tx.id)}" type="button" title="编辑">✎</button>
          <button class="tx-act-btn del" data-id="${escapeHtml(tx.id)}" type="button" title="删除">✕</button>
        </div>
      </div>
    `;
  }

  function deleteTransactionWithUndo(id) {
    const idx = state.transactions.findIndex((t) => t.id === id);
    if (idx === -1) return;
    const [removed] = state.transactions.splice(idx, 1);
    saveState();
    SoundFX.undo();
    renderAll(false);

    showToast(`已删除「${removed.note}」¥${NLP.formatMoneyFixed(removed.amount)}`, {
      undoLabel: '撤销删除',
      onUndo: () => {
        state.transactions.splice(Math.min(idx, state.transactions.length), 0, removed);
        saveState();
        renderAll(false);
        showToast('已恢复该笔账单');
      }
    });
  }

  /* ==========================================================================
   * 视图 2：消费体检站 — 五维雷达 + AI 诊断处方 + 奶茶复利模拟器
   * ========================================================================== */
  function renderHealthView(animate) {
    const health = NLP.evaluateFinancialHealth(state.transactions, state.monthlyBudget, new Date());

    animateValue($('#health-page-score'), health.score, (v) => String(Math.round(v)), 480);
    const badge = $('#health-page-grade');
    badge.textContent = health.grade.label;
    badge.className = `grade-badge ${health.grade.tone}`;
    $('#health-grade-desc').textContent = health.grade.desc;

    if (radarChart) {
      radarChart.setData(health.dimensions, animate);
    }

    // 5 维迷你指标条
    $('#dimension-bars').innerHTML = health.dimensions
      .map(
        (d) => `
          <div class="dim-mini" title="${escapeHtml(d.detail)}">
            <div class="dim-mini-name">${escapeHtml(d.label)}</div>
            <div class="dim-mini-val num">${d.score}</div>
            <div class="dim-mini-bar">
              <div class="dim-mini-fill" style="width:${d.score}%"></div>
            </div>
          </div>
        `
      )
      .join('');

    // 诊断处方卡片
    $('#rx-list').innerHTML = health.prescriptions
      .map(
        (rx) => `
          <div class="rx-card ${rx.severity}">
            <div class="rx-head">
              <span class="rx-tag">${escapeHtml(rx.tag)}</span>
              <span class="rx-metric num">${escapeHtml(rx.metric)}</span>
            </div>
            <h3 class="rx-title">${escapeHtml(rx.title)}</h3>
            <p class="rx-body">${escapeHtml(rx.body)}</p>
          </div>
        `
      )
      .join('');

    renderSimulator();
  }

  function renderSimulator() {
    const freq = Number($('#sim-freq').value || 3);
    const price = Number($('#sim-price').value || 20);
    const weeks = ui.simWeeks;
    const periodNames = { 18: '1 学期 (18周)', 52: '1 学年 (52周)', 208: '大学 4 年 (208周)' };

    const totalTimes = freq * weeks;
    const totalSaved = NLP.roundMoney(totalTimes * price);
    const dailySave = NLP.roundMoney((freq * price) / 7);
    const dreams = NLP.getDreamMilestones(totalSaved);

    $('#sim-freq-val').textContent = `${freq} 次 / 周`;
    $('#sim-price-val').textContent = `¥${price}`;
    $('#sim-period-label').textContent = `${periodNames[weeks] || weeks + '周'}累计可攒下`;
    $('#sim-total-saved').textContent = `¥${NLP.formatMoney(totalSaved)}`;
    $('#sim-footnote').innerHTML = `累计坚持 <strong class="num">${totalTimes}</strong> 次 · 日均仅需存 <strong class="num">¥${NLP.formatMoney(dailySave)}</strong>`;

    $('#sim-dreams-grid').innerHTML = dreams.picks
      .map(
        (p) => `
          <div class="dream-chip">
            <span>${p.emoji}</span>
            <span>${escapeHtml(p.name)}</span>
            <span class="dream-count num">×${p.count}</span>
          </div>
        `
      )
      .join('');

    $('#sim-leftover').textContent = dreams.leftover >= 20
      ? `还额外结余 ¥${NLP.formatMoney(dreams.leftover)} 零花钱`
      : '';
  }

  /* ==========================================================================
   * 视图 3：宿舍 / 聚餐 AA 速算
   * ========================================================================== */
  function renderQuickAASharedFees() {
    const listEl = $('#aa-shared-fees-list');
    if (!listEl) return;
    if (ui.aaSharedFees.length === 0) {
      listEl.innerHTML = `<div style="font-size:12px;color:var(--text-muted);padding:4px 2px;">暂无其他共同费用，可点上方快捷标签或「+ 添加费用」加入路费、酒水等</div>`;
      return;
    }
    listEl.innerHTML = ui.aaSharedFees
      .map(
        (fee, idx) => `
          <div class="extra-row" data-idx="${idx}">
            <input type="text" class="input-control fee-name" value="${escapeHtml(fee.name)}" placeholder="费用名，如：打车路费">
            <input type="number" class="input-control fee-amt num" min="0" step="0.01" value="${fee.amount === '' ? '' : fee.amount}" placeholder="金额 ¥">
            <button type="button" class="tx-act-btn del fee-del" title="移除">✕</button>
          </div>
        `
      )
      .join('');

    listEl.querySelectorAll('.extra-row').forEach((row) => {
      const idx = Number(row.dataset.idx);
      row.querySelector('.fee-name').addEventListener('input', (e) => {
        ui.aaSharedFees[idx].name = e.target.value;
        renderQuickAA();
      });
      row.querySelector('.fee-amt').addEventListener('input', (e) => {
        ui.aaSharedFees[idx].amount = e.target.value === '' ? '' : Math.max(0, Number(e.target.value || 0));
        renderQuickAA();
      });
      row.querySelector('.fee-del').addEventListener('click', () => {
        ui.aaSharedFees.splice(idx, 1);
        renderQuickAASharedFees();
        renderQuickAA();
      });
    });
  }

  function renderQuickAAExtras() {
    const listEl = $('#aa-extras-list');
    if (ui.aaExtras.length === 0) {
      listEl.innerHTML = `<div style="font-size:12px;color:var(--text-muted);padding:4px 2px;">暂无个人额外加点（所有人均摊最终总实付）</div>`;
      return;
    }
    listEl.innerHTML = ui.aaExtras
      .map(
        (ex, idx) => `
          <div class="extra-row" data-idx="${idx}">
            <input type="text" class="input-control ex-name" value="${escapeHtml(ex.name)}" placeholder="同学姓名，如：张伟">
            <input type="number" class="input-control ex-amt num" min="0" step="0.01" value="${ex.amount}" placeholder="额外 ¥">
            <button type="button" class="tx-act-btn del ex-del" title="移除">✕</button>
          </div>
        `
      )
      .join('');

    listEl.querySelectorAll('.extra-row').forEach((row) => {
      const idx = Number(row.dataset.idx);
      row.querySelector('.ex-name').addEventListener('input', (e) => {
        ui.aaExtras[idx].name = e.target.value;
        renderQuickAA();
      });
      row.querySelector('.ex-amt').addEventListener('input', (e) => {
        ui.aaExtras[idx].amount = Math.max(0, Number(e.target.value || 0));
        renderQuickAA();
      });
      row.querySelector('.ex-del').addEventListener('click', () => {
        ui.aaExtras.splice(idx, 1);
        renderQuickAAExtras();
        renderQuickAA();
      });
    });
  }

  function renderQuickAA() {
    const title = $('#aa-title').value;
    const total = Math.max(0, Number($('#aa-total').value || 0));
    const discount = Math.max(0, Number($('#aa-discount').value || 0));
    const people = Math.max(1, Math.floor(Number($('#aa-people').value || 1)));

    const res = NLP.formatQuickSplitText({
      title,
      total,
      discount,
      people,
      sharedFees: ui.aaSharedFees,
      extras: ui.aaExtras
    });

    $('#aa-res-net').textContent = `¥${NLP.formatMoneyFixed(res.netTotal)}`;
    $('#aa-res-per').textContent = `¥${NLP.formatMoneyFixed(res.basePerPerson)}`;
    const sharedEl = $('#aa-res-shared');
    if (sharedEl) sharedEl.textContent = `¥${NLP.formatMoneyFixed(res.sharedFeeSum)}`;
    $('#aa-res-extra').textContent = `¥${NLP.formatMoneyFixed(res.extraSum)}`;
    $('#aa-quick-copy-text').textContent = res.text;

    const validShared = ui.aaSharedFees.filter((f) => Number(f.amount) > 0);
    const validExtras = ui.aaExtras.filter((e) => Number(e.amount) > 0);
    const breakdownHtml = [];
    if (validShared.length > 0) {
      validShared.forEach((f) => {
        const perFee = NLP.roundMoney(Number(f.amount) / people);
        breakdownHtml.push(`
          <div class="extra-summary-item shared-fee-summary">
            <span><strong>${escapeHtml((f.name || '其他共同费用').trim())}</strong>（全员 ${people} 人均摊，人均 ¥${NLP.formatMoneyFixed(perFee)}）</span>
            <strong class="num">+¥${NLP.formatMoneyFixed(f.amount)}</strong>
          </div>
        `);
      });
    }
    validExtras.forEach((e) => {
      const sum = NLP.roundMoney(res.basePerPerson + Number(e.amount));
      breakdownHtml.push(`
        <div class="extra-summary-item">
          <span><strong>${escapeHtml(e.name || '加点同学')}</strong>（基础 ¥${NLP.formatMoneyFixed(res.basePerPerson)} + 额外 ¥${NLP.formatMoneyFixed(e.amount)}）</span>
          <strong class="num">应付 ¥${NLP.formatMoneyFixed(sum)}</strong>
        </div>
      `);
    });
    $('#aa-extra-breakdown').innerHTML = breakdownHtml.join('');

    return res;
  }

  function renderDormAA() {
    const result = NLP.calculateMinTransfers(state.dormMembers);

    // 成员编辑列表（避免输入时失焦：仅当成员数量变化或显式重建时重建 DOM，否则更新净差额徽章）
    const listEl = $('#dorm-members-list');
    const existingRows = listEl.querySelectorAll('.dorm-member-row');
    const needRebuild = existingRows.length !== state.dormMembers.length;

    if (needRebuild) {
      listEl.innerHTML = state.dormMembers
        .map((m, idx) => {
          const initial = (m.name || '?').trim().slice(0, 1);
          return `
            <div class="dorm-member-row" data-idx="${idx}">
              <div class="member-avatar">${escapeHtml(initial)}</div>
              <input type="text" class="input-control dm-name" value="${escapeHtml(m.name)}" placeholder="姓名">
              <input type="text" class="input-control dm-note" value="${escapeHtml(m.note || '')}" placeholder="垫付明细（如电费/水费）">
              <input type="number" class="input-control dm-paid num" min="0" step="0.01" value="${m.paid}" placeholder="¥0">
              <button type="button" class="tx-act-btn del dm-del" title="删除成员">✕</button>
              <div class="dorm-member-sub">
                <span class="dm-share-text num"></span>
                <span class="net-pill dm-net-pill num"></span>
              </div>
            </div>
          `;
        })
        .join('');

      listEl.querySelectorAll('.dorm-member-row').forEach((row) => {
        const idx = Number(row.dataset.idx);
        row.querySelector('.dm-name').addEventListener('input', (e) => {
          state.dormMembers[idx].name = e.target.value;
          row.querySelector('.member-avatar').textContent = (e.target.value || '?').trim().slice(0, 1);
          saveState();
          updateDormOutputsOnly();
        });
        row.querySelector('.dm-note').addEventListener('input', (e) => {
          state.dormMembers[idx].note = e.target.value;
          saveState();
        });
        row.querySelector('.dm-paid').addEventListener('input', (e) => {
          state.dormMembers[idx].paid = Math.max(0, Number(e.target.value || 0));
          saveState();
          updateDormOutputsOnly();
        });
        row.querySelector('.dm-del').addEventListener('click', () => {
          if (state.dormMembers.length <= 2) {
            showToast('宿舍公费清算至少需要 2 位成员');
            return;
          }
          state.dormMembers.splice(idx, 1);
          saveState();
          renderDormAA();
        });
      });
    }

    updateDormOutputsOnly(result);
  }

  function updateDormOutputsOnly(precomputed) {
    const result = precomputed || NLP.calculateMinTransfers(state.dormMembers);

    // 更新每行的应付/净差额标签
    $$('#dorm-members-list .dorm-member-row').forEach((row, idx) => {
      const b = result.balances[idx];
      if (!b) return;
      row.querySelector('.dm-share-text').textContent = `均摊应付 ¥${NLP.formatMoneyFixed(b.share)}`;
      const pill = row.querySelector('.dm-net-pill');
      if (b.net > 0.005) {
        pill.textContent = `应收 +¥${NLP.formatMoneyFixed(b.net)}`;
        pill.className = 'net-pill dm-net-pill pos num';
      } else if (b.net < -0.005) {
        pill.textContent = `需补 -¥${NLP.formatMoneyFixed(-b.net)}`;
        pill.className = 'net-pill dm-net-pill neg num';
      } else {
        pill.textContent = '已结清';
        pill.className = 'net-pill dm-net-pill zero num';
      }
    });

    $('#dorm-res-total').textContent = `¥${NLP.formatMoneyFixed(result.total)}`;
    $('#dorm-res-per').textContent = `¥${NLP.formatMoneyFixed(result.perPerson)}`;
    $('#dorm-res-count').textContent = `${result.transfers.length} 笔`;
    $('#dorm-saved-badge').textContent = result.savedCount > 0
      ? `相比两两互转省去 ${result.savedCount} 笔`
      : '最优清算';

    const flowEl = $('#dorm-transfer-list');
    if (result.transfers.length === 0) {
      flowEl.innerHTML = `
        <div class="empty-state" style="padding:26px 12px;">
          <div class="empty-state-ico">🤝</div>
          <div class="empty-state-title">当前各人垫付完全均衡，无需互相转账！</div>
        </div>
      `;
    } else {
      flowEl.innerHTML = result.transfers
        .map(
          (t) => `
            <div class="transfer-card">
              <div class="transfer-person">
                <span class="transfer-role pay">付</span>
                <span>${escapeHtml(t.from)}</span>
              </div>
              <div class="transfer-arrow-pill num">
                <span>¥${NLP.formatMoneyFixed(t.amount)}</span>
                <span>→</span>
              </div>
              <div class="transfer-person to">
                <span>${escapeHtml(t.to)}</span>
                <span class="transfer-role recv">收</span>
              </div>
            </div>
          `
        )
        .join('');
    }
  }

  /* ==========================================================================
   * 视图 4：心愿攒钱罐 (Wishlist Goals)
   * ========================================================================== */
  function renderGoalsView() {
    const goals = state.goals || [];
    const totalSaved = NLP.roundMoney(goals.reduce((s, g) => s + Number(g.saved || 0), 0));
    const totalTarget = NLP.roundMoney(goals.reduce((s, g) => s + Number(g.target || 0), 0));
    const achieved = goals.filter((g) => Number(g.saved) >= Number(g.target)).length;
    const overallPct = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

    $('#goals-total-saved').textContent = `¥${NLP.formatMoney(totalSaved)}`;
    $('#goals-total-target').textContent = `¥${NLP.formatMoney(totalTarget)}`;
    $('#goals-achieved-count').textContent = `${achieved} / ${goals.length}`;
    $('#goals-overall-pct').textContent = `${overallPct}%`;

    const grid = $('#goals-grid');
    if (goals.length === 0) {
      grid.innerHTML = `
        <article class="card" style="grid-column:1 / -1;">
          <div class="empty-state">
            <div class="empty-state-ico">🎯</div>
            <div class="empty-state-title">还没有心愿罐</div>
            <div>点击右上角「新建心愿罐」，或去消费体检站的省钱计算器一键导入梦想目标！</div>
          </div>
        </article>
      `;
      return;
    }

    grid.innerHTML = goals
      .map((g) => {
        const target = Math.max(1, Number(g.target || 1));
        const saved = Math.max(0, Number(g.saved || 0));
        const pct = Math.min(100, Math.round((saved / target) * 100));
        const remain = Math.max(0, NLP.roundMoney(target - saved));
        const done = saved >= target;

        return `
          <article class="card goal-card ${done ? 'achieved' : ''}" style="--goal-accent:${escapeHtml(g.color || '#0D9488')}">
            <div class="goal-head">
              <div class="goal-id-group">
                <div class="goal-emoji-badge">${escapeHtml(g.emoji || '🎯')}</div>
                <div>
                  <h3 class="goal-title">${escapeHtml(g.title)}</h3>
                  <p class="goal-note">${escapeHtml(g.note || '向着目标稳步前进')}</p>
                </div>
              </div>
              <div class="goal-tools">
                ${done ? `<span class="achieved-ribbon">🏆 已达成</span>` : ''}
                <button class="tx-act-btn goal-edit" data-id="${escapeHtml(g.id)}" type="button" title="编辑心愿">✎</button>
                <button class="tx-act-btn del goal-del" data-id="${escapeHtml(g.id)}" type="button" title="删除心愿">✕</button>
              </div>
            </div>

            <div>
              <div class="goal-nums">
                <div>
                  <span class="goal-saved num">¥${NLP.formatMoney(saved)}</span>
                  <span class="goal-target num">/ ¥${NLP.formatMoney(target)}</span>
                </div>
                <span class="goal-pct num">${pct}%</span>
              </div>
              <div class="goal-progress-track" style="margin-top:10px;">
                <div class="goal-progress-fill" style="width:${pct}%"></div>
              </div>
            </div>

            <div class="goal-footer">
              <span class="goal-remain num">
                ${done ? '🎉 恭喜圆梦！超额也可以继续存' : `距目标还差 <strong>¥${NLP.formatMoney(remain)}</strong>`}
              </span>
              <button class="btn ${done ? 'btn-ghost' : 'btn-primary'} btn-xs goal-deposit-btn" data-id="${escapeHtml(g.id)}" type="button">
                + 存一笔
              </button>
            </div>
          </article>
        `;
      })
      .join('');

    grid.querySelectorAll('.goal-deposit-btn').forEach((btn) => {
      btn.addEventListener('click', () => openDepositModal(btn.dataset.id));
    });
    grid.querySelectorAll('.goal-edit').forEach((btn) => {
      btn.addEventListener('click', () => openGoalModal(btn.dataset.id));
    });
    grid.querySelectorAll('.goal-del').forEach((btn) => {
      btn.addEventListener('click', () => deleteGoalWithUndo(btn.dataset.id));
    });
  }

  function deleteGoalWithUndo(id) {
    const idx = state.goals.findIndex((g) => g.id === id);
    if (idx === -1) return;
    const [removed] = state.goals.splice(idx, 1);
    saveState();
    SoundFX.undo();
    renderGoalsView();
    showToast(`已移除心愿「${removed.title}」`, {
      undoLabel: '撤销',
      onUndo: () => {
        state.goals.splice(Math.min(idx, state.goals.length), 0, removed);
        saveState();
        renderGoalsView();
      }
    });
  }

  /* ==========================================================================
   * 弹窗逻辑：账单编辑 / 预算 / 心愿罐 / 存入心愿
   * ========================================================================== */
  let modalTxType = 'expense';
  let modalTxCat = 'food';

  function renderTxModalCategories() {
    const cats = Categories.byType(modalTxType);
    if (!cats.some((c) => c.id === modalTxCat)) {
      modalTxCat = cats[0].id;
    }
    $('#tx-cat-grid').innerHTML = cats
      .map(
        (c) => `
          <button type="button" class="cat-pick-btn ${c.id === modalTxCat ? 'active' : ''}" data-cat="${c.id}">
            <span class="cp-ico">${c.emoji}</span>
            <span>${escapeHtml(c.name)}</span>
          </button>
        `
      )
      .join('');

    $$('#tx-cat-grid .cat-pick-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        modalTxCat = btn.dataset.cat;
        SoundFX.tick();
        renderTxModalCategories();
      });
    });
  }

  function openTxModal(editId) {
    const existing = editId ? state.transactions.find((t) => t.id === editId) : null;
    if (existing) {
      $('#modal-tx-title').textContent = '编辑账单';
      $('#btn-tx-save').textContent = '保存修改';
      $('#tx-id').value = existing.id;
      modalTxType = existing.type;
      modalTxCat = existing.category;
      $('#tx-amount').value = existing.amount;
      $('#tx-date').value = existing.date;
      $('#tx-note').value = existing.note;
    } else {
      $('#modal-tx-title').textContent = '记一笔';
      $('#btn-tx-save').textContent = '保存账单';
      $('#tx-id').value = '';
      modalTxType = 'expense';
      modalTxCat = 'food';
      $('#tx-amount').value = '';
      $('#tx-date').value = DateUtil.formatDate(new Date());
      $('#tx-note').value = '';
    }

    $$('#tx-type-switch .ts-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.type === modalTxType);
    });
    renderTxModalCategories();
    openModal('modal-tx');
    setTimeout(() => $('#tx-amount').focus(), 120);
  }

  function openBudgetModal() {
    $('#budget-input').value = state.monthlyBudget;
    openModal('modal-budget');
    setTimeout(() => $('#budget-input').select(), 120);
  }

  function openGoalModal(editId) {
    const existing = editId ? state.goals.find((g) => g.id === editId) : null;
    const emoji = existing ? existing.emoji : '🎧';
    const color = existing ? existing.color : '#0D9488';

    $('#modal-goal-title').textContent = existing ? '编辑心愿罐' : '新建心愿罐';
    $('#goal-id').value = existing ? existing.id : '';
    $('#goal-title').value = existing ? existing.title : '';
    $('#goal-target').value = existing ? existing.target : '';
    $('#goal-saved').value = existing ? existing.saved : 0;
    $('#goal-note').value = existing ? (existing.note || '') : '';

    $$('#goal-emoji-picker .emoji-opt').forEach((b) => b.classList.toggle('active', b.dataset.emoji === emoji));
    $$('#goal-color-picker .color-swatch').forEach((b) => b.classList.toggle('active', b.dataset.color === color));

    openModal('modal-goal');
    setTimeout(() => $('#goal-title').focus(), 120);
  }

  function openDepositModal(goalId) {
    const g = state.goals.find((x) => x.id === goalId);
    if (!g) return;
    const remain = Math.max(0, NLP.roundMoney(Number(g.target) - Number(g.saved)));
    $('#deposit-goal-id').value = g.id;
    $('#deposit-modal-title').textContent = `存入「${g.title}」`;
    $('#deposit-goal-summary').innerHTML = `
      <span>${escapeHtml(g.emoji)} 已存 <strong class="num">¥${NLP.formatMoney(g.saved)}</strong> / ¥${NLP.formatMoney(g.target)}</span>
      <span class="num" style="color:var(--brand);font-weight:700;">${remain > 0 ? `还差 ¥${NLP.formatMoney(remain)}` : '已达成 🎉'}</span>
    `;
    $('#deposit-amount').value = remain > 0 && remain <= 100 ? remain : 50;
    $('#deposit-sync-ledger').checked = false;
    const fillBtn = $('#btn-deposit-fill');
    fillBtn.dataset.val = remain > 0 ? remain : 50;
    fillBtn.textContent = remain > 0 ? `补齐剩余 (¥${NLP.formatMoney(remain)})` : '+¥50';
    openModal('modal-deposit');
    setTimeout(() => $('#deposit-amount').select(), 120);
  }

  /* ==========================================================================
   * 导出 CSV (UTF-8-SIG) / 导出 JSON / 导入 JSON / 恢复演示数据
   * ========================================================================== */
  function csvEscape(val) {
    const s = String(val == null ? '' : val);
    if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
    return s;
  }

  function downloadFile(filename, content, mimeType) {
    if (window.QingJiAndroid && typeof window.QingJiAndroid.saveFile === 'function') {
      try {
        const cleanMime = String(mimeType || 'application/octet-stream').split(';')[0].trim();
        if (window.QingJiAndroid.saveFile(filename, cleanMime, content)) return;
      } catch (_) {}
    }
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCSV() {
    const sorted = [...state.transactions].sort((a, b) => b.date.localeCompare(a.date));
    const header = ['日期', '收支类型', '分类', '金额(元)', '备注'];
    const rows = sorted.map((t) => [
      t.date,
      t.type === 'income' ? '收入' : '支出',
      Categories.get(t.category).name,
      Number(t.amount).toFixed(2),
      t.note || ''
    ]);
    const csvBody = [header, ...rows].map((r) => r.map(csvEscape).join(',')).join('\r\n');
    // UTF-8-SIG BOM 确保 Excel 双击打开中文绝不乱码
    const bom = '\uFEFF';
    const fname = `轻记账单_${DateUtil.formatDate(new Date())}.csv`;
    downloadFile(fname, bom + csvBody, 'text/csv;charset=utf-8;');
    SoundFX.success();
    showToast(`已导出 ${sorted.length} 条账单（Excel 友好 UTF-8 CSV）`);
  }

  function exportJSON() {
    const payload = {
      app: 'QingJi',
      exportedAt: new Date().toISOString(),
      ...state
    };
    const fname = `qingji-backup-${DateUtil.formatDate(new Date())}.json`;
    downloadFile(fname, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8;');
    SoundFX.success();
    showToast('已导出完整 JSON 备份文件');
  }

  function importJSONFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        if (!Array.isArray(parsed.transactions)) {
          showToast('备份文件格式不正确：缺少 transactions 账单数组');
          return;
        }
        state.transactions = parsed.transactions;
        if (Number(parsed.monthlyBudget) >= 100) state.monthlyBudget = Number(parsed.monthlyBudget);
        if (Array.isArray(parsed.goals)) state.goals = parsed.goals;
        if (Array.isArray(parsed.dormMembers) && parsed.dormMembers.length >= 2) state.dormMembers = parsed.dormMembers;
        saveState();
        SoundFX.success();
        renderAll(true);
        showToast(`成功恢复 ${state.transactions.length} 条账单与 ${state.goals.length} 个心愿罐`);
      } catch (_) {
        showToast('JSON 解析失败，请确认选择的是轻记备份文件');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function restoreDemoData() {
    const prevSnapshot = JSON.parse(JSON.stringify({
      transactions: state.transactions,
      goals: state.goals,
      dormMembers: state.dormMembers,
      monthlyBudget: state.monthlyBudget,
    }));
    const keepTheme = state.theme;
    const keepSound = state.soundEnabled;
    state = createDefaultState();
    state.theme = keepTheme;
    state.soundEnabled = keepSound;
    ui.chartFilterCat = null;
    ui.filterCategory = 'all';
    ui.filterType = 'all';
    ui.filterSearch = '';
    $('#filter-search').value = '';
    $('#filter-category').value = 'all';
    $$('#filter-type-segment .mini-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.type === 'all'));
    saveState();
    SoundFX.success();
    renderAll(true);
    showToast('✨ 已载入 26 条校园演示收支与心愿示例数据', {
      duration: 6500,
      undoLabel: '撤销',
      onUndo: () => {
        state.transactions = prevSnapshot.transactions;
        state.goals = prevSnapshot.goals;
        state.dormMembers = prevSnapshot.dormMembers;
        state.monthlyBudget = prevSnapshot.monthlyBudget;
        saveState();
        renderAll(true);
        showToast('已恢复载入演示数据前的状态');
      },
    });
  }

  function clearLedgerOnly() {
    if (state.transactions.length === 0) {
      showToast('当前账单流水已经是空的啦');
      return;
    }
    const prevTxs = JSON.parse(JSON.stringify(state.transactions));
    const count = prevTxs.length;
    state.transactions = [];
    ui.chartFilterCat = null;
    ui.filterCategory = 'all';
    ui.filterType = 'all';
    ui.filterSearch = '';
    $('#filter-search').value = '';
    $('#filter-category').value = 'all';
    $$('#filter-type-segment .mini-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.type === 'all'));
    saveState();
    SoundFX.undo();
    renderAll(true);
    showToast(`已清空 ${count} 笔账单流水（心愿罐已保留）`, {
      duration: 8000,
      undoLabel: '撤销恢复',
      onUndo: () => {
        state.transactions = prevTxs;
        saveState();
        renderAll(true);
        showToast(`已恢复 ${count} 笔账单流水`);
      },
    });
  }

  function clearAllDataInstant() {
    const txCount = state.transactions.length;
    const goalCount = state.goals.length;
    if (txCount === 0 && goalCount === 0) {
      showToast('当前账本和心愿罐已经是空的啦');
      return;
    }
    const prevTxs = JSON.parse(JSON.stringify(state.transactions));
    const prevGoals = JSON.parse(JSON.stringify(state.goals));
    state.transactions = [];
    state.goals = [];
    ui.chartFilterCat = null;
    ui.filterCategory = 'all';
    ui.filterType = 'all';
    ui.filterSearch = '';
    $('#filter-search').value = '';
    $('#filter-category').value = 'all';
    $$('#filter-type-segment .mini-seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.type === 'all'));
    saveState();
    SoundFX.undo();
    renderAll(true);
    const parts = [];
    if (txCount > 0) parts.push(`${txCount} 笔账单`);
    if (goalCount > 0) parts.push(`${goalCount} 个心愿罐`);
    showToast(`已一键清空 ${parts.join('与 ')}`, {
      duration: 8000,
      undoLabel: '撤销恢复',
      onUndo: () => {
        state.transactions = prevTxs;
        state.goals = prevGoals;
        saveState();
        renderAll(true);
        showToast('已撤销清空，全部数据已恢复');
      },
    });
  }

  /* ------------------------------ 全局重绘入口 ------------------------------ */
  function renderAll(animateCharts) {
    renderOverviewKPIs();
    renderOverviewCharts(animateCharts);
    renderLedger();
    renderHealthView(animateCharts && ui.activeTab === 'health');
    renderQuickAA();
    renderDormAA();
    renderGoalsView();
  }

  /* ------------------------------ 事件绑定 ------------------------------ */
  function bindEvents() {
    // 顶部品牌与主导航
    $('#brand-home').addEventListener('click', () => switchTab('overview'));
    $$('#main-nav .nav-pill').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });
    window.addEventListener('resize', updateNavSlider);

    // 顶部功能按钮 & 角落演示数据 & 流水清空
    $('#btn-open-add').addEventListener('click', () => openTxModal(null));
    $('#btn-clear-all').addEventListener('click', clearAllDataInstant);
    $('#btn-clear-ledger').addEventListener('click', clearLedgerOnly);
    $('#btn-restore-demo').addEventListener('click', restoreDemoData);
    $('#act-demo-menu').addEventListener('click', () => {
      $('#export-dropdown').classList.remove('open');
      restoreDemoData();
    });

    // 导出/备份下拉菜单
    const dd = $('#export-dropdown');
    $('#btn-export-menu').addEventListener('click', (e) => {
      e.stopPropagation();
      dd.classList.toggle('open');
      $('#btn-export-menu').setAttribute('aria-expanded', dd.classList.contains('open') ? 'true' : 'false');
    });
    document.addEventListener('click', (e) => {
      if (!dd.contains(e.target)) {
        dd.classList.remove('open');
        $('#btn-export-menu').setAttribute('aria-expanded', 'false');
      }
    });
    $('#act-export-csv').addEventListener('click', () => { dd.classList.remove('open'); exportCSV(); });
    $('#act-export-json').addEventListener('click', () => { dd.classList.remove('open'); exportJSON(); });
    $('#act-import-json').addEventListener('click', () => {
      dd.classList.remove('open');
      $('#json-import-input').value = '';
      $('#json-import-input').click();
    });
    $('#json-import-input').addEventListener('change', (e) => {
      importJSONFile(e.target.files[0]);
    });
    $('#act-clear-all').addEventListener('click', () => {
      dd.classList.remove('open');
      clearAllDataInstant();
    });

    // 主题与音效切换
    $('#btn-theme-toggle').addEventListener('click', () => {
      SoundFX.tick();
      applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
    });
    $('#btn-sound-toggle').addEventListener('click', () => {
      state.soundEnabled = !state.soundEnabled;
      saveState();
      applySoundUI();
      if (state.soundEnabled) SoundFX.tick();
      showToast(state.soundEnabled ? '已开启轻触微音效' : '已静音');
    });

    // Spotlight 闪电记账
    const qInput = $('#quick-input');
    const spotlightCard = $('#spotlight-card');
    qInput.addEventListener('focus', () => spotlightCard.classList.add('focused'));
    qInput.addEventListener('blur', () => spotlightCard.classList.remove('focused'));
    qInput.addEventListener('input', () => {
      ui.quickOverrideType = null;
      ui.quickOverrideCat = null;
      renderQuickPreview();
    });
    qInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commitQuickEntry();
      }
    });
    $('#btn-quick-submit').addEventListener('click', commitQuickEntry);

    // 预览条点击微调收支方向 / 循环切换分类
    $('#preview-type').addEventListener('click', () => {
      const p = getEffectiveQuickParse();
      ui.quickOverrideType = p.type === 'expense' ? 'income' : 'expense';
      ui.quickOverrideCat = null;
      SoundFX.tick();
      renderQuickPreview();
    });
    $('#preview-category').addEventListener('click', () => {
      const p = getEffectiveQuickParse();
      const pool = Categories.byType(p.type);
      const curIdx = pool.findIndex((c) => c.id === p.category);
      const next = pool[(curIdx + 1) % pool.length];
      ui.quickOverrideCat = next.id;
      SoundFX.tick();
      renderQuickPreview();
    });

    // 极速体验芯片
    $$('#quick-demo-chips .demo-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        qInput.value = chip.dataset.sample;
        ui.quickOverrideType = null;
        ui.quickOverrideCat = null;
        renderQuickPreview();
        qInput.focus();
        SoundFX.tick();
      });
    });

    // KPI 卡片交互
    $('#kpi-health-card').addEventListener('click', () => switchTab('health'));
    $('#kpi-health-card').addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        switchTab('health');
      }
    });
    $('#btn-edit-budget').addEventListener('click', openBudgetModal);

    // 图表交互控件
    $('#btn-clear-chart-filter').addEventListener('click', () => {
      if (ui.chartFilterCat) toggleChartCategoryFilter(ui.chartFilterCat);
    });
    $('#btn-remove-chip').addEventListener('click', () => {
      if (ui.chartFilterCat) toggleChartCategoryFilter(ui.chartFilterCat);
    });
    $$('#trend-range-toggle .mini-seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.trendRange = btn.dataset.range;
        $$('#trend-range-toggle .mini-seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        SoundFX.tick();
        renderOverviewCharts(true);
      });
    });

    // 账单筛选工具条
    $('#filter-search').addEventListener('input', (e) => {
      ui.filterSearch = e.target.value;
      renderLedger();
    });
    $$('#filter-type-segment .mini-seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.filterType = btn.dataset.type;
        $$('#filter-type-segment .mini-seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        SoundFX.tick();
        renderLedger();
      });
    });
    $('#filter-category').addEventListener('change', (e) => {
      ui.filterCategory = e.target.value;
      if (e.target.value === 'all') {
        ui.chartFilterCat = null;
        renderOverviewCharts(false);
      } else if (Categories.get(e.target.value).type === 'expense') {
        ui.chartFilterCat = e.target.value;
        renderOverviewCharts(false);
      }
      renderLedger();
    });
    $('#filter-sort').addEventListener('change', (e) => {
      ui.filterSort = e.target.value;
      renderLedger();
    });

    // 消费体检：奶茶复利模拟器
    $('#sim-freq').addEventListener('input', renderSimulator);
    $('#sim-price').addEventListener('input', renderSimulator);
    $$('#sim-horizon-seg .mini-seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.simWeeks = Number(btn.dataset.weeks);
        $$('#sim-horizon-seg .mini-seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        SoundFX.tick();
        renderSimulator();
      });
    });
    $('#btn-sim-to-goal').addEventListener('click', () => {
      const freq = Number($('#sim-freq').value || 3);
      const price = Number($('#sim-price').value || 18);
      const savedTarget = NLP.roundMoney(freq * price * ui.simWeeks);
      const dream = NLP.getDreamMilestones(savedTarget).suggestedGoal;
      const newGoal = {
        id: uid('goal'),
        title: `${dream.name}计划`,
        emoji: dream.emoji,
        color: '#0D9488',
        target: Math.min(savedTarget, Math.max(dream.price, 200)),
        saved: 0,
        note: `每周坚持存 ${freq} 次 × ¥${price}，稳步拿下！`,
        celebrated: false
      };
      state.goals.unshift(newGoal);
      saveState();
      SoundFX.success();
      renderGoalsView();
      showToast(`已创建心愿罐「${newGoal.title}」`, {
        undoLabel: '去查看',
        onUndo: () => switchTab('goals')
      });
    });

    // AA 速算子模式
    $$('#aa-mode-seg .mini-seg-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        ui.aaMode = btn.dataset.mode;
        $$('#aa-mode-seg .mini-seg-btn').forEach((b) => b.classList.toggle('active', b === btn));
        $('#aa-panel-quick').classList.toggle('active', ui.aaMode === 'quick');
        $('#aa-panel-dorm').classList.toggle('active', ui.aaMode === 'dorm');
        SoundFX.tick();
      });
    });

    // 模式一：聚餐一键 AA
    ['#aa-title', '#aa-total', '#aa-discount', '#aa-people'].forEach((sel) => {
      $(sel).addEventListener('input', renderQuickAA);
    });
    $('#aa-people-minus').addEventListener('click', () => {
      const el = $('#aa-people');
      el.value = Math.max(1, Number(el.value || 1) - 1);
      SoundFX.tick();
      renderQuickAA();
    });
    $('#aa-people-plus').addEventListener('click', () => {
      const el = $('#aa-people');
      el.value = Math.min(50, Number(el.value || 1) + 1);
      SoundFX.tick();
      renderQuickAA();
    });
    $('#btn-add-shared-fee').addEventListener('click', () => {
      ui.aaSharedFees.push({ name: '', amount: '' });
      SoundFX.tick();
      renderQuickAASharedFees();
      renderQuickAA();
      const rows = $$('#aa-shared-fees-list .extra-row');
      if (rows.length > 0) rows[rows.length - 1].querySelector('.fee-name').focus();
    });
    $$('#aa-fee-presets .fee-preset-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        ui.aaSharedFees.push({ name: chip.dataset.fee || '其他费用', amount: '' });
        SoundFX.tick();
        renderQuickAASharedFees();
        renderQuickAA();
        const rows = $$('#aa-shared-fees-list .extra-row');
        if (rows.length > 0) rows[rows.length - 1].querySelector('.fee-amt').focus();
      });
    });
    $('#btn-add-extra').addEventListener('click', () => {
      ui.aaExtras.push({ name: `同学${ui.aaExtras.length + 1}`, amount: 25 });
      SoundFX.tick();
      renderQuickAAExtras();
      renderQuickAA();
    });
    $('#btn-copy-quick-aa').addEventListener('click', async () => {
      const res = renderQuickAA();
      const ok = await copyToClipboard(res.text);
      SoundFX.success();
      showToast(ok ? '📋 已复制微信群收款文案，直接去粘贴发送吧！' : '请手动选中上方文案复制');
    });
    $('#btn-record-quick-aa').addEventListener('click', () => {
      const res = renderQuickAA();
      if (res.basePerPerson <= 0) {
        showToast('请先输入有效的聚餐账单金额');
        return;
      }
      const tx = {
        id: uid('tx'),
        type: 'expense',
        amount: res.basePerPerson,
        category: 'social',
        note: `${($('#aa-title').value || '聚餐').trim()} AA`,
        date: DateUtil.formatDate(new Date()),
        createdAt: Date.now()
      };
      state.transactions.unshift(tx);
      saveState();
      SoundFX.success();
      renderAll(false);
      showToast(`已将你的 AA 份额 ¥${NLP.formatMoneyFixed(tx.amount)} 记入账本`, {
        undoLabel: '查看账本',
        onUndo: () => switchTab('overview')
      });
    });

    // 模式二：宿舍公费清算
    $('#btn-reset-dorm').addEventListener('click', () => {
      state.dormMembers = createDemoDormMembers();
      saveState();
      SoundFX.tick();
      $('#dorm-members-list').innerHTML = '';
      renderDormAA();
      showToast('已恢复 4 人宿舍公费示例');
    });
    $('#btn-add-dorm-member').addEventListener('click', () => {
      state.dormMembers.push({
        id: uid('dm'),
        name: `室友${state.dormMembers.length + 1}`,
        note: '',
        paid: 0
      });
      saveState();
      SoundFX.tick();
      renderDormAA();
    });
    $('#btn-copy-dorm-aa').addEventListener('click', async () => {
      const result = NLP.calculateMinTransfers(state.dormMembers);
      const text = NLP.formatDormSettlementText(result, '宿舍公费结算');
      const ok = await copyToClipboard(text);
      SoundFX.success();
      showToast(ok ? '📋 已复制最简转账接龙文案！' : '复制失败，请检查剪贴板权限');
    });
    $('#btn-record-dorm-aa').addEventListener('click', () => {
      const result = NLP.calculateMinTransfers(state.dormMembers);
      if (result.perPerson <= 0) {
        showToast('当前公费总额为 0，无需记账');
        return;
      }
      const tx = {
        id: uid('tx'),
        type: 'expense',
        amount: result.perPerson,
        category: 'housing',
        note: `宿舍公费均摊（${state.dormMembers.length}人）`,
        date: DateUtil.formatDate(new Date()),
        createdAt: Date.now()
      };
      state.transactions.unshift(tx);
      saveState();
      SoundFX.success();
      renderAll(false);
      showToast(`已将宿舍人均份额 ¥${NLP.formatMoneyFixed(tx.amount)} 记入账本`);
    });

    // 心愿罐按钮
    $('#btn-add-goal').addEventListener('click', () => openGoalModal(null));

    // 弹窗表单提交：账单
    $$('#tx-type-switch .ts-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        modalTxType = btn.dataset.type;
        $$('#tx-type-switch .ts-btn').forEach((b) => b.classList.toggle('active', b === btn));
        SoundFX.tick();
        renderTxModalCategories();
      });
    });
    $('#form-tx').addEventListener('submit', (e) => {
      e.preventDefault();
      const amount = NLP.roundMoney(Number($('#tx-amount').value));
      if (!Number.isFinite(amount) || amount <= 0) {
        showToast('请输入大于 0 的金额');
        return;
      }
      const id = $('#tx-id').value;
      const date = $('#tx-date').value || DateUtil.formatDate(new Date());
      const note = ($('#tx-note').value || '').trim() || Categories.get(modalTxCat).name;

      if (id) {
        const target = state.transactions.find((t) => t.id === id);
        if (target) {
          target.type = modalTxType;
          target.amount = amount;
          target.category = modalTxCat;
          target.date = date;
          target.note = note;
        }
        showToast('账单已更新');
      } else {
        state.transactions.unshift({
          id: uid('tx'),
          type: modalTxType,
          amount,
          category: modalTxCat,
          date,
          note,
          createdAt: Date.now()
        });
        showToast(`已记录：${Categories.get(modalTxCat).emoji} ${note} ¥${NLP.formatMoneyFixed(amount)}`);
      }
      saveState();
      SoundFX.success();
      closeModal('modal-tx');
      renderAll(true);
    });

    // 弹窗表单提交：月度预算
    $$('#budget-presets .preset-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('#budget-input').value = btn.dataset.val;
        SoundFX.tick();
      });
    });
    $('#form-budget').addEventListener('submit', (e) => {
      e.preventDefault();
      const val = Math.round(Number($('#budget-input').value));
      if (!Number.isFinite(val) || val < 100) {
        showToast('月度预算请不少于 ¥100');
        return;
      }
      state.monthlyBudget = val;
      saveState();
      SoundFX.success();
      closeModal('modal-budget');
      renderAll(true);
      showToast(`月度预算已调整为 ¥${NLP.formatMoney(val)}`);
    });

    // 弹窗表单提交：心愿罐
    $$('#goal-emoji-picker .emoji-opt').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('#goal-emoji-picker .emoji-opt').forEach((b) => b.classList.toggle('active', b === btn));
        SoundFX.tick();
      });
    });
    $$('#goal-color-picker .color-swatch').forEach((btn) => {
      btn.addEventListener('click', () => {
        $$('#goal-color-picker .color-swatch').forEach((b) => b.classList.toggle('active', b === btn));
        SoundFX.tick();
      });
    });
    $('#form-goal').addEventListener('submit', (e) => {
      e.preventDefault();
      const id = $('#goal-id').value;
      const title = $('#goal-title').value.trim();
      const target = NLP.roundMoney(Number($('#goal-target').value));
      const saved = Math.max(0, NLP.roundMoney(Number($('#goal-saved').value || 0)));
      const note = $('#goal-note').value.trim();
      const emoji = ($('#goal-emoji-picker .emoji-opt.active') || {}).dataset?.emoji || '🎯';
      const color = ($('#goal-color-picker .color-swatch.active') || {}).dataset?.color || '#0D9488';

      if (!title || target <= 0) {
        showToast('请填写心愿名称和有效目标金额');
        return;
      }

      if (id) {
        const g = state.goals.find((x) => x.id === id);
        if (g) {
          g.title = title;
          g.target = target;
          g.saved = saved;
          g.note = note;
          g.emoji = emoji;
          g.color = color;
        }
        showToast('心愿罐已更新');
      } else {
        state.goals.unshift({
          id: uid('goal'),
          title,
          target,
          saved,
          note,
          emoji,
          color,
          celebrated: saved >= target
        });
        showToast(`已新建心愿罐「${title}」`);
      }

      saveState();
      SoundFX.success();
      closeModal('modal-goal');
      renderGoalsView();
    });

    // 弹窗表单提交：心愿存入
    $$('#deposit-presets .preset-chip').forEach((btn) => {
      btn.addEventListener('click', () => {
        $('#deposit-amount').value = btn.dataset.val;
        SoundFX.tick();
      });
    });
    $('#form-deposit').addEventListener('submit', (e) => {
      e.preventDefault();
      const goalId = $('#deposit-goal-id').value;
      const addVal = NLP.roundMoney(Number($('#deposit-amount').value));
      const syncLedger = $('#deposit-sync-ledger').checked;
      const g = state.goals.find((x) => x.id === goalId);
      if (!g || !Number.isFinite(addVal) || addVal <= 0) {
        showToast('请输入有效的存入金额');
        return;
      }

      const wasDone = Number(g.saved) >= Number(g.target);
      g.saved = NLP.roundMoney(Number(g.saved) + addVal);
      const nowDone = g.saved >= g.target;

      if (syncLedger) {
        state.transactions.unshift({
          id: uid('tx'),
          type: 'expense',
          amount: addVal,
          category: 'daily',
          note: `心愿罐存入：${g.title}`,
          date: DateUtil.formatDate(new Date()),
          createdAt: Date.now()
        });
      }

      saveState();
      closeModal('modal-deposit');
      renderAll(false);

      if (!wasDone && nowDone) {
        g.celebrated = true;
        saveState();
        SoundFX.celebrate();
        Charts.triggerConfetti();
        showToast(`🎉 太棒了！心愿「${g.title}」已 100% 达成！`, { duration: 4200 });
      } else {
        SoundFX.success();
        showToast(`已向「${g.title}」存入 ¥${NLP.formatMoneyFixed(addVal)}`);
      }
    });

    // 弹窗关闭 & 二次确认
    $$('[data-close]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.close));
    });
    $$('.modal-overlay').forEach((ov) => {
      ov.addEventListener('click', (e) => {
        if (e.target === ov) closeModal(ov.id);
      });
    });
    $('#confirm-ok-btn').addEventListener('click', () => {
      closeModal('modal-confirm');
      if (typeof ui.confirmCallback === 'function') {
        const cb = ui.confirmCallback;
        ui.confirmCallback = null;
        cb();
      }
    });

    // 全局快捷键：/ 聚焦闪电记账，D 切换明暗主题，Esc 关闭弹窗
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllModals();
        dd.classList.remove('open');
        return;
      }

      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      const isEditing = tag === 'input' || tag === 'textarea' || tag === 'select' || (e.target && e.target.isContentEditable);
      if (isEditing || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        if (ui.activeTab !== 'overview') switchTab('overview');
        $('#quick-input').focus();
      } else if (e.key === 'd' || e.key === 'D') {
        e.preventDefault();
        SoundFX.tick();
        applyTheme(state.theme === 'dark' ? 'light' : 'dark', true);
      }
    });
  }

  /* ------------------------------ 初始化启动 ------------------------------ */
  function init() {
    applyTheme(state.theme, false);
    applySoundUI();
    populateCategoryFilterSelect();

    // 初始化 3 大 HiDPI Canvas 图表引擎
    donutChart = new Charts.DonutChart($('#donut-canvas'), {
      onHover: (catId) => highlightLegendRow(catId),
      onSelect: (catId) => toggleChartCategoryFilter(catId)
    });

    trendChart = new Charts.TrendChart($('#trend-canvas'));

    radarChart = new Charts.RadarChart($('#radar-canvas'), {
      onHover: (dim) => {
        $('#radar-hover-text').textContent = dim
          ? `【${dim.label} · ${dim.score}分】${dim.detail}`
          : '移动鼠标至雷达图任意维度顶点，查看精准数据解读';
      }
    });

    renderQuickAASharedFees();
    renderQuickAAExtras();
    bindEvents();
    renderAll(true);

    // 精确定位顶部胶囊滑动指示器
    requestAnimationFrame(updateNavSlider);
    setTimeout(updateNavSlider, 160);
  }

  document.addEventListener('DOMContentLoaded', init);
})(window);
