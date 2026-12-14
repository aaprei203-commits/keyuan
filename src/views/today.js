/* ==========================================================================
   视图 1：今日跟进工作台 & 逾期红灯预警
   ========================================================================== */

import { store } from '../store.js';
import { STAGE_MAP, BUSINESS_TYPE_MAP, FOLLOWUP_TYPE_MAP } from '../constants.js';
import {
  esc,
  icon,
  formatBudget,
  formatTodayHeader,
  formatDateTime,
  getFollowupHealth,
  daysSinceIso,
  copyText,
  showToast,
} from '../utils.js';

export function renderTodayView(container, app) {
  const clients = store.getClients();
  const advisor = store.state.advisor;
  const { greet, dateLine } = formatTodayHeader();

  const activeClients = clients.filter((c) => c.stage !== 'closed' && c.stage !== 'lost');

  const overdueList = [];
  const todayList = [];
  const staleList = [];

  for (const c of activeClients) {
    const health = getFollowupHealth(c);
    if (health.status === 'overdue') {
      overdueList.push({ client: c, health });
    } else if (health.status === 'today') {
      todayList.push({ client: c, health });
    } else if (health.status === 'stale') {
      staleList.push({ client: c, health });
    }
  }

  overdueList.sort((a, b) => (a.health.daysDiff || 0) - (b.health.daysDiff || 0));
  todayList.sort((a, b) => a.client.tier.localeCompare(b.client.tier));
  staleList.sort((a, b) => (a.health.daysDiff || 0) - (b.health.daysDiff || 0));

  // Stats
  const hotACount = activeClients.filter((c) => c.tier === 'A').length;
  const viewingStageCount = activeClients.filter((c) => c.stage === 'viewing' || c.stage === 'negotiating').length;
  const weekStart = Date.now() - 7 * 86400000;
  let recentViewingLogs = 0;
  const recentFeed = [];

  for (const c of clients) {
    for (const fu of c.followUps || []) {
      const t = new Date(fu.createdAt).getTime();
      if ((fu.type === 'viewing' || fu.type === 'revisit') && t >= weekStart) {
        recentViewingLogs++;
      }
      recentFeed.push({ client: c, fu, time: t });
    }
  }
  recentFeed.sort((a, b) => b.time - a.time);

  const renderTaskRow = ({ client, health }) => {
    const stage = STAGE_MAP[client.stage] || { label: client.stage, color: '#666' };
    const biz = BUSINESS_TYPE_MAP[client.businessType]?.label || '';
    const lastFu = client.followUps && client.followUps[0];
    const staleDays = daysSinceIso(client.lastContactAt || client.createdAt);

    return `
      <div class="task-row" data-client-id="${esc(client.id)}">
        <div class="task-row-main" data-action="open-client" data-id="${esc(client.id)}">
          <div class="task-row-top">
            <span class="badge badge-tier-${esc(client.tier)}">${esc(client.tier)}级</span>
            <span class="task-client-name">${esc(client.name)}</span>
            <span class="badge ${health.badgeClass}">${esc(health.label)}</span>
            <span class="badge badge-neutral">
              <span class="stage-dot" style="background:${stage.color}"></span>
              ${esc(stage.short)}
            </span>
            <span class="badge badge-brand">${esc(biz)}</span>
          </div>
          <div class="task-meta">
            <span class="tnum">${esc(formatBudget(client.budgetMin, client.budgetMax))}</span>
            ${client.targetAreas ? `<span>· ${esc(client.targetAreas)}</span>` : ''}
            ${client.desiredLayout ? `<span>· ${esc(client.desiredLayout)}</span>` : ''}
            <span>· 距上次联系 ${staleDays ?? 0} 天</span>
          </div>
          <div class="task-excerpt">
            ${lastFu ? `最近跟进：${esc(lastFu.content)}` : (client.notes ? `备注：${esc(client.notes)}` : '暂无跟进记录，建议尽快建立首次沟通')}
          </div>
        </div>
        <div class="task-row-actions">
          ${client.phone ? `<a href="tel:${esc(client.phone)}" class="btn btn-outline btn-xs" title="一键拨号">${icon('phone')}<span>拨号</span></a>` : ''}
          ${client.wechat ? `<button type="button" class="btn btn-ghost btn-xs" data-action="copy-wx" data-wx="${esc(client.wechat)}" title="复制微信号">${icon('copy')}<span>微信</span></button>` : ''}
          <button type="button" class="btn btn-ghost btn-xs" data-action="snooze" data-id="${esc(client.id)}" title="顺延至明天">+1天</button>
          <button type="button" class="btn btn-ghost btn-xs" data-action="edit-client" data-id="${esc(client.id)}" title="修改客户信息" aria-label="修改客户">${icon('edit')}</button>
          <button type="button" class="btn btn-primary btn-xs" data-action="quick-log" data-id="${esc(client.id)}">${icon('zap')}<span>记跟进</span></button>
        </div>
      </div>
    `;
  };

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">${esc(greet)}，${esc(advisor.name || '置业顾问')}</h1>
        <p class="page-subtitle">${esc(dateLine)} · ${overdueList.length > 0 ? `有 ${overdueList.length} 位客户已逾期未联，建议优先处理防流失` : '今日节奏健康，继续稳步推进高意向客户带看与复访'}</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        <button type="button" class="btn btn-outline btn-sm" data-action="go-kanban">查看漏斗看板</button>
        <button type="button" class="btn btn-primary btn-sm" data-action="add-client">${icon('plus')}<span>录入新客</span></button>
      </div>
    </div>

    <section class="kpi-grid">
      <button type="button" class="kpi-card ${overdueList.length > 0 ? 'alert-hot' : ''}" data-kpi="overdue">
        <div class="kpi-head">
          <span>红灯逾期未联</span>
          <span class="icon-slot" style="color:var(--status-danger)">${icon('alert')}</span>
        </div>
        <div class="kpi-value ${overdueList.length > 0 ? 'danger' : ''}">${overdueList.length}</div>
        <div class="kpi-foot">${overdueList.length > 0 ? '优先回访，防止切客丢单' : '零逾期，跟进节奏极佳'}</div>
      </button>

      <button type="button" class="kpi-card" data-kpi="today">
        <div class="kpi-head">
          <span>今日计划跟进</span>
          <span class="icon-slot" style="color:var(--status-warning)">${icon('clock')}</span>
        </div>
        <div class="kpi-value warning">${todayList.length}</div>
        <div class="kpi-foot">含新客回访、约看确认与逼定</div>
      </button>

      <button type="button" class="kpi-card" data-kpi="hot">
        <div class="kpi-head">
          <span>高意向 A 级客</span>
          <span class="icon-slot" style="color:var(--brand-primary)">${icon('users')}</span>
        </div>
        <div class="kpi-value brand">${hotACount}</div>
        <div class="kpi-foot">带看/逼定阶段共 ${viewingStageCount} 位活跃客</div>
      </button>

      <button type="button" class="kpi-card" data-kpi="analytics">
        <div class="kpi-head">
          <span>近7日带看/复访</span>
          <span class="icon-slot" style="color:var(--status-success)">${icon('home')}</span>
        </div>
        <div class="kpi-value success">${recentViewingLogs}</div>
        <div class="kpi-foot">点击查看完整漏斗与成交统计</div>
      </button>
    </section>

    <div class="today-grid">
      <div>
        ${overdueList.length > 0 ? `
          <section class="panel task-section" style="border-color:var(--status-danger-border)">
            <div class="panel-header" style="background:var(--status-danger-bg)">
              <h2 class="panel-title" style="color:var(--status-danger)">
                ${icon('alert')}
                <span>红灯预警 · 已逾期未跟进 (${overdueList.length})</span>
              </h2>
              <span style="font-size:12px;color:var(--status-danger)">按逾期天数倒序</span>
            </div>
            <div class="task-list">
              ${overdueList.map(renderTaskRow).join('')}
            </div>
          </section>
        ` : ''}

        <section class="panel task-section">
          <div class="panel-header">
            <h2 class="panel-title">
              ${icon('sun')}
              <span>今日必跟进清单 (${todayList.length})</span>
            </h2>
            <button type="button" class="btn btn-ghost btn-xs" data-action="go-clients">查看全部客户 →</button>
          </div>
          ${todayList.length > 0 ? `
            <div class="task-list">${todayList.map(renderTaskRow).join('')}</div>
          ` : `
            <div class="empty-state">
              <div class="empty-state-icon">${icon('check')}</div>
              <h4>今日计划跟进已清零</h4>
              <p>可以去“客户名录”筛选近 7 天未联客户，或用“话术库”发一波新盘动态保持热度。</p>
              <button type="button" class="btn btn-soft btn-sm" data-action="go-scripts">打开微信回访话术库</button>
            </div>
          `}
        </section>

        ${staleList.length > 0 ? `
          <section class="panel task-section">
            <div class="panel-header">
              <h2 class="panel-title">
                ${icon('clock')}
                <span>超 7 天未联系 · 防沉默激活 (${staleList.length})</span>
              </h2>
              <span style="font-size:12px;color:var(--text-muted)">建议发新盘/降价房源唤醒</span>
            </div>
            <div class="task-list">${staleList.map(renderTaskRow).join('')}</div>
          </section>
        ` : ''}
      </div>

      <!-- Right Column: Recent Follow-up Activity Feed -->
      <aside class="panel">
        <div class="panel-header">
          <h2 class="panel-title">最近跟进动态</h2>
          <button type="button" class="btn btn-soft btn-xs" data-action="quick-log-any">${icon('zap')}<span>速记一条</span></button>
        </div>
        <div class="panel-body">
          ${recentFeed.length > 0 ? `
            <div class="feed-list">
              ${recentFeed.slice(0, 8).map(({ client, fu }) => {
                const ft = FOLLOWUP_TYPE_MAP[fu.type]?.label || '跟进';
                return `
                  <div class="feed-item" style="cursor:pointer" data-action="open-client" data-id="${esc(client.id)}">
                    <div class="feed-dot">${esc((client.name || '?').slice(0, 1))}</div>
                    <div class="feed-body">
                      <div class="feed-head">
                        <strong>${esc(client.name)} <span class="badge badge-neutral" style="font-weight:500">${esc(ft)}</span></strong>
                        <span style="font-size:11px;color:var(--text-muted)" class="tnum">${esc(formatDateTime(fu.createdAt).slice(5))}</span>
                      </div>
                      <div class="feed-content">${esc(fu.content)}</div>
                    </div>
                  </div>
                `;
              }).join('')}
            </div>
          ` : `
            <div class="empty-state" style="padding:26px 12px">
              <p>还没有跟进记录，点击“速记一条”开始记录吧</p>
            </div>
          `}
        </div>
      </aside>
    </div>
  `;

  container.onclick = (e) => {
    const kpiBtn = e.target.closest('[data-kpi]');
    if (kpiBtn) {
      const k = kpiBtn.dataset.kpi;
      if (k === 'overdue') app.navigate('clients', { health: 'overdue' });
      else if (k === 'today') app.navigate('clients', { health: 'today' });
      else if (k === 'hot') app.navigate('clients', { tier: 'A' });
      else if (k === 'analytics') app.navigate('analytics');
      return;
    }

    const act = e.target.closest('[data-action]');
    if (!act) return;
    const action = act.dataset.action;
    const id = act.dataset.id;

    if (action === 'open-client') app.openClientDrawer(id);
    else if (action === 'edit-client') app.openClientFormModal(id);
    else if (action === 'quick-log') app.openQuickFollowUpModal(id);
    else if (action === 'quick-log-any') app.openQuickFollowUpModal(null);
    else if (action === 'add-client') app.openClientFormModal(null);
    else if (action === 'go-kanban') app.navigate('kanban');
    else if (action === 'go-clients') app.navigate('clients');
    else if (action === 'go-scripts') app.navigate('scripts');
    else if (action === 'copy-wx') copyText(act.dataset.wx, `已复制微信号：${act.dataset.wx}`);
    else if (action === 'snooze') {
      store.snoozeFollowUp(id, 1);
      showToast('已顺延至明天跟进', 'success');
    }
  };
}
