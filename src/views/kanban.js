/* ==========================================================================
   视图 3：销售漏斗看板（电脑端支持拖拽跨列推进阶段 + 手机端阶段Tab一键切换）
   ========================================================================== */

import { store } from '../store.js';
import { STAGES, BUSINESS_TYPE_MAP } from '../constants.js';
import { esc, icon, formatBudget, getFollowupHealth, showToast } from '../utils.js';

let activeMobileStage = 'viewing';
let dragClientId = null;

export function renderKanbanView(container, app) {
  const clients = store.getClients();
  const query = (app.searchQuery || '').trim().toLowerCase();
  const list = query
    ? clients.filter((c) =>
        [c.name, c.phone, c.targetAreas, c.desiredLayout].join(' ').toLowerCase().includes(query)
      )
    : clients;

  const byStage = Object.fromEntries(STAGES.map((s) => [s.id, []]));
  for (const c of list) {
    if (byStage[c.stage]) byStage[c.stage].push(c);
    else byStage.new.push(c);
  }

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">销售漏斗看板</h1>
        <p class="page-subtitle">电脑端可直接拖拽卡片推进客户阶段；手机端点击上方阶段标签切换，点击卡片右下角一键推进</p>
      </div>
      <div style="display:flex;gap:8px">
        <button type="button" class="btn btn-primary btn-sm" data-action="add-client">${icon('plus')}<span>新增客户</span></button>
      </div>
    </div>

    <!-- Mobile Stage Pill Switcher -->
    <div class="kanban-mobile-tabs" id="kanbanMobileTabs">
      ${STAGES.map((s) => `
        <button type="button" class="filter-pill ${activeMobileStage === s.id ? 'active' : ''}" data-mobile-stage="${s.id}">
          ${esc(s.short)} (${byStage[s.id].length})
        </button>
      `).join('')}
    </div>

    <div class="kanban-board">
      ${STAGES.map((s) => {
        const items = byStage[s.id];
        const totalBudget = items.reduce((sum, c) => sum + (c.dealAmount || c.budgetMax || c.budgetMin || 0), 0);
        return `
          <section class="kanban-col ${activeMobileStage === s.id ? 'mobile-active' : ''}" data-stage-col="${s.id}">
            <div class="kanban-col-head">
              <div class="kanban-col-title">
                <span class="stage-dot" style="background:${s.color};width:9px;height:9px"></span>
                <span>${esc(s.label)}</span>
                <span class="badge badge-neutral tnum">${items.length}</span>
              </div>
              <span class="kanban-col-meta">${totalBudget > 0 ? `约 ${Math.round(totalBudget)}万` : ''}</span>
            </div>

            <div class="kanban-cards" data-drop-stage="${s.id}">
              ${items.length === 0 ? `
                <div style="text-align:center;padding:28px 10px;font-size:12px;color:var(--text-muted);border:1px dashed var(--border-strong);border-radius:var(--radius-sm)">
                  暂无客户<br/>拖拽卡片至此列
                </div>
              ` : items.map((c) => {
                const health = getFollowupHealth(c);
                const biz = BUSINESS_TYPE_MAP[c.businessType]?.label || '';
                const nextStageIndex = STAGES.findIndex((st) => st.id === s.id) + 1;
                const nextStage = nextStageIndex < 5 ? STAGES[nextStageIndex] : null;
                const enableDrag = window.innerWidth > 960;
                return `
                  <article class="kanban-card" ${enableDrag ? 'draggable="true"' : ''} data-card-id="${esc(c.id)}">
                    <div class="kanban-card-top" data-action="open" data-id="${esc(c.id)}">
                      <span class="kanban-card-name">${esc(c.name)}</span>
                      <span class="badge badge-tier-${esc(c.tier)}">${esc(c.tier)}级</span>
                    </div>
                    <div class="kanban-card-info" data-action="open" data-id="${esc(c.id)}">
                      <div style="font-weight:600;color:var(--text-primary)" class="tnum">
                        ${c.stage === 'closed' && c.dealAmount ? `成交 ${c.dealAmount}万` : esc(formatBudget(c.budgetMin, c.budgetMax))}
                        <span style="font-weight:400;color:var(--text-muted)"> · ${esc(biz)}</span>
                      </div>
                      <div style="margin-top:3px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">
                        ${esc(c.targetAreas || '意向板块待定')}
                      </div>
                      ${c.properties && c.properties.length > 0 ? `
                        <div style="margin-top:4px;font-size:11.5px;color:var(--brand-gold-text)">
                          意向盘：${esc(c.properties[0].name)}${c.properties.length > 1 ? ` 等${c.properties.length}套` : ''}
                        </div>
                      ` : ''}
                    </div>
                    <div class="kanban-card-foot">
                      <span class="badge ${health.badgeClass}" style="font-size:11px">${esc(health.label)}</span>
                      <div style="display:flex;gap:3px;align-items:center">
                        <button type="button" class="btn btn-ghost btn-xs" data-action="edit-client" data-id="${esc(c.id)}" title="修改客户" aria-label="修改客户">${icon('edit')}</button>
                        <button type="button" class="btn btn-ghost btn-xs" data-action="quick-log" data-id="${esc(c.id)}" title="记录跟进">跟进</button>
                        ${nextStage ? `
                          <button type="button" class="btn btn-soft btn-xs" data-action="advance" data-id="${esc(c.id)}" data-target="${nextStage.id}" title="推进至${esc(nextStage.label)}">→ ${esc(nextStage.short)}</button>
                        ` : ''}
                      </div>
                    </div>
                  </article>
                `;
              }).join('')}
            </div>
          </section>
        `;
      }).join('')}
    </div>
  `;

  // Drag and Drop events
  container.querySelectorAll('.kanban-card').forEach((card) => {
    card.addEventListener('dragstart', (e) => {
      dragClientId = card.dataset.cardId;
      card.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', dragClientId);
    });
    card.addEventListener('dragend', () => {
      card.classList.remove('dragging');
      dragClientId = null;
      container.querySelectorAll('.kanban-col').forEach((col) => col.classList.remove('drag-over'));
    });
  });

  container.querySelectorAll('.kanban-col').forEach((col) => {
    col.addEventListener('dragover', (e) => {
      e.preventDefault();
      col.classList.add('drag-over');
    });
    col.addEventListener('dragleave', (e) => {
      if (!col.contains(e.relatedTarget)) {
        col.classList.remove('drag-over');
      }
    });
    col.addEventListener('drop', (e) => {
      e.preventDefault();
      col.classList.remove('drag-over');
      const targetStage = col.dataset.stageCol;
      const cid = dragClientId || e.dataTransfer.getData('text/plain');
      if (cid && targetStage) {
        handleStageTransition(cid, targetStage, app);
      }
    });
  });

  container.onclick = (e) => {
    const mobTab = e.target.closest('[data-mobile-stage]');
    if (mobTab) {
      activeMobileStage = mobTab.dataset.mobileStage;
      renderKanbanView(container, app);
      return;
    }
    const act = e.target.closest('[data-action]');
    if (!act) return;
    const action = act.dataset.action;
    if (action === 'add-client') app.openClientFormModal(null);
    else if (action === 'edit-client') app.openClientFormModal(act.dataset.id);
    else if (action === 'open') app.openClientDrawer(act.dataset.id);
    else if (action === 'quick-log') app.openQuickFollowUpModal(act.dataset.id);
    else if (action === 'advance') {
      handleStageTransition(act.dataset.id, act.dataset.target, app);
    }
  };
}

function handleStageTransition(clientId, targetStage, app) {
  const client = store.getClient(clientId);
  if (!client || client.stage === targetStage) return;
  if (targetStage === 'closed') {
    app.openDealCloseModal(clientId);
  } else {
    const st = STAGES.find((s) => s.id === targetStage);
    store.moveStage(clientId, targetStage);
    showToast(`${client.name} 已推进至「${st?.label || targetStage}」`, 'success');
  }
}
