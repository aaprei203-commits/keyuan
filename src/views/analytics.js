/* ==========================================================================
   视图 5：业绩与转化漏斗统计（纯 SVG + CSS 零依赖交互图表）
   ========================================================================== */

import { store } from '../store.js';
import { STAGES, BUSINESS_TYPES } from '../constants.js';
import { esc, icon, getFollowupHealth } from '../utils.js';

export function renderAnalyticsView(container) {
  const clients = store.getClients();
  const total = clients.length;
  const closedList = clients.filter((c) => c.stage === 'closed');
  const activeList = clients.filter((c) => c.stage !== 'closed' && c.stage !== 'lost');

  const totalGMV = closedList.reduce((s, c) => s + (Number(c.dealAmount) || 0), 0);
  const totalComm = closedList.reduce((s, c) => s + (Number(c.commission) || 0), 0);
  const totalViewings = clients.reduce((s, c) => s + (c.properties || []).filter((p) => p.status !== 'candidate').length, 0);

  const overdueCount = activeList.filter((c) => getFollowupHealth(c).status === 'overdue').length;
  const onTimeRate = activeList.length > 0 ? Math.round(((activeList.length - overdueCount) / activeList.length) * 100) : 100;

  // Funnel calculation (cumulative progression for active+closed excluding lost)
  const stageCounts = Object.fromEntries(STAGES.map((s) => [s.id, 0]));
  for (const c of clients) {
    if (stageCounts[c.stage] !== undefined) stageCounts[c.stage]++;
  }
  const maxStageCount = Math.max(1, ...Object.values(stageCounts));

  // Business Type Donut data
  const bizColors = {
    new_home: '#1C4B42',
    second_hand: '#B78338',
    upgrade: '#2C648D',
  };
  const bizCounts = BUSINESS_TYPES.map((b) => ({
    ...b,
    color: bizColors[b.id],
    count: clients.filter((c) => c.businessType === b.id).length,
  }));

  // Source Ranking
  const sourceMap = {};
  for (const c of clients) {
    const src = c.source || '其他来源';
    if (!sourceMap[src]) sourceMap[src] = { count: 0, closed: 0 };
    sourceMap[src].count++;
    if (c.stage === 'closed') sourceMap[src].closed++;
  }
  const sourceRank = Object.entries(sourceMap)
    .map(([name, d]) => ({ name, ...d }))
    .sort((a, b) => b.count - a.count);
  const maxSource = Math.max(1, sourceRank[0]?.count || 1);

  // Hot Area Demand Ranking
  const areaMap = {};
  for (const c of clients) {
    if (!c.targetAreas) continue;
    const areaKey = c.targetAreas.split(/[·/\s、,，]/)[0].trim();
    if (!areaKey) continue;
    areaMap[areaKey] = (areaMap[areaKey] || 0) + 1;
  }
  const areaRank = Object.entries(areaMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 6);
  const maxArea = Math.max(1, areaRank[0]?.count || 1);

  // Budget Band Distribution
  const bands = [
    { label: '150万以下（刚需）', test: (v) => v > 0 && v < 150, count: 0 },
    { label: '150–250万（刚改主力）', test: (v) => v >= 150 && v < 250, count: 0 },
    { label: '250–350万（改善四房）', test: (v) => v >= 250 && v < 350, count: 0 },
    { label: '350万以上（高端豪改）', test: (v) => v >= 350, count: 0 },
  ];
  for (const c of clients) {
    const mid = c.budgetMax || c.budgetMin || 0;
    const found = bands.find((b) => b.test(mid));
    if (found) found.count++;
  }
  const maxBand = Math.max(1, ...bands.map((b) => b.count));

  // Build SVG Donut
  const donutSvg = buildDonutSvg(bizCounts, total);

  const viewedOrBeyond = stageCounts.viewing + stageCounts.negotiating + stageCounts.closed;
  const viewRate = total > 0 ? Math.round((viewedOrBeyond / total) * 100) : 0;
  const closeRate = total > 0 ? ((closedList.length / total) * 100).toFixed(1) : '0.0';

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">业绩与转化漏斗</h1>
        <p class="page-subtitle">实时透视客户结构、渠道质量、带看转化率与成交回款进度</p>
      </div>
    </div>

    <section class="kpi-grid">
      <div class="kpi-card" style="cursor:default">
        <div class="kpi-head">
          <span>累计认购成交额</span>
          <span class="icon-slot" style="color:var(--brand-gold)">${icon('home')}</span>
        </div>
        <div class="kpi-value brand">${totalGMV.toLocaleString()} <span style="font-size:14px;font-weight:500">万</span></div>
        <div class="kpi-foot">共成交 ${closedList.length} 套 · 综合成交率 ${closeRate}%</div>
      </div>

      <div class="kpi-card" style="cursor:default">
        <div class="kpi-head">
          <span>预估/实收佣金</span>
          <span class="icon-slot" style="color:var(--status-success)">${icon('chart')}</span>
        </div>
        <div class="kpi-value success">${totalComm.toFixed(1)} <span style="font-size:14px;font-weight:500">万</span></div>
        <div class="kpi-foot">可在成交弹窗录入每单佣金明细</div>
      </div>

      <div class="kpi-card" style="cursor:default">
        <div class="kpi-head">
          <span>累计带看房源次</span>
          <span class="icon-slot" style="color:var(--status-info)">${icon('users')}</span>
        </div>
        <div class="kpi-value">${totalViewings}</div>
        <div class="kpi-foot">带看推进率 ${viewRate}%（总客池 ${total} 人）</div>
      </div>

      <div class="kpi-card" style="cursor:default">
        <div class="kpi-head">
          <span>按时跟进健康度</span>
          <span class="icon-slot" style="color:${onTimeRate >= 80 ? 'var(--status-success)' : 'var(--status-danger)'}">${icon('check')}</span>
        </div>
        <div class="kpi-value ${onTimeRate >= 80 ? 'success' : 'danger'}">${onTimeRate}%</div>
        <div class="kpi-foot">在跟 ${activeList.length} 位 · 当前逾期 ${overdueCount} 位</div>
      </div>
    </section>

    <div class="analytics-grid">
      <!-- Stage Funnel -->
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">销售阶段分布漏斗</h2>
          <span style="font-size:12px;color:var(--text-muted)">总客户 ${total} 人</span>
        </div>
        <div class="panel-body">
          <div class="funnel-rows">
            ${STAGES.map((s) => {
              const cnt = stageCounts[s.id];
              const pct = Math.round((cnt / maxStageCount) * 100);
              const share = total > 0 ? Math.round((cnt / total) * 100) : 0;
              return `
                <div class="funnel-row">
                  <div style="font-size:13px;font-weight:600;display:flex;align-items:center;gap:6px">
                    <span class="stage-dot" style="background:${s.color}"></span>
                    <span>${esc(s.label)}</span>
                  </div>
                  <div class="funnel-track">
                    <div class="funnel-fill" style="width:${cnt === 0 ? 0 : Math.max(10, pct)}%;background:${s.color}">
                      ${cnt > 0 ? cnt : ''}
                    </div>
                  </div>
                  <div style="text-align:right;font-size:12.5px;color:var(--text-secondary)" class="tnum">
                    <strong>${cnt}人</strong> (${share}%)
                  </div>
                </div>
              `;
            }).join('')}
          </div>
        </div>
      </section>

      <!-- Business Mix Donut -->
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">业务类型与客群结构</h2>
          <span style="font-size:12px;color:var(--text-muted)">新房 / 二手 / 置换</span>
        </div>
        <div class="panel-body">
          <div class="donut-wrap">
            ${donutSvg}
            <div class="donut-legend">
              ${bizCounts.map((b) => {
                const pct = total > 0 ? Math.round((b.count / total) * 100) : 0;
                return `
                  <div class="legend-row">
                    <div class="legend-left">
                      <span class="legend-swatch" style="background:${b.color}"></span>
                      <span>${esc(b.label)}</span>
                    </div>
                    <strong class="tnum">${b.count} 人 (${pct}%)</strong>
                  </div>
                `;
              }).join('')}
              <div style="margin-top:8px;padding-top:10px;border-top:1px dashed var(--border-subtle);display:flex;gap:8px;flex-wrap:wrap">
                ${['A', 'B', 'C', 'D'].map((t) => {
                  const cnt = clients.filter((c) => c.tier === t).length;
                  return `<span class="badge badge-tier-${t}">${t}级：${cnt}人</span>`;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- Source Channel ROI -->
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">获客渠道来源排行</h2>
          <span style="font-size:12px;color:var(--text-muted)">识别最高转化渠道</span>
        </div>
        <div class="panel-body">
          ${sourceRank.length === 0 ? `<div class="empty-state" style="padding:24px">暂无来源数据</div>` : `
            <div class="bar-rank-list">
              ${sourceRank.map((s) => `
                <div>
                  <div class="bar-rank-head">
                    <span style="font-weight:600">${esc(s.name)}</span>
                    <span class="tnum" style="color:var(--text-secondary)">
                      ${s.count} 客 ${s.closed > 0 ? `· <strong style="color:var(--status-success)">成 ${s.closed} 单</strong>` : ''}
                    </span>
                  </div>
                  <div class="bar-rank-track">
                    <div class="bar-rank-fill" style="width:${Math.round((s.count / maxSource) * 100)}%"></div>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      </section>

      <!-- Hot Areas & Budget Distribution -->
      <section class="panel">
        <div class="panel-header">
          <h2 class="panel-title">热门需求板块 & 预算区间</h2>
          <span style="font-size:12px;color:var(--text-muted)">辅助提前备盘</span>
        </div>
        <div class="panel-body">
          <div style="margin-bottom:16px">
            <div style="font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:8px">客户高频预算段</div>
            <div class="bar-rank-list">
              ${bands.map((b) => `
                <div>
                  <div class="bar-rank-head">
                    <span>${esc(b.label)}</span>
                    <strong class="tnum">${b.count} 人</strong>
                  </div>
                  <div class="bar-rank-track">
                    <div class="bar-rank-fill" style="width:${Math.round((b.count / maxBand) * 100)}%"></div>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>

          ${areaRank.length > 0 ? `
            <div style="padding-top:12px;border-top:1px dashed var(--border-subtle)">
              <div style="font-size:12px;font-weight:700;color:var(--text-muted);margin-bottom:8px">热门意向区域 TOP ${areaRank.length}</div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${areaRank.map((a) => `
                  <span class="badge badge-gold" style="padding:5px 11px;font-size:12.5px">
                    ${esc(a.name)} · ${a.count}位
                  </span>
                `).join('')}
              </div>
            </div>
          ` : ''}
        </div>
      </section>
    </div>
  `;
}

function buildDonutSvg(items, total) {
  const size = 148;
  const r = 52;
  const c = 2 * Math.PI * r;
  let offset = 0;

  const segments =
    total === 0
      ? `<circle cx="74" cy="74" r="${r}" fill="none" stroke="var(--border-subtle)" stroke-width="18" />`
      : items
          .filter((i) => i.count > 0)
          .map((i) => {
            const len = (i.count / total) * c;
            const seg = `<circle cx="74" cy="74" r="${r}" fill="none" stroke="${i.color}" stroke-width="18" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 74 74)" />`;
            offset += len;
            return seg;
          })
          .join('');

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="flex-shrink:0">
      <circle cx="74" cy="74" r="${r}" fill="none" stroke="var(--bg-subtle)" stroke-width="18" />
      ${segments}
      <text x="74" y="70" text-anchor="middle" fill="var(--text-primary)" font-size="22" font-weight="700">${total}</text>
      <text x="74" y="88" text-anchor="middle" fill="var(--text-muted)" font-size="11.5">总客户数</text>
    </svg>
  `;
}
