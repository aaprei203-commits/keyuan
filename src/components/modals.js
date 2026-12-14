/* ==========================================================================
   全局弹窗中心：新增/编辑客户、速记跟进、带看房源、成交录入、自定义话术、
   数据备份 / Excel CSV 导入导出 / GitHub Gist 跨端云同步、顾问名片设置
   ========================================================================== */

import { store } from '../store.js';
import {
  STAGES,
  TIERS,
  BUSINESS_TYPES,
  PAYMENT_TYPES,
  SOURCES,
  FOLLOWUP_TYPES,
  QUICK_FOLLOWUP_TAGS,
  PROPERTY_STATUSES,
  FOCUS_PRESETS,
  SCRIPT_CATEGORIES,
} from '../constants.js';
import { esc, icon, todayStr, formatDateTime, showToast, copyText } from '../utils.js';
import { downloadCSV } from '../views/clients.js';

function syncBodyScrollLock() {
  const modalOpen = !document.getElementById('modalHost')?.classList.contains('hidden');
  const drawerOpen = !document.getElementById('clientDrawer')?.classList.contains('hidden');
  const locked = modalOpen || drawerOpen;
  document.documentElement.classList.toggle('scroll-locked', locked);
  document.body.classList.toggle('scroll-locked', locked);
}

function showModal(html, small = false) {
  const backdrop = document.getElementById('modalBackdrop');
  const host = document.getElementById('modalHost');
  if (!backdrop || !host) return;
  host.innerHTML = `<div class="modal-card ${small ? 'modal-sm' : ''}">${html}</div>`;
  backdrop.classList.remove('hidden');
  host.classList.remove('hidden');
  syncBodyScrollLock();

  host.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', closeModal);
  });
}

export function closeModal() {
  document.getElementById('modalBackdrop')?.classList.add('hidden');
  const host = document.getElementById('modalHost');
  if (host) {
    host.classList.add('hidden');
    host.innerHTML = '';
  }
  syncBodyScrollLock();
}

/* --------------------------------------------------------------------------
   1. 新增 / 编辑客户档案弹窗
   -------------------------------------------------------------------------- */
export function openClientFormModal(clientId = null) {
  const client = clientId ? store.getClient(clientId) : null;
  const selectedTags = new Set(client?.focusTags || []);

  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">${client ? `编辑客户档案 · ${esc(client.name)}` : '录入新购房客户'}</h3>
      <button type="button" class="btn btn-ghost btn-icon-only" data-close-modal aria-label="关闭">${icon('close', 18)}</button>
    </div>
    <form id="clientForm" class="modal-body">
      <div class="form-grid">
        <div class="form-field">
          <label class="form-label">客户称呼 / 姓名 <span class="req">*</span></label>
          <input class="form-input" name="name" required placeholder="如：王先生 / 李女士" value="${esc(client?.name || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">手机号</label>
          <input class="form-input" name="phone" type="tel" placeholder="138xxxxxxxx" value="${esc(client?.phone || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">微信号</label>
          <input class="form-input" name="wechat" placeholder="方便一键复制搜微信" value="${esc(client?.wechat || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">线索来源</label>
          <select class="form-select" name="source">
            ${SOURCES.map((s) => `<option value="${esc(s)}" ${(client?.source || SOURCES[0]) === s ? 'selected' : ''}>${esc(s)}</option>`).join('')}
          </select>
        </div>

        <div class="form-field">
          <label class="form-label">业务方向</label>
          <select class="form-select" name="businessType">
            ${BUSINESS_TYPES.map((b) => `<option value="${b.id}" ${(client?.businessType || 'new_home') === b.id ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">客户意向等级</label>
          <select class="form-select" name="tier">
            ${TIERS.map((t) => `<option value="${t.id}" ${(client?.tier || 'B') === t.id ? 'selected' : ''}>${esc(t.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">当前阶段</label>
          <select class="form-select" name="stage">
            ${STAGES.map((s) => `<option value="${s.id}" ${(client?.stage || 'new') === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">下次跟进提醒日期</label>
          <input class="form-input" type="date" name="nextFollowUpDate" value="${esc(client ? client.nextFollowUpDate || '' : todayStr(1))}" />
        </div>

        <div class="form-section-divider">购房需求与资金条件</div>

        <div class="form-field">
          <label class="form-label">预算下限（万元）</label>
          <input class="form-input" type="number" step="1" name="budgetMin" placeholder="如：200" value="${client?.budgetMin || ''}" />
        </div>
        <div class="form-field">
          <label class="form-label">预算上限（万元）</label>
          <input class="form-input" type="number" step="1" name="budgetMax" placeholder="如：260" value="${client?.budgetMax || ''}" />
        </div>
        <div class="form-field">
          <label class="form-label">首付资金能力</label>
          <input class="form-input" name="downPayment" placeholder="如：80万 / 父母支援" value="${esc(client?.downPayment || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">购房资格 / 付款方式</label>
          <select class="form-select" name="paymentType">
            ${PAYMENT_TYPES.map((p) => `<option value="${esc(p)}" ${(client?.paymentType || PAYMENT_TYPES[0]) === p ? 'selected' : ''}>${esc(p)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">意向板块 / 区域</label>
          <input class="form-input" name="targetAreas" placeholder="如：天心区·侯家塘 / 梅溪湖" value="${esc(client?.targetAreas || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">意向户型与面积</label>
          <input class="form-input" name="desiredLayout" placeholder="如：143㎡新规四房" value="${esc(client?.desiredLayout || '')}" />
        </div>
        <div class="form-field full">
          <label class="form-label">学区 / 地铁 / 通勤硬性要求</label>
          <input class="form-input" name="schoolMetroReq" placeholder="如：近地铁1/3号线、仰天湖小学优先" value="${esc(client?.schoolMetroReq || '')}" />
        </div>
        <div class="form-field full">
          <label class="form-label">置换卖旧进度（仅置换客选填）</label>
          <input class="form-input" name="sellOldStatus" placeholder="如：雨花区三房已挂牌135万，预计下月出手" value="${esc(client?.sellOldStatus || '')}" />
        </div>

        <div class="form-section-divider">决策画像与核心抗性</div>

        <div class="form-field full">
          <label class="form-label">核心关注标签（点选）</label>
          <div class="chip-row" id="focusTagPicker" style="margin:2px 0 0">
            ${FOCUS_PRESETS.map((tag) => `
              <button type="button" class="quick-chip ${selectedTags.has(tag) ? 'active' : ''}" data-ftag="${esc(tag)}">${esc(tag)}</button>
            `).join('')}
          </div>
        </div>
        <div class="form-field">
          <label class="form-label">家庭决策人</label>
          <input class="form-input" name="decisionMaker" placeholder="如：夫妻决策 / 父母出资" value="${esc(client?.decisionMaker || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">核心顾虑 / 抗性</label>
          <input class="form-input" name="painPoints" placeholder="如：担心临路噪声 / 嫌单价高" value="${esc(client?.painPoints || '')}" />
        </div>
        <div class="form-field full">
          <label class="form-label">详细备注</label>
          <textarea class="form-textarea" name="notes" rows="3" placeholder="记录客户背景、看房偏好、约看时间等…">${esc(client?.notes || '')}</textarea>
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>取消</button>
      <button type="submit" form="clientForm" class="btn btn-primary">${icon('check')}<span>${client ? '保存修改' : '确认建档'}</span></button>
    </div>
  `);

  document.getElementById('focusTagPicker')?.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-ftag]');
    if (!btn) return;
    const t = btn.dataset.ftag;
    if (selectedTags.has(t)) {
      selectedTags.delete(t);
      btn.classList.remove('active');
    } else {
      selectedTags.add(t);
      btn.classList.add('active');
    }
  });

  document.getElementById('clientForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const payload = {
      name: String(fd.get('name') || '').trim(),
      phone: String(fd.get('phone') || '').trim(),
      wechat: String(fd.get('wechat') || '').trim(),
      source: String(fd.get('source') || ''),
      businessType: String(fd.get('businessType') || 'new_home'),
      tier: String(fd.get('tier') || 'B'),
      stage: String(fd.get('stage') || 'new'),
      nextFollowUpDate: String(fd.get('nextFollowUpDate') || ''),
      budgetMin: Number(fd.get('budgetMin')) || 0,
      budgetMax: Number(fd.get('budgetMax')) || 0,
      downPayment: String(fd.get('downPayment') || '').trim(),
      paymentType: String(fd.get('paymentType') || ''),
      targetAreas: String(fd.get('targetAreas') || '').trim(),
      desiredLayout: String(fd.get('desiredLayout') || '').trim(),
      schoolMetroReq: String(fd.get('schoolMetroReq') || '').trim(),
      sellOldStatus: String(fd.get('sellOldStatus') || '').trim(),
      decisionMaker: String(fd.get('decisionMaker') || '').trim(),
      painPoints: String(fd.get('painPoints') || '').trim(),
      notes: String(fd.get('notes') || '').trim(),
      focusTags: Array.from(selectedTags),
    };
    if (!payload.name) return;
    if (client) {
      store.updateClient(client.id, payload);
      showToast(`已更新客户「${payload.name}」档案`, 'success');
    } else {
      store.addClient(payload);
      showToast(`已成功录入新客户「${payload.name}」`, 'success');
    }
    closeModal();
  });
}

/* --------------------------------------------------------------------------
   2. 速记跟进弹窗（支持手机单手 10 秒录完一条带看/电话反馈）
   -------------------------------------------------------------------------- */
export function openQuickFollowUpModal(clientId = null) {
  const clients = store.getClients();
  if (clients.length === 0) {
    showToast('请先新增至少一位客户', 'warning');
    openClientFormModal(null);
    return;
  }
  const target = clientId ? store.getClient(clientId) : clients[0];

  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">${icon('zap')} 速记跟进反馈</h3>
      <button type="button" class="btn btn-ghost btn-icon-only" data-close-modal aria-label="关闭">${icon('close', 18)}</button>
    </div>
    <form id="quickFuForm" class="modal-body">
      <div class="form-grid">
        <div class="form-field full">
          <label class="form-label">选择客户 <span class="req">*</span></label>
          <select class="form-select" name="clientId" required>
            ${clients.map((c) => `<option value="${esc(c.id)}" ${c.id === target?.id ? 'selected' : ''}>${esc(c.name)} (${esc(c.tier)}级 · ${esc(c.targetAreas || '未填板块')})</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">跟进方式</label>
          <select class="form-select" name="type">
            ${FOLLOWUP_TYPES.map((ft) => `<option value="${ft.id}">${esc(ft.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">下次跟进提醒</label>
          <input class="form-input" type="date" name="nextFollowUpDate" id="quickNextDate" value="${todayStr(2)}" />
        </div>
        <div class="form-field full">
          <div class="chip-row" style="margin:0">
            <button type="button" class="quick-chip" data-qdate="${todayStr(1)}">明天提醒</button>
            <button type="button" class="quick-chip" data-qdate="${todayStr(3)}">3天后</button>
            <button type="button" class="quick-chip" data-qdate="${todayStr(7)}">下周</button>
            <button type="button" class="quick-chip" data-qdate="${todayStr(14)}">半月后</button>
          </div>
        </div>
        <div class="form-field full">
          <label class="form-label">沟通 / 带看详情 <span class="req">*</span></label>
          <textarea class="form-textarea" name="content" id="quickFuContent" rows="4" required placeholder="输入本次沟通结论、带看反馈或约定的下步动作…"></textarea>
          <div class="chip-row">
            ${QUICK_FOLLOWUP_TAGS.map((tag) => `<button type="button" class="quick-chip" data-qtag="${esc(tag)}">+ ${esc(tag)}</button>`).join('')}
          </div>
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>取消</button>
      <button type="submit" form="quickFuForm" class="btn btn-primary">${icon('check')}<span>保存跟进</span></button>
    </div>
  `, true);

  const form = document.getElementById('quickFuForm');
  form?.addEventListener('click', (e) => {
    const t = e.target.closest('[data-qtag]');
    if (t) {
      const ta = document.getElementById('quickFuContent');
      if (ta) ta.value = (ta.value.trim() ? ta.value.trim() + '；' : '') + t.dataset.qtag;
    }
    const d = e.target.closest('[data-qdate]');
    if (d) {
      const inp = document.getElementById('quickNextDate');
      if (inp) inp.value = d.dataset.qdate;
    }
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cid = String(fd.get('clientId'));
    const content = String(fd.get('content') || '').trim();
    if (!cid || !content) return;
    store.addFollowUp(cid, {
      type: String(fd.get('type') || 'wechat'),
      content,
      nextFollowUpDate: String(fd.get('nextFollowUpDate') || ''),
    });
    showToast('跟进已记录，红灯预警已自动刷新', 'success');
    closeModal();
  });
}

/* --------------------------------------------------------------------------
   3. 添加 / 编辑带看房源对比卡弹窗
   -------------------------------------------------------------------------- */
export function openPropertyModal(clientId, prop = null) {
  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">${prop ? '编辑带看房源' : '添加带看 / 备选对比房源'}</h3>
      <button type="button" class="btn btn-ghost btn-icon-only" data-close-modal aria-label="关闭">${icon('close', 18)}</button>
    </div>
    <form id="propForm" class="modal-body">
      <div class="form-grid">
        <div class="form-field full">
          <label class="form-label">楼盘 / 小区名称 <span class="req">*</span></label>
          <input class="form-input" name="name" required placeholder="如：中海·瑞文熙和 2# 22F" value="${esc(prop?.name || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">房源类型</label>
          <select class="form-select" name="type">
            ${BUSINESS_TYPES.map((b) => `<option value="${b.id}" ${(prop?.type || 'new_home') === b.id ? 'selected' : ''}>${esc(b.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">当前意向状态</label>
          <select class="form-select" name="status">
            ${PROPERTY_STATUSES.map((s) => `<option value="${s.id}" ${(prop?.status || 'viewed') === s.id ? 'selected' : ''}>${esc(s.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">户型与面积</label>
          <input class="form-input" name="layout" placeholder="如：143㎡ 四室两厅两卫" value="${esc(prop?.layout || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">总价 / 单价</label>
          <input class="form-input" name="price" placeholder="如：约249万（1.74万/㎡）" value="${esc(prop?.price || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">楼层与朝向</label>
          <input class="form-input" name="floorOrientation" placeholder="如：高区22F · 南北通透" value="${esc(prop?.floorOrientation || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">带看日期</label>
          <input class="form-input" type="date" name="viewedDate" value="${esc(prop ? prop.viewedDate || '' : todayStr(0))}" />
        </div>
        <div class="form-field full">
          <label class="form-label">客户满意度评分（1–5星）</label>
          <select class="form-select" name="rating">
            ${[5, 4, 3, 2, 1].map((r) => `<option value="${r}" ${Number(prop?.rating || 4) === r ? 'selected' : ''}>${'★'.repeat(r)}${'☆'.repeat(5 - r)} (${r}星)</option>`).join('')}
          </select>
        </div>
        <div class="form-field full">
          <label class="form-label">客户喜欢 / 核心亮点</label>
          <textarea class="form-textarea" name="pros" rows="2" placeholder="如：双地铁120米、新规高得房率、高区采光无遮挡…">${esc(prop?.pros || '')}</textarea>
        </div>
        <div class="form-field full">
          <label class="form-label">客户顾虑 / 客观抗性</label>
          <textarea class="form-textarea" name="cons" rows="2" placeholder="如：略超预算、楼间距紧凑、期房等待周期…">${esc(prop?.cons || '')}</textarea>
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>取消</button>
      <button type="submit" form="propForm" class="btn btn-primary">${icon('check')}<span>保存房源对比</span></button>
    </div>
  `);

  document.getElementById('propForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.upsertProperty(clientId, {
      id: prop?.id,
      name: String(fd.get('name') || '').trim(),
      type: String(fd.get('type') || 'new_home'),
      status: String(fd.get('status') || 'viewed'),
      layout: String(fd.get('layout') || '').trim(),
      price: String(fd.get('price') || '').trim(),
      floorOrientation: String(fd.get('floorOrientation') || '').trim(),
      viewedDate: String(fd.get('viewedDate') || ''),
      rating: Number(fd.get('rating')) || 4,
      pros: String(fd.get('pros') || '').trim(),
      cons: String(fd.get('cons') || '').trim(),
    });
    showToast(prop ? '已更新带看房源信息' : '已添加带看房源，可随时生成对比海报', 'success');
    closeModal();
  });
}

/* --------------------------------------------------------------------------
   4. 认购成交战绩录入弹窗
   -------------------------------------------------------------------------- */
export function openDealCloseModal(clientId) {
  const client = store.getClient(clientId);
  if (!client) return;
  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">🎉 恭喜成交 · ${esc(client.name)}</h3>
      <button type="button" class="btn btn-ghost btn-icon-only" data-close-modal aria-label="关闭">${icon('close', 18)}</button>
    </div>
    <form id="dealForm" class="modal-body">
      <p style="margin:0 0 14px;font-size:13px;color:var(--text-secondary)">记录本次成交总价与佣金，系统将自动计入“业绩与漏斗”统计面板。</p>
      <div class="form-grid">
        <div class="form-field">
          <label class="form-label">成交总价（万元）</label>
          <input class="form-input" type="number" step="0.1" name="dealAmount" value="${client.dealAmount || client.budgetMax || client.budgetMin || ''}" placeholder="如：248" />
        </div>
        <div class="form-field">
          <label class="form-label">预估 / 实收佣金（万元）</label>
          <input class="form-input" type="number" step="0.05" name="commission" value="${client.commission || ''}" placeholder="如：3.5" />
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>取消</button>
      <button type="submit" form="dealForm" class="btn btn-primary">${icon('check')}<span>确认标记认购成交</span></button>
    </div>
  `, true);

  document.getElementById('dealForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.moveStage(clientId, 'closed', {
      dealAmount: Number(fd.get('dealAmount')) || 0,
      commission: Number(fd.get('commission')) || 0,
    });
    showToast(`恭喜开单！${client.name} 已标记为认购成交`, 'success');
    closeModal();
  });
}

/* --------------------------------------------------------------------------
   5. 新增 / 编辑微信话术弹窗（支持所有内置和自定义话术）
   -------------------------------------------------------------------------- */
export function openCustomScriptModal(script = null) {
  const isEdit = Boolean(script && script.id);
  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">${icon('edit')} ${isEdit ? '编辑微信回访话术' : '新增自定义微信回访话术'}</h3>
      <button type="button" class="btn btn-ghost btn-icon-only" data-close-modal aria-label="关闭">${icon('close', 18)}</button>
    </div>
    <form id="scriptForm" class="modal-body">
      <div class="form-grid">
        <div class="form-field full">
          <label class="form-label">话术标题 <span class="req">*</span></label>
          <input class="form-input" name="title" required placeholder="如：新盘降价特惠通知" value="${esc(script?.title || '')}" />
        </div>
        <div class="form-field">
          <label class="form-label">归属场景</label>
          <select class="form-select" name="category">
            ${SCRIPT_CATEGORIES.filter((c) => c.id !== 'all').map((c) => `<option value="${c.id}" ${(script?.category || 'custom') === c.id ? 'selected' : ''}>${esc(c.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field">
          <label class="form-label">标签徽章</label>
          <input class="form-input" name="tag" placeholder="如：高回复率 / 必发模板 / 自定义" value="${esc(script?.tag || (isEdit ? '精选' : '自定义'))}" />
        </div>
        <div class="form-field full">
          <label class="form-label">话术正文（点击下方变量可自动替换客户数据） <span class="req">*</span></label>
          <div class="chip-row" style="margin:2px 0 6px">
            ${['{{称呼}}', '{{意向板块}}', '{{预算}}', '{{意向户型}}', '{{最近楼盘}}', '{{核心关注}}', '{{核心抗性}}', '{{顾问署名}}'].map((v) => `
              <button type="button" class="quick-chip" data-ins-var="${v}">${v}</button>
            `).join('')}
          </div>
          <textarea class="form-textarea" name="body" id="customScriptBody" rows="7" required placeholder="例如：{{称呼}}您好，{{意向板块}}今天新出一套高性价比房源…">${esc(script?.body || '')}</textarea>
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>取消</button>
      <button type="submit" form="scriptForm" class="btn btn-primary">${icon('check')}<span>${isEdit ? '保存修改' : '保存话术'}</span></button>
    </div>
  `, true);

  document.getElementById('scriptForm')?.addEventListener('click', (e) => {
    const v = e.target.closest('[data-ins-var]');
    if (v) {
      const ta = document.getElementById('customScriptBody');
      if (ta) {
        const start = ta.selectionStart ?? ta.value.length;
        const end = ta.selectionEnd ?? ta.value.length;
        ta.value = ta.value.slice(0, start) + v.dataset.insVar + ta.value.slice(end);
        ta.focus();
      }
    }
  });

  document.getElementById('scriptForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.saveScript({
      id: script?.id,
      title: String(fd.get('title') || '').trim(),
      category: String(fd.get('category') || 'custom'),
      tag: String(fd.get('tag') || '自定义').trim(),
      body: String(fd.get('body') || '').trim(),
    });
    showToast(isEdit ? '话术修改已保存' : '已保存到你的话术库', 'success');
    closeModal();
  });
}

/* --------------------------------------------------------------------------
   5b. 编辑单条跟进记录弹窗
   -------------------------------------------------------------------------- */
export function openEditFollowUpModal(clientId, fu) {
  if (!clientId || !fu) return;
  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">${icon('edit')} 编辑跟进记录</h3>
      <button type="button" class="btn btn-ghost btn-icon-only" data-close-modal aria-label="关闭">${icon('close', 18)}</button>
    </div>
    <form id="editFuForm" class="modal-body">
      <div class="form-grid">
        <div class="form-field full">
          <label class="form-label">跟进方式</label>
          <select class="form-select" name="type">
            ${FOLLOWUP_TYPES.map((ft) => `<option value="${ft.id}" ${ft.id === fu.type ? 'selected' : ''}>${esc(ft.label)}</option>`).join('')}
          </select>
        </div>
        <div class="form-field full">
          <label class="form-label">跟进内容 <span class="req">*</span></label>
          <textarea class="form-textarea" name="content" rows="5" required>${esc(fu.content || '')}</textarea>
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>取消</button>
      <button type="submit" form="editFuForm" class="btn btn-primary">${icon('check')}<span>保存修改</span></button>
    </div>
  `, true);

  document.getElementById('editFuForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const content = String(fd.get('content') || '').trim();
    if (!content) return;
    store.updateFollowUp(clientId, fu.id, {
      type: String(fd.get('type') || fu.type),
      content,
    });
    showToast('跟进记录已更新', 'success');
    closeModal();
  });
}

/* --------------------------------------------------------------------------
   6. 数据备份 / Excel CSV 导入导出 / GitHub Gist 手机电脑云同步弹窗
   -------------------------------------------------------------------------- */
export function openSyncDataModal() {
  const cfg = store.syncConfig;
  const clients = store.getClients();
  const fuCount = clients.reduce((s, c) => s + (c.followUps || []).length, 0);
  const propCount = clients.reduce((s, c) => s + (c.properties || []).length, 0);

  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">${icon('cloud')} 跨端云同步 & Excel/备份中心</h3>
      <button type="button" class="btn btn-ghost btn-icon-only" data-close-modal aria-label="关闭">${icon('close', 18)}</button>
    </div>
    <div class="modal-body modal-stack">
      <!-- Local Summary -->
      <div class="helper-box" style="display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <div style="min-width:0">
          <strong>当前设备本地库：</strong>
          <span class="tnum">${clients.length} 位客户 · ${fuCount} 条跟进 · ${propCount} 套带看房源</span>
        </div>
        <span class="badge ${cfg.lastSyncedAt ? 'badge-ok' : 'badge-neutral'}">
          ${cfg.lastSyncedAt ? `上次云同步：${formatDateTime(cfg.lastSyncedAt)}` : '当前仅本地离线存储'}
        </span>
      </div>

      <!-- Section 1: GitHub Gist Cloud Sync -->
      <section class="sync-section">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px">
          <strong style="font-size:14.5px">📱↔💻 GitHub 私有云同步（手机电脑互通）</strong>
          <span class="badge badge-brand">免费零服务器</span>
        </div>
        <p style="margin:0 0 12px;font-size:12.5px;color:var(--text-secondary)">
          因为本项目部署在 GitHub Pages，你可以直接用自己的 GitHub 私有 Gist 当作加密云盘，手机录完带看点一下“双向合并同步”，电脑立刻同步！密钥仅存在你自己的浏览器中。
        </p>

        <div class="form-grid" style="margin-bottom:12px">
          <div class="form-field full">
            <label class="form-label">GitHub Personal Access Token（仅需勾选 <code>gist</code> 权限）</label>
            <input class="form-input" id="ghTokenInput" type="password" placeholder="ghp_xxxxxxxxxxxx" value="${esc(cfg.token || '')}" />
          </div>
          <div class="form-field full">
            <label class="form-label">私有同步库 Gist ID（首次留空点“一键创建”，第二台设备粘贴相同 ID）</label>
            <div style="display:flex;gap:8px;align-items:center">
              <input class="form-input" style="flex:1;min-width:0" id="ghGistInput" placeholder="创建后自动生成，如 a1b2c3d4e5..." value="${esc(cfg.gistId || '')}" />
              ${cfg.gistId ? `<button type="button" class="btn btn-outline btn-icon-only" id="btnCopyGistId" aria-label="复制 Gist ID">${icon('copy')}</button>` : ''}
            </div>
          </div>
        </div>

        <div style="display:flex;gap:8px;flex-wrap:wrap" id="ghSyncActions">
          <button type="button" class="btn btn-primary btn-sm" id="btnGhBidirectional">${icon('refresh')}<span>智能双向合并同步</span></button>
          <button type="button" class="btn btn-soft btn-sm" id="btnGhCreate">首次一键创建私有云库</button>
          <button type="button" class="btn btn-outline btn-sm" id="btnGhSaveCfg">仅保存配置</button>
        </div>

        <details style="margin-top:12px;font-size:12.5px;color:var(--text-secondary)">
          <summary style="cursor:pointer;font-weight:600;color:var(--brand-primary);padding:4px 0">30 秒配置指南：如何获取 GitHub Token？</summary>
          <ol style="margin:8px 0 0;padding-left:18px;line-height:1.8">
            <li>打开 GitHub 右上角头像 → <b>Settings</b> → 左侧最底 <b>Developer settings</b> → <b>Personal access tokens</b> → <b>Tokens (classic)</b></li>
            <li>点击 <b>Generate new token (classic)</b>，备注写“客户跟进同步”，仅勾选 <b>gist</b> 权限，生成并复制 Token</li>
            <li>在电脑端粘贴 Token，点击“<b>首次一键创建私有云库</b>”，记住生成的 <b>Gist ID</b></li>
            <li>在手机端打开网站，填入同一个 Token 和 Gist ID，之后随时点“<b>智能双向合并同步</b>”即可！</li>
          </ol>
        </details>
      </section>

      <!-- Section 2: Excel / CSV Import & Export -->
      <section class="sync-section">
        <strong style="font-size:14.5px;display:block;margin-bottom:8px">📊 Excel / CSV 批量导入与导出</strong>
        <p style="margin:0 0 12px;font-size:12.5px;color:var(--text-secondary)">导出的 CSV 已自动带 UTF-8 BOM 编码，用微信/电脑 Excel 或 WPS 打开绝不乱码；导入时自动识别相同手机号防重复。</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-outline btn-sm" id="btnExportCsvModal">${icon('download')}<span>导出全部客户 (Excel CSV)</span></button>
          <button type="button" class="btn btn-ghost btn-sm" id="btnDownloadTplCsv">下载标准导入模板</button>
          <label class="btn btn-soft btn-sm" style="cursor:pointer">
            ${icon('upload')}<span>导入 CSV 客户表</span>
            <input type="file" id="csvImportInput" accept=".csv,text/csv" class="hidden" />
          </label>
        </div>
      </section>

      <!-- Section 3: Full JSON Backup & Demo Reset -->
      <section class="sync-section">
        <strong style="font-size:14.5px;display:block;margin-bottom:8px">💾 完整 JSON 备份（含带看对比与话术）</strong>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn btn-outline btn-sm" id="btnExportJson">${icon('download')}<span>下载完整 JSON 备份</span></button>
          <label class="btn btn-outline btn-sm" style="cursor:pointer">
            ${icon('upload')}<span>从 JSON 合并恢复</span>
            <input type="file" id="jsonImportInput" accept=".json,application/json" class="hidden" />
          </label>
          <button type="button" class="btn btn-ghost btn-sm" id="btnRestoreDemo">恢复示例演示数据</button>
          <button type="button" class="btn btn-danger-soft btn-sm" id="btnClearAllData">清空全部客户</button>
        </div>
      </section>
    </div>
    <div class="modal-footer">
      <button type="button" class="btn btn-primary" data-close-modal>完成</button>
    </div>
  `);

  const saveInputs = () => {
    const token = document.getElementById('ghTokenInput')?.value.trim() || '';
    const gistId = document.getElementById('ghGistInput')?.value.trim() || '';
    store.saveSyncConfig({ token, gistId });
    return { token, gistId };
  };

  document.getElementById('btnCopyGistId')?.addEventListener('click', () => {
    const id = document.getElementById('ghGistInput')?.value.trim();
    if (id) copyText(id, '已复制 Gist ID，可发微信给手机端填入');
  });

  document.getElementById('btnGhSaveCfg')?.addEventListener('click', () => {
    saveInputs();
    showToast('已保存云同步配置', 'success');
  });

  document.getElementById('btnGhCreate')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const { token } = saveInputs();
    if (!token) {
      showToast('请先粘贴 GitHub Token', 'warning');
      return;
    }
    btn.disabled = true;
    btn.textContent = '创建中…';
    try {
      const id = await store.createCloudGist(token);
      showToast(`私有同步库创建成功！ID: ${id.slice(0, 8)}…`, 'success', 4000);
      openSyncDataModal();
    } catch (err) {
      showToast(`创建失败：${err.message}`, 'error', 4200);
      btn.disabled = false;
      btn.textContent = '首次一键创建私有云库';
    }
  });

  document.getElementById('btnGhBidirectional')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    saveInputs();
    btn.disabled = true;
    btn.textContent = '同步中…';
    try {
      const res = await store.syncWithGitHub('bidirectional');
      showToast(`云端同步完成！新增 ${res.added} 条，更新 ${res.updated} 条`, 'success', 3600);
      openSyncDataModal();
    } catch (err) {
      showToast(`同步失败：${err.message}`, 'error', 4200);
      btn.disabled = false;
      btn.textContent = '智能双向合并同步';
    }
  });

  document.getElementById('btnExportCsvModal')?.addEventListener('click', () => {
    downloadCSV(store.exportClientsCSV(), `置业澄观_房产客户_${todayStr(0)}.csv`);
    showToast('已导出 Excel 兼容 CSV 文件', 'success');
  });

  document.getElementById('btnDownloadTplCsv')?.addEventListener('click', () => {
    downloadCSV(store.exportTemplateCSV(), '房产客户批量导入模板.csv');
    showToast('已下载标准 CSV 导入模板', 'success');
  });

  document.getElementById('csvImportInput')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const res = store.importClientsFromCSV(String(reader.result || ''));
        showToast(`导入成功：新增 ${res.imported} 位客户${res.skipped ? `（跳过重复 ${res.skipped} 位）` : ''}`, 'success', 4000);
        closeModal();
      } catch (err) {
        showToast(`导入失败：${err.message}`, 'error', 4000);
      }
    };
    reader.readAsText(file, 'utf-8');
  });

  document.getElementById('btnExportJson')?.addEventListener('click', () => {
    const blob = new Blob([store.exportJSON()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `置业澄观_完整备份_${todayStr(0)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('已下载完整 JSON 备份', 'success');
  });

  document.getElementById('jsonImportInput')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const res = store.importJSON(String(reader.result || ''), 'merge');
        showToast(`恢复成功：新增 ${res.added} 位，更新 ${res.updated} 位`, 'success', 3800);
        closeModal();
      } catch (err) {
        showToast(`解析 JSON 失败：${err.message}`, 'error', 4000);
      }
    };
    reader.readAsText(file, 'utf-8');
  });

  document.getElementById('btnRestoreDemo')?.addEventListener('click', () => {
    if (confirm('确认加载 8 位长沙演示客户数据？（将替换当前客户列表）')) {
      store.restoreDemoData();
      showToast('已恢复演示数据', 'success');
      closeModal();
    }
  });

  document.getElementById('btnClearAllData')?.addEventListener('click', () => {
    if (confirm('警告：确认清空当前设备上的全部客户数据？建议先点上方下载 JSON 备份！')) {
      store.clearDemoAndStartFresh();
      showToast('已清空全部客户，现在可以录入你的真实客户啦', 'success');
      closeModal();
    }
  });
}

/* --------------------------------------------------------------------------
   7. 置业顾问个人名片设置（用于自动生成话术署名与复盘海报底部名片）
   -------------------------------------------------------------------------- */
export function openAdvisorSettingsModal() {
  const adv = store.state.advisor || {};
  showModal(`
    <div class="modal-header">
      <h3 class="modal-title">${icon('settings')} 顾问个人名片与工作台设置</h3>
      <button type="button" class="btn btn-ghost btn-icon-only" data-close-modal aria-label="关闭">${icon('close', 18)}</button>
    </div>
    <form id="advisorForm" class="modal-body">
      <p style="margin:0 0 14px;font-size:12.5px;color:var(--text-secondary)">
        这里的名片信息会自动印在《专属选房对比复盘海报》底部，并自动填入微信回访话术的 <code>{{顾问署名}}</code> 中。
      </p>
      <div class="form-grid">
        <div class="form-field">
          <label class="form-label">你的称呼 / 姓名</label>
          <input class="form-input" name="name" value="${esc(adv.name || '')}" placeholder="如：林顾问" />
        </div>
        <div class="form-field">
          <label class="form-label">专业头衔</label>
          <input class="form-input" name="title" value="${esc(adv.title || '')}" placeholder="如：长沙资深置业顾问" />
        </div>
        <div class="form-field">
          <label class="form-label">对外联系电话</label>
          <input class="form-input" name="phone" value="${esc(adv.phone || '')}" placeholder="138-xxxx-xxxx" />
        </div>
        <div class="form-field">
          <label class="form-label">微信号</label>
          <input class="form-input" name="wechat" value="${esc(adv.wechat || '')}" placeholder="微信号 ID" />
        </div>
      </div>
    </form>
    <div class="modal-footer">
      <button type="button" class="btn btn-ghost" data-close-modal>取消</button>
      <button type="submit" form="advisorForm" class="btn btn-primary">${icon('check')}<span>保存名片</span></button>
    </div>
  `, true);

  document.getElementById('advisorForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    store.updateAdvisor({
      name: String(fd.get('name') || '').trim() || '置业顾问',
      title: String(fd.get('title') || '').trim(),
      phone: String(fd.get('phone') || '').trim(),
      wechat: String(fd.get('wechat') || '').trim(),
    });
    showToast('已更新个人名片信息', 'success');
    closeModal();
  });
}
