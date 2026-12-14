/* ==========================================================================
   视图 2：客户名录（多维筛选、排序、表格/卡片视图切换、批量操作）
   ========================================================================== */

import { store } from '../store.js';
import { STAGES, STAGE_MAP, BUSINESS_TYPES, BUSINESS_TYPE_MAP } from '../constants.js';
import {
  esc,
  icon,
  formatBudget,
  formatShortDate,
  getFollowupHealth,
  copyText,
  showToast,
} from '../utils.js';

const filterState = {
  businessType: 'all',
  tier: 'all',
  stage: 'all',
  health: 'all',
  sort: 'next_asc',
  displayMode: window.innerWidth <= 960 ? 'cards' : 'table',
  selectedIds: new Set(),
};

export function applyClientsPresetFilter(preset = {}) {
  if (preset.health) filterState.health = preset.health;
  if (preset.tier) filterState.tier = preset.tier;
  if (preset.stage) filterState.stage = preset.stage;
  if (preset.businessType) filterState.businessType = preset.businessType;
}

export function renderClientsView(container, app) {
  const query = (app.searchQuery || '').trim().toLowerCase();
  const allClients = store.getClients();

  const filtered = allClients.filter((c) => {
    if (filterState.businessType !== 'all' && c.businessType !== filterState.businessType) return false;
    if (filterState.tier !== 'all' && c.tier !== filterState.tier) return false;
    if (filterState.stage !== 'all' && c.stage !== filterState.stage) return false;
    if (filterState.health !== 'all') {
      const h = getFollowupHealth(c);
      if (filterState.health === 'overdue' && h.status !== 'overdue') return false;
      if (filterState.health === 'today' && h.status !== 'today' && h.status !== 'overdue') return false;
      if (filterState.health === 'stale' && h.status !== 'stale') return false;
    }
    if (query) {
      const propNames = (c.properties || []).map((p) => p.name).join(' ');
      const haystack = [
        c.name, c.phone, c.wechat, c.targetAreas, c.schoolMetroReq,
        c.desiredLayout, c.notes, c.painPoints, propNames, (c.focusTags || []).join(' '),
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  // Sorting
  filtered.sort((a, b) => {
    if (filterState.sort === 'next_asc') {
      const da = a.nextFollowUpDate || '9999-12-31';
      const db = b.nextFollowUpDate || '9999-12-31';
      return da.localeCompare(db);
    }
    if (filterState.sort === 'budget_desc') {
      return (b.budgetMax || b.budgetMin || 0) - (a.budgetMax || a.budgetMin || 0);
    }
    if (filterState.sort === 'contact_desc') {
      return new Date(b.lastContactAt || 0) - new Date(a.lastContactAt || 0);
    }
    return new Date(b.createdAt || 0) - new Date(a.createdAt || 0);
  });

  // Clean stale selected IDs
  const validSet = new Set(filtered.map((c) => c.id));
  for (const id of Array.from(filterState.selectedIds)) {
    if (!validSet.has(id)) filterState.selectedIds.delete(id);
  }

  const isMobile = window.innerWidth <= 960;
  const effectiveMode = isMobile ? 'cards' : filterState.displayMode;

  const renderCard = (c) => {
    const stage = STAGE_MAP[c.stage] || { label: c.stage, color: '#777' };
    const biz = BUSINESS_TYPE_MAP[c.businessType]?.label || '';
    const health = getFollowupHealth(c);
    const lastFu = c.followUps && c.followUps[0];

    return `
      <article class="client-card" data-client-id="${esc(c.id)}">
        <div class="client-card-head">
          <div class="cell-client" data-action="open" data-id="${esc(c.id)}">
            <div class="avatar-circle">${esc((c.name || '?').slice(0, 1))}</div>
            <div>
              <div class="client-name-link">${esc(c.name)}</div>
              <div class="sub-line tnum">${esc(c.phone || c.wechat || '暂无联系方式')}</div>
            </div>
          </div>
          <span class="badge ${health.badgeClass}">${esc(health.label)}</span>
        </div>

        <div class="client-card-tags">
          <span class="badge badge-tier-${esc(c.tier)}">${esc(c.tier)}级</span>
          <span class="badge badge-brand">${esc(biz)}</span>
          <span class="badge badge-neutral">
            <span class="stage-dot" style="background:${stage.color}"></span>
            ${esc(stage.label)}
          </span>
          ${(c.properties || []).length > 0 ? `<span class="badge badge-gold">已看 ${c.properties.length} 套</span>` : ''}
        </div>

        <div class="client-card-specs" data-action="open" data-id="${esc(c.id)}" style="cursor:pointer">
          <div>
            <div class="spec-label">购房预算</div>
            <div class="spec-val tnum">${esc(formatBudget(c.budgetMin, c.budgetMax))}</div>
          </div>
          <div>
            <div class="spec-label">意向板块</div>
            <div class="spec-val">${esc(c.targetAreas || '待确认')}</div>
          </div>
          <div>
            <div class="spec-label">目标户型</div>
            <div class="spec-val">${esc(c.desiredLayout || '待确认')}</div>
          </div>
          <div>
            <div class="spec-label">学区 / 地铁</div>
            <div class="spec-val">${esc(c.schoolMetroReq || '无特殊限制')}</div>
          </div>
        </div>

        <div class="client-card-note" data-action="open" data-id="${esc(c.id)}" style="cursor:pointer">
          ${lastFu ? `最新：${esc(lastFu.content)}` : esc(c.notes || '点击查看详情并记录跟进')}
        </div>

        <div class="client-card-foot">
          <div style="display:flex;gap:4px">
            <button type="button" class="btn btn-ghost btn-xs" data-action="edit-client" data-id="${esc(c.id)}" title="修改客户" aria-label="修改客户">${icon('edit')}<span>改</span></button>
            <button type="button" class="btn btn-ghost btn-xs" style="color:var(--status-danger)" data-action="del-client" data-id="${esc(c.id)}" title="删除客户" aria-label="删除客户">${icon('trash')}<span>删</span></button>
          </div>
          <div style="display:flex;gap:6px">
            ${c.phone ? `<a href="tel:${esc(c.phone)}" class="btn btn-outline btn-xs">${icon('phone')}<span>电话</span></a>` : ''}
            <button type="button" class="btn btn-soft btn-xs" data-action="quick-log" data-id="${esc(c.id)}">记跟进</button>
            <button type="button" class="btn btn-primary btn-xs" data-action="open" data-id="${esc(c.id)}">详情</button>
          </div>
        </div>
      </article>
    `;
  };

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">客户名录 <span style="font-size:14px;font-weight:500;color:var(--text-muted)" class="tnum">(${filtered.length} / ${allClients.length})</span></h1>
        <p class="page-subtitle">支持按新房/二手/置换、等级、阶段及跟进状态快速筛选，点击客户行进入跟进详情</p>
      </div>
      <div style="display:flex;gap:8px;flex-wrap:wrap">
        ${!isMobile ? `
          <div class="studio-tabs" style="margin:0">
            <button type="button" class="studio-tab ${effectiveMode === 'table' ? 'active' : ''}" data-mode="table">表格</button>
            <button type="button" class="studio-tab ${effectiveMode === 'cards' ? 'active' : ''}" data-mode="cards">卡片</button>
          </div>
        ` : ''}
        <button type="button" class="btn btn-outline btn-sm" data-action="export-csv">${icon('download')}<span>导出Excel</span></button>
        <button type="button" class="btn btn-primary btn-sm" data-action="add-client">${icon('plus')}<span>新增客户</span></button>
      </div>
    </div>

    <div class="filter-bar">
      <div class="filter-row">
        <div class="pill-group">
          <button type="button" class="filter-pill ${filterState.businessType === 'all' ? 'active' : ''}" data-filter-biz="all">全部业务</button>
          ${BUSINESS_TYPES.map((b) => `
            <button type="button" class="filter-pill ${filterState.businessType === b.id ? 'active' : ''}" data-filter-biz="${b.id}">${esc(b.label)}</button>
          `).join('')}
        </div>

        <div class="pill-group">
          <button type="button" class="filter-pill ${filterState.tier === 'all' ? 'active' : ''}" data-filter-tier="all">全部等级</button>
          ${['A', 'B', 'C', 'D'].map((t) => `
            <button type="button" class="filter-pill ${filterState.tier === t ? 'active' : ''}" data-filter-tier="${t}">${t}级</button>
          `).join('')}
        </div>
      </div>

      <div class="filter-row">
        <div class="pill-group">
          <select class="select-compact" id="filterStageSelect" aria-label="阶段筛选">
            <option value="all" ${filterState.stage === 'all' ? 'selected' : ''}>全部跟进阶段</option>
            ${STAGES.map((s) => `<option value="${s.id}" ${filterState.stage === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>

          <select class="select-compact" id="filterHealthSelect" aria-label="提醒状态筛选">
            <option value="all" ${filterState.health === 'all' ? 'selected' : ''}>全部跟进状态</option>
            <option value="overdue" ${filterState.health === 'overdue' ? 'selected' : ''}>仅看红灯逾期</option>
            <option value="today" ${filterState.health === 'today' ? 'selected' : ''}>逾期 + 今日必跟进</option>
            <option value="stale" ${filterState.health === 'stale' ? 'selected' : ''}>超7天未联</option>
          </select>

          ${(filterState.businessType !== 'all' || filterState.tier !== 'all' || filterState.stage !== 'all' || filterState.health !== 'all' || query) ? `
            <button type="button" class="btn btn-ghost btn-xs" data-action="reset-filters">重置筛选</button>
          ` : ''}
        </div>

        <div style="display:flex;align-items:center;gap:8px">
          <span style="font-size:12px;color:var(--text-muted)">排序：</span>
          <select class="select-compact" id="sortSelect" aria-label="排序方式">
            <option value="next_asc" ${filterState.sort === 'next_asc' ? 'selected' : ''}>下次跟进时间（紧急优先）</option>
            <option value="budget_desc" ${filterState.sort === 'budget_desc' ? 'selected' : ''}>购房预算从高到低</option>
            <option value="contact_desc" ${filterState.sort === 'contact_desc' ? 'selected' : ''}>最近联系时间</option>
            <option value="created_desc" ${filterState.sort === 'created_desc' ? 'selected' : ''}>最新录入优先</option>
          </select>
        </div>
      </div>
    </div>

    ${filterState.selectedIds.size > 0 ? `
      <div class="batch-bar">
        <div style="font-size:13px;font-weight:600;color:var(--brand-primary)">
          已选中 ${filterState.selectedIds.size} 位客户
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select class="select-compact" id="batchStageSelect">
            <option value="">批量修改阶段…</option>
            ${STAGES.map((s) => `<option value="${s.id}">${esc(s.label)}</option>`).join('')}
          </select>
          <button type="button" class="btn btn-outline btn-xs" data-action="batch-export">导出选中CSV</button>
          <button type="button" class="btn btn-danger-soft btn-xs" data-action="batch-delete">批量删除</button>
          <button type="button" class="btn btn-ghost btn-xs" data-action="batch-clear">取消</button>
        </div>
      </div>
    ` : ''}

    ${filtered.length === 0 ? `
      <div class="panel">
        <div class="empty-state">
          <div class="empty-state-icon">${icon('users')}</div>
          <h4>没有符合条件的客户</h4>
          <p>${query ? `未搜索到包含“${esc(query)}”的客户` : '可以放宽筛选条件，或点击下方新增第一位购房客户'}</p>
          <button type="button" class="btn btn-primary btn-sm" data-action="add-client">${icon('plus')}<span>新增客户</span></button>
        </div>
      </div>
    ` : effectiveMode === 'cards' ? `
      <div class="client-card-grid">
        ${filtered.map(renderCard).join('')}
      </div>
    ` : `
      <div class="panel">
        <div class="table-wrap">
          <table class="crm-table">
            <thead>
              <tr>
                <th style="width:36px"><input type="checkbox" id="selectAllClients" ${filterState.selectedIds.size === filtered.length && filtered.length > 0 ? 'checked' : ''} /></th>
                <th>客户 / 联系方式</th>
                <th>业务与等级</th>
                <th>预算 / 目标需求</th>
                <th>跟进阶段</th>
                <th>下次跟进提醒</th>
                <th>带看记录</th>
                <th style="text-align:right">快捷操作</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map((c) => {
                const stage = STAGE_MAP[c.stage] || { label: c.stage, color: '#777' };
                const biz = BUSINESS_TYPE_MAP[c.businessType]?.label || '';
                const health = getFollowupHealth(c);
                return `
                  <tr>
                    <td>
                      <input type="checkbox" class="client-row-check" value="${esc(c.id)}" ${filterState.selectedIds.has(c.id) ? 'checked' : ''} />
                    </td>
                    <td>
                      <div class="cell-client" data-action="open" data-id="${esc(c.id)}">
                        <div class="avatar-circle">${esc((c.name || '?').slice(0, 1))}</div>
                        <div>
                          <div class="client-name-link">${esc(c.name)}</div>
                          <div class="sub-line tnum">${esc(c.phone || '未留电话')}${c.wechat ? ' · 微信:' + esc(c.wechat) : ''}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div style="display:flex;gap:5px;flex-wrap:wrap">
                        <span class="badge badge-tier-${esc(c.tier)}">${esc(c.tier)}级</span>
                        <span class="badge badge-brand">${esc(biz)}</span>
                      </div>
                      <div class="sub-line">${esc(c.source || '')}</div>
                    </td>
                    <td style="cursor:pointer" data-action="open" data-id="${esc(c.id)}">
                      <div style="font-weight:700" class="tnum">${esc(formatBudget(c.budgetMin, c.budgetMax))}</div>
                      <div class="sub-line">${esc(c.targetAreas || '未填板块')}${c.desiredLayout ? ' · ' + esc(c.desiredLayout) : ''}</div>
                    </td>
                    <td>
                      <span class="badge badge-neutral">
                        <span class="stage-dot" style="background:${stage.color}"></span>
                        ${esc(stage.label)}
                      </span>
                      ${c.stage === 'closed' && c.dealAmount ? `<div class="sub-line tnum" style="color:var(--status-success)">成交 ${c.dealAmount}万</div>` : ''}
                    </td>
                    <td>
                      <span class="badge ${health.badgeClass}">${esc(health.label)}</span>
                      <div class="sub-line">上次：${esc(formatShortDate(c.lastContactAt))}</div>
                    </td>
                    <td style="cursor:pointer" data-action="open-props" data-id="${esc(c.id)}">
                      <span style="font-weight:600" class="tnum">${(c.properties || []).length} 套</span>
                      <div class="sub-line">${c.properties?.[0]?.name ? esc(c.properties[0].name) : '暂未带看'}</div>
                    </td>
                    <td>
                      <div style="display:flex;justify-content:flex-end;gap:5px">
                        <button type="button" class="btn btn-soft btn-xs" data-action="quick-log" data-id="${esc(c.id)}">记跟进</button>
                        <button type="button" class="btn btn-outline btn-xs" data-action="open" data-id="${esc(c.id)}">详情</button>
                        <button type="button" class="btn btn-ghost btn-xs" data-action="edit-client" data-id="${esc(c.id)}" title="修改客户信息" aria-label="修改客户">${icon('edit')}</button>
                        <button type="button" class="btn btn-ghost btn-xs" style="color:var(--status-danger)" data-action="del-client" data-id="${esc(c.id)}" title="删除客户" aria-label="删除客户">${icon('trash')}</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `}
  `;

  // Bind controls
  container.querySelector('#filterStageSelect')?.addEventListener('change', (e) => {
    filterState.stage = e.target.value;
    renderClientsView(container, app);
  });
  container.querySelector('#filterHealthSelect')?.addEventListener('change', (e) => {
    filterState.health = e.target.value;
    renderClientsView(container, app);
  });
  container.querySelector('#sortSelect')?.addEventListener('change', (e) => {
    filterState.sort = e.target.value;
    renderClientsView(container, app);
  });

  container.querySelector('#selectAllClients')?.addEventListener('change', (e) => {
    if (e.target.checked) filtered.forEach((c) => filterState.selectedIds.add(c.id));
    else filterState.selectedIds.clear();
    renderClientsView(container, app);
  });

  container.querySelectorAll('.client-row-check').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      if (e.target.checked) filterState.selectedIds.add(e.target.value);
      else filterState.selectedIds.delete(e.target.value);
      renderClientsView(container, app);
    });
  });

  container.querySelector('#batchStageSelect')?.addEventListener('change', (e) => {
    const targetStage = e.target.value;
    if (!targetStage) return;
    const count = filterState.selectedIds.size;
    for (const id of filterState.selectedIds) {
      store.moveStage(id, targetStage);
    }
    filterState.selectedIds.clear();
    showToast(`已批量推进 ${count} 位客户阶段`, 'success');
  });

  container.onclick = (e) => {
    const bizBtn = e.target.closest('[data-filter-biz]');
    if (bizBtn) {
      filterState.businessType = bizBtn.dataset.filterBiz;
      renderClientsView(container, app);
      return;
    }
    const tierBtn = e.target.closest('[data-filter-tier]');
    if (tierBtn) {
      filterState.tier = tierBtn.dataset.filterTier;
      renderClientsView(container, app);
      return;
    }
    const modeBtn = e.target.closest('[data-mode]');
    if (modeBtn) {
      filterState.displayMode = modeBtn.dataset.mode;
      renderClientsView(container, app);
      return;
    }
    const act = e.target.closest('[data-action]');
    if (!act) return;
    const action = act.dataset.action;
    const id = act.dataset.id;

    if (action === 'open') app.openClientDrawer(id, 'timeline');
    else if (action === 'open-props') app.openClientDrawer(id, 'properties');
    else if (action === 'quick-log') app.openQuickFollowUpModal(id);
    else if (action === 'add-client') app.openClientFormModal(null);
    else if (action === 'edit-client') app.openClientFormModal(id);
    else if (action === 'del-client') {
      const target = store.getClient(id);
      if (target && confirm(`确认删除客户「${target.name}」及其全部跟进与带看记录？`)) {
        store.deleteClient(id);
        filterState.selectedIds.delete(id);
        showToast(`已删除客户「${target.name}」`, 'success');
      }
    }
    else if (action === 'copy-wx') copyText(act.dataset.wx, `已复制微信号：${act.dataset.wx}`);
    else if (action === 'reset-filters') {
      filterState.businessType = 'all';
      filterState.tier = 'all';
      filterState.stage = 'all';
      filterState.health = 'all';
      app.clearSearch();
      renderClientsView(container, app);
    } else if (action === 'export-csv') {
      downloadCSV(store.exportClientsCSV(filtered), `房产客户名录_${new Date().toISOString().slice(0, 10)}.csv`);
      showToast(`已导出 ${filtered.length} 位客户到 Excel CSV`, 'success');
    } else if (action === 'batch-export') {
      const subset = filtered.filter((c) => filterState.selectedIds.has(c.id));
      downloadCSV(store.exportClientsCSV(subset), `选中客户_${subset.length}人.csv`);
      showToast(`已导出选中的 ${subset.length} 位客户`, 'success');
    } else if (action === 'batch-delete') {
      if (confirm(`确认删除选中的 ${filterState.selectedIds.size} 位客户？该操作无法撤销。`)) {
        store.deleteClients(Array.from(filterState.selectedIds));
        filterState.selectedIds.clear();
        showToast('已批量删除选中客户', 'success');
      }
    } else if (action === 'batch-clear') {
      filterState.selectedIds.clear();
      renderClientsView(container, app);
    }
  };
}

export function downloadCSV(content, filename) {
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
