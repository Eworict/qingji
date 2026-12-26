/* ============================================================================
 * 轻记 QingJi — 高分屏交互可视化引擎 (charts.js)
 * 原生 HiDPI Canvas + SVG：消费健康弧形仪表盘 / 交互分类环形图 / 双轴样条面积趋势图 / 五维健康雷达图 / 彩带庆祝动效
 * 100% 离线零依赖，自动适配明暗双主题与 ResizeObserver
 * ============================================================================ */
(function (global) {
  'use strict';

  const QingJi = (global.QingJi = global.QingJi || {});

  function isDarkTheme() {
    return document.documentElement.getAttribute('data-theme') === 'dark';
  }

  function getPalette() {
    const dark = isDarkTheme();
    return {
      dark,
      bgCard: dark ? '#131822' : '#FFFFFF',
      textPrimary: dark ? '#F1F5F9' : '#111827',
      textSecondary: dark ? '#94A3B8' : '#4B5563',
      textMuted: dark ? '#64748B' : '#9CA3AF',
      gridLine: dark ? 'rgba(255, 255, 255, 0.07)' : 'rgba(17, 24, 39, 0.065)',
      gridStrong: dark ? 'rgba(255, 255, 255, 0.13)' : 'rgba(17, 24, 39, 0.11)',
      emptyRing: dark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(17, 24, 39, 0.07)',
      expense: dark ? '#FB7185' : '#E11D48',
      expenseAreaTop: dark ? 'rgba(251, 113, 133, 0.30)' : 'rgba(225, 29, 72, 0.18)',
      expenseAreaBottom: dark ? 'rgba(251, 113, 133, 0.0)' : 'rgba(225, 29, 72, 0.0)',
      income: dark ? '#34D399' : '#059669',
      incomeAreaTop: dark ? 'rgba(52, 211, 153, 0.18)' : 'rgba(5, 150, 105, 0.12)',
      incomeAreaBottom: dark ? 'rgba(52, 211, 153, 0.0)' : 'rgba(5, 150, 105, 0.0)',
      budgetLine: dark ? 'rgba(251, 191, 36, 0.72)' : 'rgba(217, 119, 6, 0.72)',
      budgetBg: dark ? 'rgba(251, 191, 36, 0.16)' : 'rgba(217, 119, 6, 0.11)',
      brand: dark ? '#14B8A6' : '#0D9488',
      cobalt: dark ? '#60A5FA' : '#2563EB',
      tooltipBg: dark ? 'rgba(19, 24, 34, 0.94)' : 'rgba(255, 255, 255, 0.96)',
      tooltipBorder: dark ? 'rgba(255, 255, 255, 0.12)' : 'rgba(17, 24, 39, 0.09)',
      tooltipShadow: dark ? 'rgba(0, 0, 0, 0.45)' : 'rgba(17, 24, 39, 0.12)',
      fontSans: '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei UI", "Microsoft YaHei", system-ui, sans-serif'
    };
  }

  function setupHiDPI(canvas) {
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(10, Math.floor(rect.width));
    const height = Math.max(10, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const targetW = Math.round(width * dpr);
    const targetH = Math.round(height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width, height, dpr };
  }

  function niceCeiling(maxVal) {
    if (!maxVal || maxVal <= 0) return 100;
    const exp = Math.pow(10, Math.floor(Math.log10(maxVal)));
    const frac = maxVal / exp;
    let niceFrac;
    if (frac <= 1.2) niceFrac = 1.2;
    else if (frac <= 1.5) niceFrac = 1.5;
    else if (frac <= 2) niceFrac = 2;
    else if (frac <= 2.5) niceFrac = 2.5;
    else if (frac <= 3) niceFrac = 3;
    else if (frac <= 4) niceFrac = 4;
    else if (frac <= 5) niceFrac = 5;
    else if (frac <= 6) niceFrac = 6;
    else if (frac <= 8) niceFrac = 8;
    else niceFrac = 10;
    return niceFrac * exp;
  }

  function drawRoundedRect(ctx, x, y, w, h, r) {
    const rad = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.lineTo(x + w - rad, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
    ctx.lineTo(x + w, y + h - rad);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
    ctx.lineTo(x + rad, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
    ctx.lineTo(x, y + rad);
    ctx.quadraticCurveTo(x, y, x + rad, y);
    ctx.closePath();
  }

  /* ==========================================================================
   * 1. 消费健康弧形 SVG 仪表盘 (KPI 卡片 & 体检页)
   * ========================================================================== */
  function renderHealthGauge(containerEl, score, tone) {
    if (!containerEl) return;
    const clamped = Math.max(0, Math.min(100, Number(score || 0)));
    const size = Number(containerEl.dataset.size || 96);
    const stroke = size >= 130 ? 11 : 8;
    const cx = size / 2;
    const cy = size / 2 + (size >= 130 ? 4 : 3);
    const r = size / 2 - stroke - 4;
    const startAngle = 145;
    const totalSweep = 250;
    const endAngle = startAngle + totalSweep;
    const valAngle = startAngle + (totalSweep * clamped) / 100;

    function polar(angleDeg) {
      const rad = (angleDeg * Math.PI) / 180;
      return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
    }

    function describeArc(a1, a2) {
      const p1 = polar(a1);
      const p2 = polar(a2);
      const largeArc = a2 - a1 > 180 ? 1 : 0;
      return `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)} A ${r.toFixed(2)} ${r.toFixed(2)} 0 ${largeArc} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
    }

    const toneGradients = {
      emerald: ['#059669', '#14B8A6'],
      teal: ['#0D9488', '#2563EB'],
      amber: ['#D97706', '#F59E0B'],
      rose: ['#E11D48', '#F97316']
    };
    const [c1, c2] = toneGradients[tone] || toneGradients.teal;
    const gradId = `gaugeGrad_${containerEl.id || Math.random().toString(36).slice(2, 7)}`;
    const bgArc = describeArc(startAngle, endAngle);
    const fgArc = clamped > 0.5 ? describeArc(startAngle, valAngle) : '';
    const tip = polar(valAngle);

    containerEl.innerHTML = `
      <svg class="health-gauge-svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" aria-hidden="true">
        <defs>
          <linearGradient id="${gradId}" x1="0%" y1="100%" x2="100%" y2="0%">
            <stop offset="0%" stop-color="${c1}" />
            <stop offset="100%" stop-color="${c2}" />
          </linearGradient>
        </defs>
        <path class="gauge-track" d="${bgArc}" fill="none" stroke-width="${stroke}" stroke-linecap="round" />
        ${fgArc ? `<path class="gauge-progress" d="${fgArc}" fill="none" stroke="url(#${gradId})" stroke-width="${stroke}" stroke-linecap="round" />` : ''}
        ${clamped > 1 ? `<circle class="gauge-tip" cx="${tip.x.toFixed(2)}" cy="${tip.y.toFixed(2)}" r="${(stroke * 0.52).toFixed(2)}" fill="${c2}" />` : ''}
      </svg>
    `;
  }

  /* ==========================================================================
   * 2. 交互式支出分类环形图 (Interactive DonutChart)
   * ========================================================================== */
  class DonutChart {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.options = options || {};
      this.data = [];
      this.total = 0;
      this.hoveredId = null;
      this.selectedId = null;
      this.animProgress = 1;
      this.hoverOffsets = {};
      this.rafId = null;
      this.geometry = null;

      this._bindEvents();
      this._observeResize();
    }

    _bindEvents() {
      this._onMove = (e) => {
        const hit = this._hitTest(e);
        const nextId = hit ? hit.id : null;
        this.canvas.style.cursor = nextId ? 'pointer' : 'default';
        if (nextId !== this.hoveredId) {
          this.hoveredId = nextId;
          if (this.options.onHover) this.options.onHover(nextId);
          this._scheduleFrame();
        }
      };
      this._onLeave = () => {
        this.canvas.style.cursor = 'default';
        if (this.hoveredId !== null) {
          this.hoveredId = null;
          if (this.options.onHover) this.options.onHover(null);
          this._scheduleFrame();
        }
      };
      this._onClick = (e) => {
        const hit = this._hitTest(e);
        if (hit && this.options.onSelect) {
          this.options.onSelect(hit.id);
        }
      };

      this.canvas.addEventListener('mousemove', this._onMove);
      this.canvas.addEventListener('mouseleave', this._onLeave);
      this.canvas.addEventListener('click', this._onClick);
    }

    _observeResize() {
      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(() => this.draw());
        this._ro.observe(this.canvas.parentElement || this.canvas);
      }
    }

    setData(items, total, selectedId, animate) {
      this.data = items || [];
      this.total = Number(total || 0);
      this.selectedId = selectedId || null;

      if (animate) {
        this.animProgress = 0;
        this._animStart = performance.now();
        this._scheduleFrame();
      } else {
        this.animProgress = 1;
        this.draw();
      }
    }

    setExternalHover(catId) {
      if (this.hoveredId !== catId) {
        this.hoveredId = catId;
        this._scheduleFrame();
      }
    }

    setSelected(catId) {
      this.selectedId = catId || null;
      this._scheduleFrame();
    }

    _hitTest(event) {
      if (!this.geometry || this.data.length === 0) return null;
      const rect = this.canvas.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const dx = x - this.geometry.cx;
      const dy = y - this.geometry.cy;
      const dist = Math.hypot(dx, dy);

      if (dist < this.geometry.innerR - 4 || dist > this.geometry.outerR + 14) {
        return null;
      }

      let angle = Math.atan2(dy, dx);
      // 转换为从 -PI/2 顺时针 [0, 2*PI)
      let norm = angle + Math.PI / 2;
      if (norm < 0) norm += Math.PI * 2;

      for (const slice of this.geometry.slices) {
        if (norm >= slice.normStart && norm <= slice.normEnd) {
          return slice;
        }
      }
      return null;
    }

    _scheduleFrame() {
      if (this.rafId) return;
      const step = (now) => {
        this.rafId = null;
        let needMore = false;

        if (this.animProgress < 1) {
          const elapsed = now - (this._animStart || now);
          const t = Math.min(1, elapsed / 560);
          this.animProgress = 1 - Math.pow(1 - t, 3);
          if (t < 1) needMore = true;
        }

        // 悬停/选中平滑微扩插值
        for (const item of this.data) {
          const target = (item.id === this.hoveredId || item.id === this.selectedId) ? 1 : 0;
          const curr = this.hoverOffsets[item.id] || 0;
          const diff = target - curr;
          if (Math.abs(diff) > 0.015) {
            this.hoverOffsets[item.id] = curr + diff * 0.24;
            needMore = true;
          } else {
            this.hoverOffsets[item.id] = target;
          }
        }

        this.draw();
        if (needMore) {
          this.rafId = requestAnimationFrame(step);
        }
      };
      this.rafId = requestAnimationFrame(step);
    }

    draw() {
      const { ctx, width, height } = setupHiDPI(this.canvas);
      const pal = getPalette();
      ctx.clearRect(0, 0, width, height);

      const cx = width / 2;
      const cy = height / 2;
      const minDim = Math.min(width, height);
      const outerR = Math.max(46, minDim * 0.415);
      const ringWidth = Math.max(18, outerR * 0.30);
      const innerR = outerR - ringWidth;

      // 空状态
      if (!this.data.length || this.total <= 0) {
        ctx.beginPath();
        ctx.arc(cx, cy, (outerR + innerR) / 2, 0, Math.PI * 2);
        ctx.strokeStyle = pal.emptyRing;
        ctx.lineWidth = ringWidth;
        ctx.stroke();

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = pal.textMuted;
        ctx.font = `600 13px ${pal.fontSans}`;
        ctx.fillText('本月暂无支出', cx, cy - 8);
        ctx.font = `500 12px ${pal.fontSans}`;
        ctx.fillText('快在上方闪电记一笔', cx, cy + 12);
        this.geometry = null;
        return;
      }

      const gapAngle = this.data.length > 1 ? 0.028 : 0;
      const totalSweep = Math.PI * 2 * this.animProgress;
      let cursor = -Math.PI / 2;
      let normCursor = 0;
      const slices = [];

      const activeFocusId = this.hoveredId || this.selectedId;

      for (const item of this.data) {
        const share = item.total / this.total;
        const rawArc = share * totalSweep;
        const arc = Math.max(0.012, rawArc - gapAngle);
        const startA = cursor + gapAngle / 2;
        const endA = startA + arc;
        const midA = (startA + endA) / 2;

        const expand = (this.hoverOffsets[item.id] || 0);
        const popR = outerR + expand * 7.5;
        const popInner = innerR - expand * 1.2;
        const shiftX = Math.cos(midA) * expand * 2.5;
        const shiftY = Math.sin(midA) * expand * 2.5;

        const sliceColor = pal.dark ? (item.darkColor || item.color) : item.color;
        const dimmed = activeFocusId && activeFocusId !== item.id;

        ctx.save();
        ctx.globalAlpha = dimmed ? 0.36 : 1;
        if (expand > 0.15) {
          ctx.shadowColor = sliceColor;
          ctx.shadowBlur = 14 * expand;
        }
        ctx.beginPath();
        ctx.arc(cx + shiftX, cy + shiftY, popR, startA, endA);
        ctx.arc(cx + shiftX, cy + shiftY, popInner, endA, startA, true);
        ctx.closePath();
        ctx.fillStyle = sliceColor;
        ctx.fill();
        ctx.restore();

        slices.push({
          ...item,
          normStart: normCursor,
          normEnd: normCursor + share * Math.PI * 2
        });

        cursor += rawArc;
        normCursor += share * Math.PI * 2;
      }

      this.geometry = { cx, cy, innerR, outerR, slices };

      // 中心精准数据读数
      const focusItem = this.data.find((d) => d.id === activeFocusId);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      if (focusItem) {
        const pct = ((focusItem.total / this.total) * 100).toFixed(1) + '%';
        const color = pal.dark ? (focusItem.darkColor || focusItem.color) : focusItem.color;
        ctx.fillStyle = pal.textSecondary;
        ctx.font = `600 12px ${pal.fontSans}`;
        ctx.fillText(`${focusItem.emoji} ${focusItem.name}`, cx, cy - 22);

        ctx.fillStyle = pal.textPrimary;
        ctx.font = `700 20px ${pal.fontSans}`;
        ctx.fillText(`¥${QingJi.NLP.formatMoney(focusItem.total)}`, cx, cy + 2);

        ctx.fillStyle = color;
        ctx.font = `700 12.5px ${pal.fontSans}`;
        ctx.fillText(`占比 ${pct}`, cx, cy + 23);
      } else {
        ctx.fillStyle = pal.textMuted;
        ctx.font = `500 12px ${pal.fontSans}`;
        ctx.fillText('本月总支出', cx, cy - 20);

        ctx.fillStyle = pal.textPrimary;
        ctx.font = `700 21px ${pal.fontSans}`;
        ctx.fillText(`¥${QingJi.NLP.formatMoney(this.total)}`, cx, cy + 3);

        ctx.fillStyle = pal.textMuted;
        ctx.font = `500 11px ${pal.fontSans}`;
        ctx.fillText('点击扇区筛选账单', cx, cy + 24);
      }
    }
  }

  /* ==========================================================================
   * 3. 每日收支样条面积折线图 (Interactive TrendChart)
   * ========================================================================== */
  class TrendChart {
    constructor(canvas) {
      this.canvas = canvas;
      this.series = [];
      this.dailyBudget = 50;
      this.hoverIndex = -1;
      this.animProgress = 1;
      this.rafId = null;
      this.plotBox = null;

      this._bindEvents();
      this._observeResize();
    }

    _bindEvents() {
      this._onMove = (e) => {
        if (!this.plotBox || this.series.length === 0) return;
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        const { left, right, top, bottom } = this.plotBox;

        if (x < left - 10 || x > right + 10 || y < top - 10 || y > bottom + 18) {
          if (this.hoverIndex !== -1) {
            this.hoverIndex = -1;
            this.draw();
          }
          return;
        }

        const n = this.series.length;
        const stepX = n > 1 ? (right - left) / (n - 1) : 0;
        const idx = n > 1 ? Math.round((x - left) / stepX) : 0;
        const clamped = Math.max(0, Math.min(n - 1, idx));
        if (clamped !== this.hoverIndex) {
          this.hoverIndex = clamped;
          this.draw();
        }
      };

      this._onLeave = () => {
        if (this.hoverIndex !== -1) {
          this.hoverIndex = -1;
          this.draw();
        }
      };

      this.canvas.addEventListener('mousemove', this._onMove);
      this.canvas.addEventListener('mouseleave', this._onLeave);
    }

    _observeResize() {
      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(() => this.draw());
        this._ro.observe(this.canvas.parentElement || this.canvas);
      }
    }

    setData(series, dailyBudget, animate) {
      this.series = series || [];
      this.dailyBudget = Number(dailyBudget || 50);
      this.hoverIndex = -1;

      if (animate) {
        this.animProgress = 0;
        const start = performance.now();
        if (this.rafId) cancelAnimationFrame(this.rafId);
        const tick = (now) => {
          const t = Math.min(1, (now - start) / 520);
          this.animProgress = 1 - Math.pow(1 - t, 3);
          this.draw();
          if (t < 1) this.rafId = requestAnimationFrame(tick);
          else this.rafId = null;
        };
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.animProgress = 1;
        this.draw();
      }
    }

    // 单调三次样条（避免曲线过冲跌破 0 基线）
    _traceMonotoneSpline(ctx, pts) {
      const n = pts.length;
      if (n === 0) return;
      ctx.moveTo(pts[0].x, pts[0].y);
      if (n === 1) return;
      if (n === 2) {
        ctx.lineTo(pts[1].x, pts[1].y);
        return;
      }

      const d = [];
      const m = new Array(n).fill(0);
      for (let i = 0; i < n - 1; i++) {
        const dx = pts[i + 1].x - pts[i].x || 1;
        d.push((pts[i + 1].y - pts[i].y) / dx);
      }
      m[0] = d[0];
      m[n - 1] = d[n - 2];
      for (let i = 1; i < n - 1; i++) {
        if (d[i - 1] * d[i] <= 0) m[i] = 0;
        else m[i] = (d[i - 1] + d[i]) / 2;
      }
      for (let i = 0; i < n - 1; i++) {
        if (Math.abs(d[i]) < 1e-6) {
          m[i] = 0;
          m[i + 1] = 0;
        } else {
          const a = m[i] / d[i];
          const b = m[i + 1] / d[i];
          const s = a * a + b * b;
          if (s > 9) {
            const tau = 3 / Math.sqrt(s);
            m[i] = tau * a * d[i];
            m[i + 1] = tau * b * d[i];
          }
        }
      }

      for (let i = 0; i < n - 1; i++) {
        const dx = pts[i + 1].x - pts[i].x;
        const cp1x = pts[i].x + dx / 3;
        const cp1y = pts[i].y + (m[i] * dx) / 3;
        const cp2x = pts[i + 1].x - dx / 3;
        const cp2y = pts[i + 1].y - (m[i + 1] * dx) / 3;
        ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, pts[i + 1].x, pts[i + 1].y);
      }
    }

    draw() {
      const { ctx, width, height } = setupHiDPI(this.canvas);
      const pal = getPalette();
      ctx.clearRect(0, 0, width, height);

      if (!this.series.length) return;

      const hasIncome = this.series.some((d) => d.income > 0);
      const padLeft = 46;
      const padRight = hasIncome ? 44 : 18;
      const padTop = 22;
      const padBottom = 30;
      const plotW = Math.max(40, width - padLeft - padRight);
      const plotH = Math.max(40, height - padTop - padBottom);
      this.plotBox = { left: padLeft, right: padLeft + plotW, top: padTop, bottom: padTop + plotH };

      const maxExpRaw = Math.max(...this.series.map((d) => d.expense), this.dailyBudget * 1.25, 40);
      const maxExp = niceCeiling(maxExpRaw);
      const maxIncRaw = Math.max(...this.series.map((d) => d.income), 100);
      const maxInc = niceCeiling(maxIncRaw * 1.12);

      const n = this.series.length;
      const xAt = (i) => (n > 1 ? padLeft + (i / (n - 1)) * plotW : padLeft + plotW / 2);
      const yExp = (v) => padTop + plotH - (v / maxExp) * plotH * this.animProgress;
      const yInc = (v) => padTop + plotH - (v / maxInc) * plotH * this.animProgress;

      // 水平网格线 & 左轴支出刻度
      const gridSteps = 4;
      ctx.font = `500 11px ${pal.fontSans}`;
      ctx.textBaseline = 'middle';
      for (let i = 0; i <= gridSteps; i++) {
        const val = (maxExp / gridSteps) * i;
        const y = padTop + plotH - (i / gridSteps) * plotH;
        ctx.beginPath();
        ctx.moveTo(padLeft, y);
        ctx.lineTo(padLeft + plotW, y);
        ctx.strokeStyle = i === 0 ? pal.gridStrong : pal.gridLine;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'right';
        ctx.fillStyle = pal.textMuted;
        ctx.fillText(val === 0 ? '0' : `¥${Math.round(val)}`, padLeft - 8, y);

        if (hasIncome && i > 0) {
          const incVal = (maxInc / gridSteps) * i;
          ctx.textAlign = 'left';
          ctx.fillStyle = pal.dark ? 'rgba(52, 211, 153, 0.72)' : 'rgba(5, 150, 105, 0.72)';
          const incLbl = incVal >= 1000 ? `${(incVal / 1000).toFixed(1)}k` : `${Math.round(incVal)}`;
          ctx.fillText(incLbl, padLeft + plotW + 7, y);
        }
      }

      // X轴日期标签（防末尾相邻重叠）
      const labelStep = n > 20 ? 5 : n > 12 ? 3 : 2;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      ctx.fillStyle = pal.textMuted;
      for (let i = 0; i < n; i++) {
        if (i === 0 || i === n - 1 || i % labelStep === 0) {
          if (i !== n - 1 && n - 1 - i < Math.max(2, labelStep - 1)) continue;
          ctx.fillText(this.series[i].shortLabel, xAt(i), padTop + plotH + 9);
        }
      }

      // 日均预算虚线警戒线（底层虚线）
      let budgetLineY = null;
      if (this.dailyBudget > 0 && this.dailyBudget <= maxExp) {
        budgetLineY = padTop + plotH - (this.dailyBudget / maxExp) * plotH;
        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([5, 4]);
        ctx.moveTo(padLeft, budgetLineY);
        ctx.lineTo(padLeft + plotW, budgetLineY);
        ctx.strokeStyle = pal.budgetLine;
        ctx.lineWidth = 1.3;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const expPts = this.series.map((d, i) => ({ x: xAt(i), y: yExp(d.expense) }));
      const incPts = this.series.map((d, i) => ({ x: xAt(i), y: yInc(d.income) }));

      // 收入面积与样条折线（先绘在底层，保持主次分明）
      if (hasIncome) {
        const incGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
        incGrad.addColorStop(0, pal.incomeAreaTop);
        incGrad.addColorStop(1, pal.incomeAreaBottom);

        ctx.beginPath();
        this._traceMonotoneSpline(ctx, incPts);
        ctx.lineTo(incPts[n - 1].x, padTop + plotH);
        ctx.lineTo(incPts[0].x, padTop + plotH);
        ctx.closePath();
        ctx.fillStyle = incGrad;
        ctx.fill();

        ctx.beginPath();
        this._traceMonotoneSpline(ctx, incPts);
        ctx.strokeStyle = pal.income;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        // 标出有收入当天的翡翠亮点
        this.series.forEach((d, i) => {
          if (d.income > 0) {
            ctx.beginPath();
            ctx.arc(incPts[i].x, incPts[i].y, 3.6, 0, Math.PI * 2);
            ctx.fillStyle = pal.bgCard;
            ctx.fill();
            ctx.lineWidth = 2;
            ctx.strokeStyle = pal.income;
            ctx.stroke();
          }
        });
      }

      // 支出面积填充 + 主样条折线
      const expGrad = ctx.createLinearGradient(0, padTop, 0, padTop + plotH);
      expGrad.addColorStop(0, pal.expenseAreaTop);
      expGrad.addColorStop(1, pal.expenseAreaBottom);

      ctx.beginPath();
      this._traceMonotoneSpline(ctx, expPts);
      ctx.lineTo(expPts[n - 1].x, padTop + plotH);
      ctx.lineTo(expPts[0].x, padTop + plotH);
      ctx.closePath();
      ctx.fillStyle = expGrad;
      ctx.fill();

      ctx.beginPath();
      this._traceMonotoneSpline(ctx, expPts);
      ctx.strokeStyle = pal.expense;
      ctx.lineWidth = 2.4;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      ctx.stroke();

      // 非零支出节点微圆点（仅当点数适中时展示）
      if (n <= 18) {
        this.series.forEach((d, i) => {
          if (d.expense > 0 && i !== this.hoverIndex) {
            ctx.beginPath();
            ctx.arc(expPts[i].x, expPts[i].y, 2.8, 0, Math.PI * 2);
            ctx.fillStyle = pal.bgCard;
            ctx.fill();
            ctx.lineWidth = 1.8;
            ctx.strokeStyle = pal.expense;
            ctx.stroke();
          }
        });
      }

      // 日均预算浮动胶囊（绘制于曲线之上，保证任何曲线都不遮挡文字）
      if (budgetLineY !== null) {
        ctx.save();
        const tagText = `日均预算 ¥${Math.round(this.dailyBudget)}`;
        ctx.font = `600 10.5px ${pal.fontSans}`;
        const tw = ctx.measureText(tagText).width + 14;
        const tx = padLeft + plotW - tw - 6;
        const ty = Math.max(padTop + 2, budgetLineY - 22);
        drawRoundedRect(ctx, tx, ty, tw, 18, 6);
        ctx.fillStyle = pal.bgCard;
        ctx.fill();
        ctx.fillStyle = pal.budgetBg;
        ctx.fill();
        ctx.strokeStyle = pal.budgetLine;
        ctx.lineWidth = 0.8;
        ctx.stroke();
        ctx.fillStyle = pal.dark ? '#FBBF24' : '#B45309';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(tagText, tx + tw / 2, ty + 9.5);
        ctx.restore();
      }

      // 悬停精密准星线 + 玻璃提示浮卡
      if (this.hoverIndex >= 0 && this.hoverIndex < n) {
        const idx = this.hoverIndex;
        const item = this.series[idx];
        const px = expPts[idx].x;
        const pyExp = expPts[idx].y;
        const pyInc = incPts[idx].y;

        ctx.save();
        ctx.beginPath();
        ctx.setLineDash([3, 3]);
        ctx.moveTo(px, padTop);
        ctx.lineTo(px, padTop + plotH);
        ctx.strokeStyle = pal.gridStrong;
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.setLineDash([]);

        // 支出聚焦大点
        ctx.beginPath();
        ctx.arc(px, pyExp, 8, 0, Math.PI * 2);
        ctx.fillStyle = pal.dark ? 'rgba(251, 113, 133, 0.22)' : 'rgba(225, 29, 72, 0.16)';
        ctx.fill();
        ctx.beginPath();
        ctx.arc(px, pyExp, 4.4, 0, Math.PI * 2);
        ctx.fillStyle = pal.bgCard;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = pal.expense;
        ctx.stroke();

        // 收入聚焦点
        if (hasIncome && item.income > 0) {
          ctx.beginPath();
          ctx.arc(px, pyInc, 4.4, 0, Math.PI * 2);
          ctx.fillStyle = pal.bgCard;
          ctx.fill();
          ctx.lineWidth = 2.4;
          ctx.strokeStyle = pal.income;
          ctx.stroke();
        }

        // 绘制跟随玻璃提示卡
        const boxW = 148;
        const boxH = item.income > 0 ? 78 : 60;
        let bx = px + 14;
        if (bx + boxW > width - 8) bx = px - boxW - 14;
        let by = Math.min(pyExp - 24, padTop + plotH - boxH - 4);
        by = Math.max(padTop + 2, by);

        ctx.shadowColor = pal.tooltipShadow;
        ctx.shadowBlur = 18;
        ctx.shadowOffsetY = 6;
        drawRoundedRect(ctx, bx, by, boxW, boxH, 12);
        ctx.fillStyle = pal.tooltipBg;
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
        ctx.strokeStyle = pal.tooltipBorder;
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = pal.textSecondary;
        ctx.font = `600 11.5px ${pal.fontSans}`;
        ctx.fillText(`${item.fullLabel}  ·  ${item.count}笔`, bx + 11, by + 16);

        // 支出行
        ctx.beginPath();
        ctx.arc(bx + 15, by + 38, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = pal.expense;
        ctx.fill();
        ctx.fillStyle = pal.textMuted;
        ctx.font = `500 11.5px ${pal.fontSans}`;
        ctx.fillText('支出', bx + 24, by + 38);
        ctx.textAlign = 'right';
        ctx.fillStyle = pal.textPrimary;
        ctx.font = `700 12.5px ${pal.fontSans}`;
        ctx.fillText(`¥${QingJi.NLP.formatMoneyFixed(item.expense)}`, bx + boxW - 11, by + 38);

        if (item.income > 0) {
          ctx.textAlign = 'left';
          ctx.beginPath();
          ctx.arc(bx + 15, by + 58, 3.5, 0, Math.PI * 2);
          ctx.fillStyle = pal.income;
          ctx.fill();
          ctx.fillStyle = pal.textMuted;
          ctx.font = `500 11.5px ${pal.fontSans}`;
          ctx.fillText('收入', bx + 24, by + 58);
          ctx.textAlign = 'right';
          ctx.fillStyle = pal.income;
          ctx.font = `700 12.5px ${pal.fontSans}`;
          ctx.fillText(`+¥${QingJi.NLP.formatMoneyFixed(item.income)}`, bx + boxW - 11, by + 58);
        }

        ctx.restore();
      }
    }
  }

  /* ==========================================================================
   * 4. 消费健康五维雷达图 (Interactive RadarChart)
   * ========================================================================== */
  class RadarChart {
    constructor(canvas, options) {
      this.canvas = canvas;
      this.options = options || {};
      this.dimensions = [];
      this.hoverIndex = -1;
      this.animProgress = 1;
      this.rafId = null;
      this.vertices = [];

      this._bindEvents();
      this._observeResize();
    }

    _bindEvents() {
      this._onMove = (e) => {
        if (!this.vertices.length) return;
        const rect = this.canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;

        let best = -1;
        let bestDist = 42;
        this.vertices.forEach((v, idx) => {
          const d1 = Math.hypot(x - v.px, y - v.py);
          const d2 = Math.hypot(x - v.lx, y - v.ly);
          const d = Math.min(d1, d2);
          if (d < bestDist) {
            bestDist = d;
            best = idx;
          }
        });

        this.canvas.style.cursor = best >= 0 ? 'pointer' : 'default';
        if (best !== this.hoverIndex) {
          this.hoverIndex = best;
          if (this.options.onHover) {
            this.options.onHover(best >= 0 ? this.dimensions[best] : null, best);
          }
          this.draw();
        }
      };

      this._onLeave = () => {
        this.canvas.style.cursor = 'default';
        if (this.hoverIndex !== -1) {
          this.hoverIndex = -1;
          if (this.options.onHover) this.options.onHover(null, -1);
          this.draw();
        }
      };

      this.canvas.addEventListener('mousemove', this._onMove);
      this.canvas.addEventListener('mouseleave', this._onLeave);
    }

    _observeResize() {
      if (typeof ResizeObserver !== 'undefined') {
        this._ro = new ResizeObserver(() => this.draw());
        this._ro.observe(this.canvas.parentElement || this.canvas);
      }
    }

    setData(dimensions, animate) {
      this.dimensions = dimensions || [];
      if (animate) {
        this.animProgress = 0;
        const start = performance.now();
        if (this.rafId) cancelAnimationFrame(this.rafId);
        const tick = (now) => {
          const t = Math.min(1, (now - start) / 560);
          this.animProgress = 1 - Math.pow(1 - t, 3);
          this.draw();
          if (t < 1) this.rafId = requestAnimationFrame(tick);
          else this.rafId = null;
        };
        this.rafId = requestAnimationFrame(tick);
      } else {
        this.animProgress = 1;
        this.draw();
      }
    }

    draw() {
      const { ctx, width, height } = setupHiDPI(this.canvas);
      const pal = getPalette();
      ctx.clearRect(0, 0, width, height);

      const n = this.dimensions.length;
      if (n < 3) return;

      const cx = width / 2;
      const cy = height / 2 + 8;
      const radius = Math.max(54, Math.min(width, height) * 0.34);
      const angleStep = (Math.PI * 2) / n;
      const startAngle = -Math.PI / 2;

      // 4层同心五边形网格
      const levels = [0.25, 0.5, 0.75, 1.0];
      levels.forEach((lv, li) => {
        ctx.beginPath();
        for (let i = 0; i < n; i++) {
          const a = startAngle + i * angleStep;
          const x = cx + Math.cos(a) * radius * lv;
          const y = cy + Math.sin(a) * radius * lv;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = li === levels.length - 1 ? pal.gridStrong : pal.gridLine;
        ctx.lineWidth = li === levels.length - 1 ? 1.2 : 1;
        ctx.stroke();

        // 中轴刻度微标签
        if (li === 1 || li === 3) {
          ctx.fillStyle = pal.textMuted;
          ctx.font = `500 10px ${pal.fontSans}`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(lv * 100), cx + 13, cy - radius * lv + 2);
        }
      });

      // 放射轴线
      for (let i = 0; i < n; i++) {
        const a = startAngle + i * angleStep;
        const ex = cx + Math.cos(a) * radius;
        const ey = cy + Math.sin(a) * radius;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(ex, ey);
        ctx.strokeStyle = i === this.hoverIndex ? pal.brand : pal.gridLine;
        ctx.lineWidth = i === this.hoverIndex ? 1.6 : 1;
        ctx.stroke();
      }

      // 计算实际得分顶点
      this.vertices = this.dimensions.map((dim, i) => {
        const a = startAngle + i * angleStep;
        const r = (Math.max(8, dim.score) / 100) * radius * this.animProgress;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r;
        const labelR = radius + 28;
        const lx = cx + Math.cos(a) * labelR;
        const ly = cy + Math.sin(a) * labelR;
        return { dim, a, px, py, lx, ly };
      });

      // 多边形半透明渐变填充
      const grad = ctx.createLinearGradient(cx - radius, cy - radius, cx + radius, cy + radius);
      grad.addColorStop(0, pal.dark ? 'rgba(20, 184, 166, 0.34)' : 'rgba(13, 148, 136, 0.24)');
      grad.addColorStop(1, pal.dark ? 'rgba(96, 165, 250, 0.26)' : 'rgba(37, 99, 235, 0.16)');

      ctx.beginPath();
      this.vertices.forEach((v, i) => {
        if (i === 0) ctx.moveTo(v.px, v.py);
        else ctx.lineTo(v.px, v.py);
      });
      ctx.closePath();
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = pal.brand;
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // 顶点圆点 + 清晰中文标签与分数
      this.vertices.forEach((v, i) => {
        const isHover = i === this.hoverIndex;
        if (isHover) {
          ctx.beginPath();
          ctx.arc(v.px, v.py, 10, 0, Math.PI * 2);
          ctx.fillStyle = pal.dark ? 'rgba(20, 184, 166, 0.26)' : 'rgba(13, 148, 136, 0.18)';
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(v.px, v.py, isHover ? 5.2 : 4, 0, Math.PI * 2);
        ctx.fillStyle = pal.bgCard;
        ctx.fill();
        ctx.lineWidth = 2.4;
        ctx.strokeStyle = isHover ? pal.cobalt : pal.brand;
        ctx.stroke();

        // 标签位置微调，保证左右上下不贴边
        const cos = Math.cos(v.a);
        const sin = Math.sin(v.a);
        ctx.textAlign = Math.abs(cos) < 0.2 ? 'center' : cos > 0 ? 'left' : 'right';
        ctx.textBaseline = 'middle';
        const tx = cx + cos * (radius + (Math.abs(cos) < 0.2 ? 22 : 18));
        const ty = cy + sin * (radius + (sin < -0.5 ? 24 : 20));

        ctx.fillStyle = isHover ? pal.textPrimary : pal.textSecondary;
        ctx.font = `${isHover ? 700 : 600} 12px ${pal.fontSans}`;
        ctx.fillText(v.dim.label, tx, ty - 7);

        ctx.fillStyle = isHover ? pal.cobalt : pal.brand;
        ctx.font = `700 12px ${pal.fontSans}`;
        ctx.fillText(`${v.dim.score}分`, tx, ty + 9);
      });
    }
  }

  /* ==========================================================================
   * 5. 心愿达成轻量彩带庆祝特效 (Canvas Confetti)
   * ========================================================================== */
  function triggerConfetti() {
    const canvas = document.createElement('canvas');
    canvas.className = 'confetti-canvas';
    canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;';
    document.body.appendChild(canvas);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const colors = ['#0D9488', '#10B981', '#2563EB', '#F59E0B', '#E11D48', '#8B5CF6'];
    const particles = [];
    for (let i = 0; i < 90; i++) {
      const angle = (Math.random() * Math.PI * 0.7) + Math.PI * 1.15;
      const speed = 6 + Math.random() * 11;
      particles.push({
        x: w * (0.25 + Math.random() * 0.5),
        y: h * 0.58 + (Math.random() - 0.5) * 40,
        vx: Math.cos(angle) * speed * (Math.random() > 0.5 ? 1 : -1) * 0.9,
        vy: -Math.abs(Math.sin(angle) * speed) - 2,
        w: 6 + Math.random() * 5,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.24,
        color: colors[i % colors.length],
        alpha: 1
      });
    }

    const start = performance.now();
    function frame(now) {
      const elapsed = now - start;
      ctx.clearRect(0, 0, w, h);
      let alive = 0;

      for (const p of particles) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.28;
        p.vx *= 0.992;
        p.rot += p.vRot;
        if (elapsed > 1500) {
          p.alpha = Math.max(0, 1 - (elapsed - 1500) / 900);
        }
        if (p.alpha > 0.01 && p.y < h + 40) {
          alive++;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }

      if (alive > 0 && elapsed < 2600) {
        requestAnimationFrame(frame);
      } else {
        canvas.remove();
      }
    }
    requestAnimationFrame(frame);
  }

  QingJi.Charts = {
    renderHealthGauge,
    DonutChart,
    TrendChart,
    RadarChart,
    triggerConfetti
  };
})(typeof window !== 'undefined' ? window : globalThis);
