/* ==========================================================================
   右侧滑出式客户详情抽屉（跟进时间轴 + 购房画像 + 带看房源对比矩阵）
   ========================================================================== */

import { store } from '../store.js';
import {
  STAGES,
  BUSINESS_TYPE_MAP,
  FOLLOWUP_TYPES,
  FOLLOWUP_TYPE_MAP,
  QUICK_FOLLOWUP_TAGS,
  PROPERTY_STATUS_MAP,
} from '../constants.js';
import {
  esc,
  icon,
  todayStr,
  formatBudget,
  formatDateTime,
  getFollowupHealth,
  starsText,
  copyText,
  showToast,
} from '../utils.js';
import { openPosterForClient } from '../views/scripts.js';

let currentClientId = null;
let currentTab = 'timeline'; // 'timeline' | 'profile' | 'properties'
let propDisplayMode = 'cards'; // 'cards' | 'compare'

function syncDrawerScrollLock() {
  const modalOpen = !document.getElementById('modalHost')?.classList.contains('hidden');
  const drawerOpen = !document.getElementById('clientDrawer')?.classList.contains('hidden');
  const locked = modalOpen || drawerOpen;
  document.documentElement.classList.toggle('scroll-locked', locked);
  document.body.classList.toggle('scroll-locked', locked);
}

export function openDrawer(clientId, initialTab = 'timeline', app) {
  currentClientId = clientId;
  currentTab = initialTab;
  renderDrawer(app);
  document.getElementById('drawerBackdrop')?.classList.remove('hidden');
  const drawer = document.getElementById('clientDrawer');
  if (drawer) {
    drawer.classList.remove('hidden');
    drawer.setAttribute('aria-hidden', 'false');
  }
  syncDrawerScrollLock();
}

export function closeDrawer() {
  currentClientId = null;
  document.getElementById('drawerBackdrop')?.classList.add('hidden');
  const drawer = document.getElementById('clientDrawer');
  if (drawer) {
    drawer.classList.add('hidden');
    drawer.setAttribute('aria-hidden', 'true');
  }
  syncDrawerScrollLock();
}

export function refreshDrawerIfOpen(app) {
  if (!currentClientId) return;
  const exists = store.getClient(currentClientId);
  if (!exists) {
    closeDrawer();
    return;
  }
  renderDrawer(app);
}

function renderDrawer(app) {
  const drawer = document.getElementById('clientDrawer');
  const client = store.getClient(currentClientId);
  if (!drawer || !client) return;

  const health = getFollowupHealth(client);
  const biz = BUSINESS_TYPE_MAP[client.businessType]?.label || '';
  const followUps = client.followUps || [];
  const properties = client.properties || [];

  let bodyHtml = '';

  if (currentTab === 'timeline') {
    bodyHtml = `
      <form class="composer-card" id="drawerFollowUpForm">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px;flex-wrap:wrap">
          <strong style="font-size:13.5px">快速记一条跟进</strong>
          <div style="display:flex;gap:6px;flex-wrap:wrap">
            <select class="select-compact" name="type" aria-label="跟进方式">
              ${FOLLOWUP_TYPES.map((ft) => `<option value="${ft.id}">${esc(ft.label)}</option>`).join('')}
            </select>
            <select class="select-compact" name="updateStage" aria-label="同步更新阶段">
              ${STAGES.map((s) => `<option value="${s.id}" ${s.id === client.stage ? 'selected' : ''}>阶段：${esc(s.label)}</option>`).join('')}
            </select>
          </div>
        </div>

        <textarea class="form-textarea" name="content" id="drawerFuTextarea" rows="3" placeholder="记录沟通核心信息、客户真实顾虑、带看反馈或下步承诺…" required></textarea>

        <div class="chip-row">
          ${QUICK_FOLLOWUP_TAGS.slice(0, 6).map((tag) => `
            <button type="button" class="quick-chip" data-insert-tag="${esc(tag)}">+ ${esc(tag)}</button>
          `).join('')}
        </div>

        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;padding-top:6px;border-top:1px dashed var(--border-subtle)">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
            <span style="font-size:12px;color:var(--text-secondary)">下次提醒：</span>
            <input type="date" class="select-compact" name="nextFollowUpDate" id="drawerNextDate" value="${esc(client.nextFollowUpDate || todayStr(2))}" />
            <button type="button" class="quick-chip" data-date-preset="${todayStr(1)}">明天</button>
            <button type="button" class="quick-chip" data-date-preset="${todayStr(3)}">3天后</button>
            <button type="button" class="quick-chip" data-date-preset="${todayStr(7)}">下周</button>
          </div>
          <button type="submit" class="btn btn-primary btn-sm">${icon('check')}<span>保存跟进</span></button>
        </div>
      </form>

      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:12px">
        <strong style="font-size:13.5px">历史跟进时间轴 (${followUps.length})</strong>
      </div>

      ${followUps.length === 0 ? `
        <div class="empty-state" style="padding:28px 16px">
          <p>暂无跟进记录，就在上方记下第一条沟通吧</p>
        </div>
      ` : `
        <div class="timeline">
          ${followUps.map((fu) => {
            const ftLabel = FOLLOWUP_TYPE_MAP[fu.type]?.label || '跟进';
            return `
              <div class="timeline-item">
                <div class="timeline-head">
                  <div style="display:flex;align-items:center;gap:8px">
                    <span class="badge badge-brand">${esc(ftLabel)}</span>
                    <span style="font-size:12px;color:var(--text-muted)" class="tnum">${esc(formatDateTime(fu.createdAt))}</span>
                  </div>
                  <div style="display:flex;gap:4px">
                    <button type="button" class="btn btn-ghost btn-xs" data-edit-fu="${esc(fu.id)}" title="修改此跟进记录" aria-label="修改跟进">${icon('edit')}</button>
                    <button type="button" class="btn btn-ghost btn-xs" style="color:var(--status-danger)" data-del-fu="${esc(fu.id)}" title="删除此记录" aria-label="删除跟进">${icon('trash')}</button>
                  </div>
                </div>
                <div class="timeline-text">${esc(fu.content)}</div>
              </div>
            `;
          }).join('')}
        </div>
      `}
    `;
  } else if (currentTab === 'profile') {
    bodyHtml = `
      <div class="profile-section">
        <div class="profile-section-title">
          <span>核心置业条件与资金画像</span>
          <button type="button" class="btn btn-outline btn-xs" data-drawer-action="edit-client">${icon('edit')}<span>编辑资料</span></button>
        </div>
        <div class="profile-kv-grid">
          <div><div class="kv-label">业务方向</div><div class="kv-value">${esc(biz)}</div></div>
          <div><div class="kv-label">总价预算</div><div class="kv-value tnum">${esc(formatBudget(client.budgetMin, client.budgetMax))}</div></div>
          <div><div class="kv-label">首付能力</div><div class="kv-value">${esc(client.downPayment || '待摸底')}</div></div>
          <div><div class="kv-label">购房资格 / 贷款</div><div class="kv-value">${esc(client.paymentType || '待核实')}</div></div>
          <div><div class="kv-label">意向板块</div><div class="kv-value">${esc(client.targetAreas || '未填')}</div></div>
          <div><div class="kv-label">目标户型与面积</div><div class="kv-value">${esc(client.desiredLayout || '未填')}</div></div>
          <div style="grid-column:1 / -1"><div class="kv-label">学区 / 地铁 / 通勤要求</div><div class="kv-value">${esc(client.schoolMetroReq || '无明确要求')}</div></div>
          ${client.sellOldStatus ? `<div style="grid-column:1 / -1"><div class="kv-label">卖旧买新 · 旧房出售进度</div><div class="kv-value" style="color:var(--status-warning)">${esc(client.sellOldStatus)}</div></div>` : ''}
        </div>
      </div>

      <div class="profile-section">
        <div class="profile-section-title"><span>决策人与攻单诊断</span></div>
        <div class="profile-kv-grid">
          <div><div class="kv-label">家庭决策结构</div><div class="kv-value">${esc(client.decisionMaker || '待了解')}</div></div>
          <div><div class="kv-label">线索来源渠道</div><div class="kv-value">${esc(client.source || '未填')}</div></div>
          <div style="grid-column:1 / -1">
            <div class="kv-label">最看重的买房关注点</div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px">
              ${(client.focusTags || []).length > 0
                ? client.focusTags.map((t) => `<span class="badge badge-gold">${esc(t)}</span>`).join('')
                : '<span style="font-size:13px;color:var(--text-muted)">未标记</span>'}
            </div>
          </div>
          <div style="grid-column:1 / -1">
            <div class="kv-label">核心抗性 / 顾虑痛点</div>
            <div class="kv-value" style="color:var(--status-danger)">${esc(client.painPoints || '暂未记录核心抗性')}</div>
          </div>
          <div style="grid-column:1 / -1">
            <div class="kv-label">综合备注</div>
            <div class="kv-value" style="font-weight:400;white-space:pre-wrap">${esc(client.notes || '无')}</div>
          </div>
        </div>
      </div>

      ${client.stage === 'closed' ? `
        <div class="profile-section" style="border-color:var(--status-success-border);background:var(--status-success-bg)">
          <div class="profile-section-title" style="color:var(--status-success)"><span>成交战绩记录</span></div>
          <div class="profile-kv-grid">
            <div><div class="kv-label">成交总价</div><div class="kv-value tnum">${client.dealAmount || 0} 万</div></div>
            <div><div class="kv-label">实收 / 预估佣金</div><div class="kv-value tnum">${client.commission || 0} 万</div></div>
          </div>
        </div>
      ` : ''}
    `;
  } else {
    // Properties Tab
    bodyHtml = `
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:14px;flex-wrap:wrap">
        <div style="display:flex;gap:6px;align-items:center">
          <div class="studio-tabs" style="margin:0">
            <button type="button" class="studio-tab ${propDisplayMode === 'cards' ? 'active' : ''}" data-prop-mode="cards">房源卡片</button>
            <button type="button" class="studio-tab ${propDisplayMode === 'compare' ? 'active' : ''}" data-prop-mode="compare">横向对比表</button>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          ${properties.length > 0 ? `
            <button type="button" class="btn btn-gold btn-xs" data-drawer-action="make-poster">${icon('image')}<span>生成看房复盘海报</span></button>
          ` : ''}
          <button type="button" class="btn btn-primary btn-xs" data-drawer-action="add-prop">${icon('plus')}<span>添加带看房源</span></button>
        </div>
      </div>

      ${properties.length === 0 ? `
        <div class="empty-state" style="background:var(--bg-surface);border:1px solid var(--border-subtle);border-radius:var(--radius-md)">
          <div class="empty-state-icon">${icon('home')}</div>
          <h4>还没有录入带看或候选房源</h4>
          <p>记录每次带看楼盘的报价、户型、客户评分与优缺点，可一键生成精美对比图发微信促单！</p>
          <button type="button" class="btn btn-primary btn-sm" data-drawer-action="add-prop">${icon('plus')}<span>录入第一套房源</span></button>
        </div>
      ` : propDisplayMode === 'compare' ? `
        <div style="overflow-x:auto">
          <table class="compare-table">
            <thead>
              <tr>
                <th>对比维度</th>
                ${properties.map((p) => `<th style="width:auto;min-width:155px">${esc(p.name)}</th>`).join('')}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>意向评级</th>
                ${properties.map((p) => `<td><span class="star-row">${starsText(p.rating)}</span><div style="margin-top:4px"><span class="badge ${PROPERTY_STATUS_MAP[p.status]?.badge || 'badge-neutral'}">${esc(PROPERTY_STATUS_MAP[p.status]?.label || '')}</span></div></td>`).join('')}
              </tr>
              <tr>
                <th>户型面积</th>
                ${properties.map((p) => `<td>${esc(p.layout || '-')}</td>`).join('')}
              </tr>
              <tr>
                <th>报价/单价</th>
                ${properties.map((p) => `<td class="tnum" style="font-weight:700">${esc(p.price || '-')}</td>`).join('')}
              </tr>
              <tr>
                <th>楼层朝向</th>
                ${properties.map((p) => `<td>${esc(p.floorOrientation || '-')}</td>`).join('')}
              </tr>
              <tr>
                <th>核心亮点</th>
                ${properties.map((p) => `<td style="color:var(--status-success)">${esc(p.pros || '-')}</td>`).join('')}
              </tr>
              <tr>
                <th>客户顾虑</th>
                ${properties.map((p) => `<td style="color:var(--status-danger)">${esc(p.cons || '-')}</td>`).join('')}
              </tr>
            </tbody>
          </table>
        </div>
      ` : properties.map((p) => {
        const pst = PROPERTY_STATUS_MAP[p.status] || { label: '已带看', badge: 'badge-brand' };
        return `
          <article class="property-card">
            <div class="property-card-head">
              <div>
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
                  <strong style="font-size:15px">${esc(p.name)}</strong>
                  <span class="badge ${pst.badge}">${esc(pst.label)}</span>
                </div>
                <div style="font-size:12.5px;color:var(--text-secondary);margin-top:4px">
                  ${esc([p.layout, p.price, p.floorOrientation].filter(Boolean).join(' · ') || '未填户型报价')}
                </div>
              </div>
              <div style="text-align:right">
                <div class="star-row">${starsText(p.rating)}</div>
                <div style="font-size:11px;color:var(--text-muted);margin-top:2px">${p.viewedDate ? `带看：${esc(p.viewedDate)}` : '尚未带看'}</div>
              </div>
            </div>

            <div class="pros-cons-grid">
              <div class="pros-box">
                <div style="font-size:11px;font-weight:700;color:var(--status-success);margin-bottom:3px">喜欢 / 亮点</div>
                <div>${esc(p.pros || '暂未记录')}</div>
              </div>
              <div class="cons-box">
                <div style="font-size:11px;font-weight:700;color:var(--status-danger);margin-bottom:3px">顾虑 / 抗性</div>
                <div>${esc(p.cons || '暂未记录')}</div>
              </div>
            </div>

            <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:10px">
              <button type="button" class="btn btn-ghost btn-xs" data-edit-prop="${esc(p.id)}">${icon('edit')}<span>编辑</span></button>
              <button type="button" class="btn btn-ghost btn-xs" data-del-prop="${esc(p.id)}">${icon('trash')}<span>删除</span></button>
            </div>
          </article>
        `;
      }).join('')}
    `;
  }

  drawer.innerHTML = `
    <div class="drawer-header">
      <div class="drawer-top-row">
        <div class="drawer-title-group">
          <div class="avatar-circle" style="width:44px;height:44px;font-size:17px">${esc((client.name || '?').slice(0, 1))}</div>
          <div style="min-width:0">
            <div style="display:flex;align-items:center;gap:7px;flex-wrap:wrap">
              <h2 style="margin:0;font-size:18px;font-weight:700">${esc(client.name)}</h2>
              <select class="select-compact" id="drawerTierQuick" style="height:26px;font-size:12px;font-weight:700" title="快速切换客户意向等级">
                ${['A', 'B', 'C', 'D'].map((t) => `<option value="${t}" ${t === client.tier ? 'selected' : ''}>${t}级</option>`).join('')}
              </select>
              <span class="badge ${health.badgeClass}">${esc(health.label)}</span>
            </div>
            <div style="font-size:12.5px;color:var(--text-secondary);margin-top:3px">
              <span class="tnum">${esc(formatBudget(client.budgetMin, client.budgetMax))}</span> · ${esc(biz)} ${client.targetAreas ? '· ' + esc(client.targetAreas) : ''}
            </div>
          </div>
        </div>
        <button type="button" class="btn btn-ghost btn-icon-only" id="btnCloseDrawer" title="关闭详情" aria-label="关闭详情">${icon('close', 18)}</button>
      </div>

      <div class="drawer-contact-bar">
        ${client.phone ? `<a href="tel:${esc(client.phone)}" class="btn btn-primary btn-xs">${icon('phone')}<span>${esc(client.phone)}</span></a>` : ''}
        ${client.wechat ? `<button type="button" class="btn btn-outline btn-xs" data-drawer-action="copy-wx">${icon('copy')}<span>微信: ${esc(client.wechat)}</span></button>` : ''}
        <select class="select-compact" id="drawerStageQuick" style="height:27px;font-size:12px">
          ${STAGES.map((s) => `<option value="${s.id}" ${s.id === client.stage ? 'selected' : ''}>阶段：${esc(s.label)}</option>`).join('')}
        </select>
        <button type="button" class="btn btn-outline btn-xs" data-drawer-action="edit-client" aria-label="修改客户资料">${icon('edit')}<span>修改</span></button>
        <button type="button" class="btn btn-danger-soft btn-xs" data-drawer-action="delete-client" aria-label="删除此客户">${icon('trash')}<span>删除</span></button>
      </div>
    </div>

    <div class="drawer-tabs">
      <button type="button" class="drawer-tab ${currentTab === 'timeline' ? 'active' : ''}" data-dtab="timeline">跟进时间轴 (${followUps.length})</button>
      <button type="button" class="drawer-tab ${currentTab === 'profile' ? 'active' : ''}" data-dtab="profile">购房画像</button>
      <button type="button" class="drawer-tab ${currentTab === 'properties' ? 'active' : ''}" data-dtab="properties">带看房源对比 (${properties.length})</button>
    </div>

    <div class="drawer-body">${bodyHtml}</div>
  `;

  // Bind Drawer Events
  drawer.querySelector('#drawerTierQuick')?.addEventListener('change', (e) => {
    store.updateClient(client.id, { tier: e.target.value });
    showToast(`已调整为 ${e.target.value} 级客户`, 'success');
  });

  drawer.querySelector('#drawerStageQuick')?.addEventListener('change', (e) => {
    const newStage = e.target.value;
    if (newStage === 'closed') {
      app.openDealCloseModal(client.id);
    } else {
      store.moveStage(client.id, newStage);
      showToast('已更新客户跟进阶段', 'success');
    }
  });

  drawer.querySelector('#drawerFollowUpForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const content = String(fd.get('content') || '').trim();
    if (!content) return;
    store.addFollowUp(client.id, {
      type: String(fd.get('type') || 'wechat'),
      content,
      nextFollowUpDate: String(fd.get('nextFollowUpDate') || ''),
      updateStage: String(fd.get('updateStage') || client.stage),
    });
    showToast('跟进记录已保存，下次提醒已更新', 'success');
  });

  drawer.onclick = (e) => {
    if (e.target.closest('#btnCloseDrawer')) {
      closeDrawer();
      return;
    }
    const tab = e.target.closest('[data-dtab]');
    if (tab) {
      currentTab = tab.dataset.dtab;
      renderDrawer(app);
      return;
    }
    const pmode = e.target.closest('[data-prop-mode]');
    if (pmode) {
      propDisplayMode = pmode.dataset.propMode;
      renderDrawer(app);
      return;
    }
    const tagBtn = e.target.closest('[data-insert-tag]');
    if (tagBtn) {
      const ta = drawer.querySelector('#drawerFuTextarea');
      if (ta) {
        const prefix = ta.value.trim() ? ta.value.trim() + '；' : '';
        ta.value = prefix + tagBtn.dataset.insertTag;
        ta.focus();
      }
      return;
    }
    const datePreset = e.target.closest('[data-date-preset]');
    if (datePreset) {
      const inp = drawer.querySelector('#drawerNextDate');
      if (inp) inp.value = datePreset.dataset.datePreset;
      return;
    }
    const editFu = e.target.closest('[data-edit-fu]');
    if (editFu) {
      const found = (client.followUps || []).find((f) => f.id === editFu.dataset.editFu);
      if (found) app.openEditFollowUpModal(client.id, found);
      return;
    }
    const delFu = e.target.closest('[data-del-fu]');
    if (delFu) {
      if (confirm('删除这条跟进记录？')) {
        store.deleteFollowUp(client.id, delFu.dataset.delFu);
        showToast('已删除跟进记录', 'success');
      }
      return;
    }
    const editProp = e.target.closest('[data-edit-prop]');
    if (editProp) {
      const found = (client.properties || []).find((p) => p.id === editProp.dataset.editProp);
      app.openPropertyModal(client.id, found || null);
      return;
    }
    const delProp = e.target.closest('[data-del-prop]');
    if (delProp) {
      if (confirm('删除这套带看房源对比记录？')) {
        store.deleteProperty(client.id, delProp.dataset.delProp);
        showToast('已移除房源记录', 'success');
      }
      return;
    }
    const dAct = e.target.closest('[data-drawer-action]');
    if (!dAct) return;
    const action = dAct.dataset.drawerAction;
    if (action === 'copy-wx') copyText(client.wechat, `已复制微信号：${client.wechat}`);
    else if (action === 'edit-client') app.openClientFormModal(client.id);
    else if (action === 'add-prop') app.openPropertyModal(client.id, null);
    else if (action === 'make-poster') {
      closeDrawer();
      openPosterForClient(client.id);
      app.navigate('scripts');
    } else if (action === 'delete-client') {
      if (confirm(`确认彻底删除客户「${client.name}」及其所有跟进记录？`)) {
        store.deleteClient(client.id);
        closeDrawer();
        showToast(`已删除客户 ${client.name}`, 'success');
      }
    }
  };
}
