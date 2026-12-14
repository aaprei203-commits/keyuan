/* ==========================================================================
   视图 4：微信回访话术库 & 精美看房对比复盘海报工作室
   ========================================================================== */

import { store } from '../store.js';
import { SCRIPT_CATEGORIES } from '../constants.js';
import { esc, icon, renderScriptTemplate, copyText, showToast } from '../utils.js';
import { buildWechatSummaryText, generateViewingPosterDataUrl } from '../poster.js';

const viewState = {
  subTab: 'scripts', // 'scripts' | 'poster'
  category: 'all',
  selectedClientId: '',
  customAdvice: '',
};

export function openPosterForClient(clientId) {
  viewState.subTab = 'poster';
  viewState.selectedClientId = clientId || '';
  viewState.customAdvice = '';
}

export function renderScriptsView(container, app) {
  const clients = store.getClients();
  const advisor = store.state.advisor;

  if (!viewState.selectedClientId && clients.length > 0) {
    const withProps = clients.find((c) => (c.properties || []).length > 0);
    viewState.selectedClientId = (withProps || clients[0]).id;
  }
  const selectedClient = clients.find((c) => c.id === viewState.selectedClientId) || null;

  const allScripts = store.getAllScripts();
  const filteredScripts = allScripts.filter((s) => {
    if (viewState.category === 'all') return true;
    if (viewState.category === 'custom') return Boolean(s.isCustom);
    return s.category === viewState.category;
  });

  const clientOptions = `
    <option value="">通用占位符（未指定具体客户）</option>
    ${clients.map((c) => `
      <option value="${esc(c.id)}" ${c.id === viewState.selectedClientId ? 'selected' : ''}>
        ${esc(c.name)} · ${esc(c.targetAreas || '未填板块')} ${(c.properties || []).length ? `(已看${c.properties.length}套)` : ''}
      </option>
    `).join('')}
  `;

  let bodyHtml = '';

  if (viewState.subTab === 'scripts') {
    bodyHtml = `
      <div class="script-context-bar">
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;flex:1">
          <strong style="font-size:13px;white-space:nowrap">自动代入客户信息：</strong>
          <select class="select-compact" id="scriptClientSelect" style="min-width:0;width:100%;max-width:320px">
            ${clientOptions}
          </select>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-outline btn-sm" data-action="restore-scripts" title="补回被删掉的默认模板">${icon('refresh')}<span>恢复默认模板</span></button>
          <button type="button" class="btn btn-primary btn-sm" data-action="add-script">${icon('plus')}<span>新增话术</span></button>
        </div>
      </div>

      <div class="pill-group" style="margin-bottom:14px">
        ${SCRIPT_CATEGORIES.map((cat) => `
          <button type="button" class="filter-pill ${viewState.category === cat.id ? 'active' : ''}" data-cat="${cat.id}">
            ${esc(cat.label)}
          </button>
        `).join('')}
      </div>

      ${filteredScripts.length === 0 ? `
        <div class="panel">
          <div class="empty-state">
            <h4>该分类暂无话术</h4>
            <p>点击右上角“新增话术”，支持用 <code>{{称呼}}</code>、<code>{{意向板块}}</code>、<code>{{最近楼盘}}</code> 自动替换！</p>
          </div>
        </div>
      ` : `
        <div class="script-grid">
          ${filteredScripts.map((s) => {
            const rendered = renderScriptTemplate(s.body, selectedClient, advisor);
            return `
              <article class="script-card">
                <div style="display:flex;align-items:flex-start;justify-content:space-between;gap:8px">
                  <div style="font-weight:700;font-size:14.5px;line-height:1.35">${esc(s.title)}</div>
                  <div style="display:flex;align-items:center;gap:4px;flex-shrink:0">
                    <span class="badge ${s.isCustom ? 'badge-brand' : 'badge-gold'}">${esc(s.tag || '精选')}</span>
                  </div>
                </div>
                <div class="script-body-box">${esc(rendered)}</div>
                <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
                  <div style="display:flex;gap:4px">
                    <button type="button" class="btn btn-ghost btn-xs" data-action="edit-script" data-id="${esc(s.id)}" title="修改此话术">${icon('edit')}<span>修改</span></button>
                    <button type="button" class="btn btn-ghost btn-xs" style="color:var(--status-danger)" data-action="del-script" data-id="${esc(s.id)}" title="删除此话术">${icon('trash')}<span>删除</span></button>
                  </div>
                  <div style="display:flex;gap:6px;flex-wrap:wrap">
                    <button type="button" class="btn btn-outline btn-xs" data-action="copy-script" data-id="${esc(s.id)}">${icon('copy')}<span>复制</span></button>
                    ${selectedClient ? `
                      <button type="button" class="btn btn-primary btn-xs" data-action="copy-and-log" data-id="${esc(s.id)}">${icon('zap')}<span>复制并记跟进</span></button>
                    ` : ''}
                  </div>
                </div>
              </article>
            `;
          }).join('')}
        </div>
      `}
    `;
  } else {
    // Poster & Viewing Summary Studio
    const posterUrl = selectedClient
      ? generateViewingPosterDataUrl(selectedClient, advisor, viewState.customAdvice)
      : '';
    const textReport = selectedClient
      ? buildWechatSummaryText(selectedClient, advisor, viewState.customAdvice)
      : '';

    bodyHtml = `
      <div class="poster-grid">
        <section class="panel">
          <div class="panel-header">
            <h2 class="panel-title">复盘报告配置</h2>
          </div>
          <div class="panel-body" style="display:flex;flex-direction:column;gap:14px">
            <div class="form-field">
              <label class="form-label">选择生成对象客户</label>
              <select class="form-select" id="posterClientSelect">
                ${clients.length === 0 ? `<option value="">请先录入客户</option>` : clients.map((c) => `
                  <option value="${esc(c.id)}" ${c.id === viewState.selectedClientId ? 'selected' : ''}>
                    ${esc(c.name)}（已录 ${(c.properties || []).length} 套房源）
                  </option>
                `).join('')}
              </select>
            </div>

            <div class="form-field">
              <label class="form-label">顾问专属置业建议（实时写入海报底部）</label>
              <textarea class="form-textarea" id="posterAdviceInput" rows="4" placeholder="例如：综合学区、地铁与22F采光日照，建议本周六优先复访中海·瑞文熙和，我帮您提前申请案场额外折扣。">${esc(viewState.customAdvice || selectedClient?.notes || '')}</textarea>
            </div>

            <div style="display:flex;gap:8px;flex-wrap:wrap">
              <button type="button" class="btn btn-primary btn-block" data-action="download-poster" ${!selectedClient ? 'disabled' : ''}>
                ${icon('download')}<span>保存高清对比长图 (PNG) 发微信</span>
              </button>
              <button type="button" class="btn btn-outline btn-block" data-action="copy-report-text" ${!selectedClient ? 'disabled' : ''}>
                ${icon('copy')}<span>一键复制微信文字版复盘报告</span>
              </button>
              ${selectedClient ? `
                <button type="button" class="btn btn-ghost btn-block" data-action="edit-client-props" data-id="${esc(selectedClient.id)}">
                  去维护 ${esc(selectedClient.name)} 的带看对比房源 →
                </button>
              ` : ''}
            </div>

            ${selectedClient ? `
              <div>
                <div class="form-label" style="margin-bottom:6px">微信文字版预览</div>
                <div class="script-body-box" style="max-height:220px;overflow-y:auto;font-size:12px">${esc(textReport)}</div>
              </div>
            ` : ''}
          </div>
        </section>

        <section class="poster-canvas-wrap">
          <div style="width:100%;display:flex;align-items:center;justify-content:space-between">
            <strong style="font-size:14px">高清杂志风海报实时预览</strong>
            <span style="font-size:12px;color:var(--text-muted)">离线本地渲染 · 手机长按亦可保存</span>
          </div>
          ${posterUrl ? `
            <img src="${posterUrl}" alt="专属选房对比复盘海报" class="poster-preview-img" id="posterPreviewImg" />
          ` : `
            <div class="empty-state">
              <h4>暂无可预览客户</h4>
              <p>先新增一位客户并录入 1–3 套带看楼盘，即可秒出专业对比海报！</p>
            </div>
          `}
        </section>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">微信话术与看房复盘工具</h1>
        <p class="page-subtitle">一键代入客户预算/板块/带看楼盘生成高回复率回访话术，或秒出高清《专属选房对比复盘图》发微信</p>
      </div>
    </div>

    <div class="studio-tabs">
      <button type="button" class="studio-tab ${viewState.subTab === 'scripts' ? 'active' : ''}" data-subtab="scripts">微信回访话术库</button>
      <button type="button" class="studio-tab ${viewState.subTab === 'poster' ? 'active' : ''}" data-subtab="poster">看房对比海报生成器</button>
    </div>

    ${bodyHtml}
  `;

  container.querySelector('#scriptClientSelect')?.addEventListener('change', (e) => {
    viewState.selectedClientId = e.target.value;
    renderScriptsView(container, app);
  });

  container.querySelector('#posterClientSelect')?.addEventListener('change', (e) => {
    viewState.selectedClientId = e.target.value;
    viewState.customAdvice = '';
    renderScriptsView(container, app);
  });

  const adviceInput = container.querySelector('#posterAdviceInput');
  if (adviceInput) {
    let timer = null;
    adviceInput.addEventListener('input', (e) => {
      viewState.customAdvice = e.target.value;
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (selectedClient) {
          const img = container.querySelector('#posterPreviewImg');
          if (img) img.src = generateViewingPosterDataUrl(selectedClient, advisor, viewState.customAdvice);
        }
      }, 280);
    });
  }

  container.onclick = (e) => {
    const tabBtn = e.target.closest('[data-subtab]');
    if (tabBtn) {
      viewState.subTab = tabBtn.dataset.subtab;
      renderScriptsView(container, app);
      return;
    }
    const catBtn = e.target.closest('[data-cat]');
    if (catBtn) {
      viewState.category = catBtn.dataset.cat;
      renderScriptsView(container, app);
      return;
    }
    const act = e.target.closest('[data-action]');
    if (!act) return;
    const action = act.dataset.action;

    if (action === 'add-script') {
      app.openCustomScriptModal(null);
    } else if (action === 'edit-script') {
      const target = store.getScript(act.dataset.id);
      if (target) app.openCustomScriptModal(target);
    } else if (action === 'restore-scripts') {
      const n = store.restoreDefaultScripts();
      showToast(n > 0 ? `已恢复 ${n} 条默认话术模板` : '所有默认话术模板均已存在', 'success');
    } else if (action === 'del-script') {
      const target = store.getScript(act.dataset.id);
      if (confirm(`确认删除话术「${target?.title || ''}」？`)) {
        store.deleteScript(act.dataset.id);
        showToast('已删除该条话术', 'success');
      }
    } else if (action === 'copy-script' || action === 'copy-and-log') {
      const tpl = allScripts.find((s) => s.id === act.dataset.id);
      if (!tpl) return;
      const text = renderScriptTemplate(tpl.body, selectedClient, advisor);
      copyText(text, action === 'copy-and-log' ? '已复制话术并写入客户跟进记录！' : '话术已复制，快去微信粘贴发送吧');
      if (action === 'copy-and-log' && selectedClient) {
        store.addFollowUp(selectedClient.id, {
          type: 'wechat',
          content: `发送微信话术【${tpl.title}】：${text.slice(0, 70)}${text.length > 70 ? '…' : ''}`,
        });
      }
    } else if (action === 'download-poster' && selectedClient) {
      const url = generateViewingPosterDataUrl(selectedClient, advisor, viewState.customAdvice);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${selectedClient.name}_选房对比复盘_${new Date().toISOString().slice(0, 10)}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      showToast('已生成并开始下载高清复盘海报', 'success');
    } else if (action === 'copy-report-text' && selectedClient) {
      copyText(buildWechatSummaryText(selectedClient, advisor, viewState.customAdvice), '已复制微信文字版看房复盘报告');
    } else if (action === 'edit-client-props') {
      app.openClientDrawer(act.dataset.id, 'properties');
    }
  };
}
