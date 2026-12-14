/* ==========================================================================
   核心状态管理、LocalStorage 持久化、Excel/CSV 批量导入导出 & GitHub Gist 云同步
   ========================================================================== */

import { DEFAULT_SCRIPTS, STAGES, BUSINESS_TYPES } from './constants.js';
import { createDemoData } from './seed.js';
import { uid, nowIso, todayStr } from './utils.js';

const STORAGE_KEY = 'zhiye_crm_data_v1';
const SYNC_CFG_KEY = 'zhiye_crm_github_sync_v1';
const THEME_KEY = 'zhiye_crm_theme_v1';

class CRMStore {
  constructor() {
    this.listeners = new Set();
    this.state = this.loadState();
    this.syncConfig = this.loadSyncConfig();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach((fn) => fn(this.state));
  }

  loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.clients)) {
          let scripts;
          if (Array.isArray(parsed.scripts)) {
            scripts = parsed.scripts;
          } else {
            const legacyCustom = Array.isArray(parsed.customScripts)
              ? parsed.customScripts.map((s) => ({ ...s, isCustom: true }))
              : [];
            scripts = [...legacyCustom, ...DEFAULT_SCRIPTS.map((s) => ({ ...s }))];
          }
          return {
            version: 2,
            isDemo: Boolean(parsed.isDemo),
            demoDismissed: Boolean(parsed.demoDismissed),
            advisor: parsed.advisor || { name: '林顾问', title: '置业顾问', phone: '', wechat: '', city: '长沙' },
            clients: parsed.clients,
            scripts,
            updatedAt: parsed.updatedAt || nowIso(),
          };
        }
      }
    } catch (e) {
      console.warn('读取本地数据失败，将初始化默认数据', e);
    }
    const demo = createDemoData();
    const initial = {
      version: 2,
      isDemo: true,
      demoDismissed: false,
      advisor: demo.advisor,
      clients: demo.clients,
      scripts: DEFAULT_SCRIPTS.map((s) => ({ ...s })),
      updatedAt: nowIso(),
    };
    this.saveRaw(initial);
    return initial;
  }

  saveRaw(state) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('保存本地存储失败', e);
    }
  }

  commit(markDirty = true) {
    this.state.updatedAt = nowIso();
    this.saveRaw(this.state);
    if (markDirty && this.syncConfig.token && this.syncConfig.gistId) {
      this.syncConfig.dirty = true;
      this.saveSyncConfig();
    }
    this.emit();
  }

  /* ---- Theme ---- */
  getTheme() {
    return localStorage.getItem(THEME_KEY) || 'light';
  }

  setTheme(theme) {
    localStorage.setItem(THEME_KEY, theme);
    document.documentElement.setAttribute('data-theme', theme);
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0F1214' : '#1C4B42');
    }
  }

  /* ---- Advisor & Demo controls ---- */
  updateAdvisor(advisor) {
    this.state.advisor = { ...this.state.advisor, ...advisor };
    this.commit();
  }

  dismissDemoBanner() {
    this.state.demoDismissed = true;
    this.commit(false);
  }

  clearDemoAndStartFresh() {
    this.state.isDemo = false;
    this.state.demoDismissed = true;
    this.state.clients = [];
    this.commit();
  }

  restoreDemoData() {
    const demo = createDemoData();
    this.state.isDemo = true;
    this.state.demoDismissed = false;
    this.state.clients = demo.clients;
    this.commit();
  }

  /* ---- Client CRUD ---- */
  getClients() {
    return this.state.clients;
  }

  getClient(id) {
    return this.state.clients.find((c) => c.id === id) || null;
  }

  addClient(data) {
    const ts = nowIso();
    const client = {
      id: uid('cli'),
      name: (data.name || '').trim(),
      phone: (data.phone || '').trim(),
      wechat: (data.wechat || '').trim(),
      businessType: data.businessType || 'new_home',
      tier: data.tier || 'B',
      stage: data.stage || 'new',
      budgetMin: Number(data.budgetMin) || 0,
      budgetMax: Number(data.budgetMax) || 0,
      downPayment: (data.downPayment || '').trim(),
      paymentType: data.paymentType || '首套商贷',
      targetAreas: (data.targetAreas || '').trim(),
      schoolMetroReq: (data.schoolMetroReq || '').trim(),
      desiredLayout: (data.desiredLayout || '').trim(),
      decisionMaker: (data.decisionMaker || '').trim(),
      source: data.source || '短视频 / 抖音',
      focusTags: Array.isArray(data.focusTags) ? data.focusTags : [],
      painPoints: (data.painPoints || '').trim(),
      sellOldStatus: (data.sellOldStatus || '').trim(),
      nextFollowUpDate: data.nextFollowUpDate || todayStr(1),
      lastContactAt: ts,
      createdAt: ts,
      updatedAt: ts,
      dealAmount: Number(data.dealAmount) || 0,
      commission: Number(data.commission) || 0,
      notes: (data.notes || '').trim(),
      followUps: Array.isArray(data.followUps) ? data.followUps : [],
      properties: Array.isArray(data.properties) ? data.properties : [],
    };
    if (client.notes && client.followUps.length === 0) {
      client.followUps.push({
        id: uid('fu'),
        type: 'note',
        content: `建档备注：${client.notes}`,
        createdAt: ts,
      });
    }
    this.state.clients.unshift(client);
    this.commit();
    return client;
  }

  updateClient(id, patch) {
    const idx = this.state.clients.findIndex((c) => c.id === id);
    if (idx === -1) return null;
    const prev = this.state.clients[idx];
    const next = {
      ...prev,
      ...patch,
      updatedAt: nowIso(),
    };
    this.state.clients[idx] = next;
    this.commit();
    return next;
  }

  deleteClient(id) {
    this.state.clients = this.state.clients.filter((c) => c.id !== id);
    this.commit();
  }

  deleteClients(ids) {
    const set = new Set(ids);
    this.state.clients = this.state.clients.filter((c) => !set.has(c.id));
    this.commit();
  }

  moveStage(id, newStage, extra = {}) {
    const client = this.getClient(id);
    if (!client) return null;
    const oldStage = client.stage;
    if (oldStage === newStage && !extra.dealAmount) return client;
    const oldLabel = STAGES.find((s) => s.id === oldStage)?.label || oldStage;
    const newLabel = STAGES.find((s) => s.id === newStage)?.label || newStage;
    const ts = nowIso();

    const followUps = [...(client.followUps || [])];
    let logText = `阶段推进：${oldLabel} → ${newLabel}`;
    if (newStage === 'closed' && extra.dealAmount) {
      logText += `（成交总价 ${extra.dealAmount}万${extra.commission ? '，预估佣金 ' + extra.commission + '万' : ''}）`;
    }
    followUps.unshift({
      id: uid('fu'),
      type: newStage === 'closed' ? 'deal' : 'note',
      content: logText,
      createdAt: ts,
    });

    const patch = {
      stage: newStage,
      followUps,
      lastContactAt: ts,
    };
    if (newStage === 'closed' || newStage === 'lost') {
      patch.nextFollowUpDate = '';
    }
    if (extra.dealAmount !== undefined) patch.dealAmount = Number(extra.dealAmount) || 0;
    if (extra.commission !== undefined) patch.commission = Number(extra.commission) || 0;

    return this.updateClient(id, patch);
  }

  snoozeFollowUp(id, offsetDays = 1) {
    return this.updateClient(id, { nextFollowUpDate: todayStr(offsetDays) });
  }

  /* ---- Follow-ups ---- */
  addFollowUp(clientId, { type = 'wechat', content, nextFollowUpDate, updateStage }) {
    const client = this.getClient(clientId);
    if (!client) return null;
    const ts = nowIso();
    const item = {
      id: uid('fu'),
      type,
      content: (content || '').trim(),
      createdAt: ts,
    };
    const followUps = [item, ...(client.followUps || [])];
    const patch = {
      followUps,
      lastContactAt: ts,
    };
    if (nextFollowUpDate !== undefined) {
      patch.nextFollowUpDate = nextFollowUpDate;
    }
    if (updateStage && updateStage !== client.stage) {
      patch.stage = updateStage;
    }
    return this.updateClient(clientId, patch);
  }

  updateFollowUp(clientId, followUpId, patch) {
    const client = this.getClient(clientId);
    if (!client) return null;
    const followUps = (client.followUps || []).map((f) =>
      f.id === followUpId ? { ...f, ...patch } : f
    );
    return this.updateClient(clientId, { followUps });
  }

  deleteFollowUp(clientId, followUpId) {
    const client = this.getClient(clientId);
    if (!client) return null;
    const followUps = (client.followUps || []).filter((f) => f.id !== followUpId);
    return this.updateClient(clientId, { followUps });
  }

  /* ---- Viewed Properties ---- */
  upsertProperty(clientId, prop) {
    const client = this.getClient(clientId);
    if (!client) return null;
    const list = [...(client.properties || [])];
    if (prop.id) {
      const idx = list.findIndex((p) => p.id === prop.id);
      if (idx !== -1) list[idx] = { ...list[idx], ...prop };
      else list.unshift({ ...prop });
    } else {
      list.unshift({
        id: uid('prop'),
        name: (prop.name || '').trim(),
        type: prop.type || client.businessType || 'new_home',
        layout: (prop.layout || '').trim(),
        price: (prop.price || '').trim(),
        floorOrientation: (prop.floorOrientation || '').trim(),
        viewedDate: prop.viewedDate || todayStr(0),
        rating: Number(prop.rating) || 4,
        status: prop.status || 'viewed',
        pros: (prop.pros || '').trim(),
        cons: (prop.cons || '').trim(),
      });
    }
    return this.updateClient(clientId, { properties: list });
  }

  deleteProperty(clientId, propId) {
    const client = this.getClient(clientId);
    if (!client) return null;
    const properties = (client.properties || []).filter((p) => p.id !== propId);
    return this.updateClient(clientId, { properties });
  }

  /* ---- Scripts (Full CRUD on all scripts) ---- */
  getAllScripts() {
    return Array.isArray(this.state.scripts) ? this.state.scripts : [];
  }

  getScript(id) {
    return this.getAllScripts().find((s) => s.id === id) || null;
  }

  saveScript(script) {
    const list = [...this.getAllScripts()];
    if (script.id) {
      const idx = list.findIndex((s) => s.id === script.id);
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          title: (script.title || list[idx].title).trim(),
          category: script.category || list[idx].category || 'custom',
          tag: (script.tag !== undefined ? script.tag : list[idx].tag || '精选').trim(),
          body: (script.body || '').trim(),
        };
      }
    } else {
      list.unshift({
        id: uid('scr'),
        category: script.category || 'custom',
        title: (script.title || '自定义话术').trim(),
        tag: (script.tag || '自定义').trim(),
        body: (script.body || '').trim(),
        isCustom: true,
      });
    }
    this.state.scripts = list;
    this.commit();
  }

  saveCustomScript(script) {
    this.saveScript(script);
  }

  deleteScript(id) {
    this.state.scripts = this.getAllScripts().filter((s) => s.id !== id);
    this.commit();
  }

  deleteCustomScript(id) {
    this.deleteScript(id);
  }

  restoreDefaultScripts() {
    const existing = new Set(this.getAllScripts().map((s) => s.id));
    const additions = DEFAULT_SCRIPTS.filter((d) => !existing.has(d.id)).map((d) => ({ ...d }));
    if (additions.length > 0) {
      this.state.scripts = [...this.getAllScripts(), ...additions];
      this.commit();
    }
    return additions.length;
  }

  /* ---- Export / Import JSON ---- */
  exportJSON() {
    return JSON.stringify(
      {
        app: 'zhiye-crm',
        version: 2,
        exportedAt: nowIso(),
        advisor: this.state.advisor,
        clients: this.state.clients,
        scripts: this.state.scripts,
      },
      null,
      2
    );
  }

  importJSON(rawText, mode = 'merge') {
    const parsed = JSON.parse(rawText);
    if (!parsed || !Array.isArray(parsed.clients)) {
      throw new Error('JSON 文件格式不正确，未找到客户数组');
    }
    if (mode === 'replace') {
      this.state.clients = parsed.clients;
      if (parsed.advisor) this.state.advisor = parsed.advisor;
      if (Array.isArray(parsed.scripts)) this.state.scripts = parsed.scripts;
      else if (Array.isArray(parsed.customScripts)) {
        this.state.scripts = [...parsed.customScripts, ...DEFAULT_SCRIPTS.map((s) => ({ ...s }))];
      }
      this.state.isDemo = false;
      this.commit();
      return { added: parsed.clients.length, updated: 0 };
    }
    return this.mergePayload(parsed);
  }

  mergePayload(remote) {
    const map = new Map(this.state.clients.map((c) => [c.id, c]));
    let added = 0;
    let updated = 0;
    for (const rc of remote.clients || []) {
      if (!rc.id) rc.id = uid('cli');
      const local = map.get(rc.id);
      if (!local) {
        map.set(rc.id, rc);
        added++;
      } else {
        const lt = new Date(local.updatedAt || local.createdAt || 0).getTime();
        const rt = new Date(rc.updatedAt || rc.createdAt || 0).getTime();
        if (rt > lt) {
          map.set(rc.id, rc);
          updated++;
        }
      }
    }
    // Merge scripts by id
    const sMap = new Map(this.getAllScripts().map((s) => [s.id, s]));
    const remoteScripts = Array.isArray(remote.scripts) ? remote.scripts : (remote.customScripts || []);
    for (const rs of remoteScripts) {
      if (rs && rs.id && !sMap.has(rs.id)) sMap.set(rs.id, rs);
    }
    this.state.clients = Array.from(map.values()).sort(
      (a, b) => new Date(b.updatedAt || b.createdAt || 0) - new Date(a.updatedAt || a.createdAt || 0)
    );
    this.state.scripts = Array.from(sMap.values());
    if (remote.advisor && !this.state.advisor?.phone && remote.advisor.phone) {
      this.state.advisor = remote.advisor;
    }
    this.state.isDemo = false;
    this.commit(false);
    return { added, updated };
  }

  /* ---- Export / Import CSV (Excel UTF-8 BOM Compatible) ---- */
  csvEscape(val) {
    const s = val === null || val === undefined ? '' : String(val);
    if (/[",\n\r]/.test(s)) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  }

  exportClientsCSV(clientList = null) {
    const list = clientList || this.state.clients;
    const headers = [
      '客户姓名', '手机号', '微信号', '业务类型', '意向等级', '当前阶段',
      '预算下限(万)', '预算上限(万)', '首付情况', '贷款方式', '意向板块',
      '学区/地铁要求', '意向户型', '核心关注点', '核心抗性', '卖旧进度',
      '决策人', '客户来源', '下次跟进日期', '成交总价(万)', '佣金(万)',
      '带看房源数', '最新跟进记录', '备注',
    ];
    const rows = [headers.map((h) => this.csvEscape(h)).join(',')];
    for (const c of list) {
      const bLabel = BUSINESS_TYPES.find((b) => b.id === c.businessType)?.label || c.businessType;
      const sLabel = STAGES.find((s) => s.id === c.stage)?.label || c.stage;
      const latestFu = c.followUps && c.followUps[0] ? c.followUps[0].content : '';
      const row = [
        c.name, c.phone, c.wechat, bLabel, c.tier, sLabel,
        c.budgetMin || '', c.budgetMax || '', c.downPayment, c.paymentType, c.targetAreas,
        c.schoolMetroReq, c.desiredLayout, (c.focusTags || []).join('、'), c.painPoints, c.sellOldStatus,
        c.decisionMaker, c.source, c.nextFollowUpDate, c.dealAmount || '', c.commission || '',
        (c.properties || []).length, latestFu, c.notes,
      ];
      rows.push(row.map((v) => this.csvEscape(v)).join(','));
    }
    return '\uFEFF' + rows.join('\r\n');
  }

  exportTemplateCSV() {
    const headers = [
      '客户姓名', '手机号', '微信号', '业务类型', '意向等级', '当前阶段',
      '预算下限(万)', '预算上限(万)', '意向板块', '学区/地铁要求', '意向户型',
      '客户来源', '下次跟进日期', '备注',
    ];
    const sample = [
      '李明', '13800138000', 'liming_wx', '新房', 'A', '约看/带看中',
      '200', '240', '天心区·侯家塘', '地铁1号线+小学', '143㎡四房',
      '短视频 / 抖音', todayStr(1), '周末约看中海·瑞文熙和',
    ];
    return '\uFEFF' + [headers, sample].map((r) => r.map((v) => this.csvEscape(v)).join(',')).join('\r\n');
  }

  parseCSVText(text) {
    const clean = text.replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let cell = '';
    let inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const next = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && next === '"') {
          cell += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          cell += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === ',') {
          row.push(cell.trim());
          cell = '';
        } else if (ch === '\r' && next === '\n') {
          row.push(cell.trim());
          if (row.some(Boolean)) rows.push(row);
          row = [];
          cell = '';
          i++;
        } else if (ch === '\n' || ch === '\r') {
          row.push(cell.trim());
          if (row.some(Boolean)) rows.push(row);
          row = [];
          cell = '';
        } else {
          cell += ch;
        }
      }
    }
    row.push(cell.trim());
    if (row.some(Boolean)) rows.push(row);
    return rows;
  }

  importClientsFromCSV(csvText) {
    const rows = this.parseCSVText(csvText);
    if (rows.length < 2) throw new Error('CSV 至少需要包含表头和一行客户数据');
    const headers = rows[0];
    const findIdx = (...keys) => headers.findIndex((h) => keys.some((k) => h.includes(k)));

    const idxName = findIdx('姓名', '称呼', '客户');
    if (idxName === -1) throw new Error('未识别到“客户姓名”列，请下载标准模板参考');

    const idxPhone = findIdx('手机', '电话');
    const idxWechat = findIdx('微信');
    const idxBiz = findIdx('业务', '类型');
    const idxTier = findIdx('等级', '星级');
    const idxStage = findIdx('阶段', '状态');
    const idxMin = findIdx('预算下限', '最低预算', '预算');
    const idxMax = findIdx('预算上限', '最高预算');
    const idxArea = findIdx('板块', '区域');
    const idxSchool = findIdx('学区', '地铁');
    const idxLayout = findIdx('户型', '面积');
    const idxSource = findIdx('来源', '渠道');
    const idxNext = findIdx('下次跟进', '跟进日期');
    const idxNotes = findIdx('备注', '跟进记录');

    const existingPhones = new Set(this.state.clients.map((c) => c.phone).filter(Boolean));
    let imported = 0;
    let skipped = 0;

    for (let r = 1; r < rows.length; r++) {
      const cols = rows[r];
      const name = cols[idxName];
      if (!name) continue;
      const phone = idxPhone >= 0 ? cols[idxPhone] : '';
      if (phone && existingPhones.has(phone)) {
        skipped++;
        continue;
      }
      const rawBiz = idxBiz >= 0 ? cols[idxBiz] : '';
      let businessType = 'new_home';
      if (rawBiz.includes('置换') || rawBiz.includes('卖旧')) businessType = 'upgrade';
      else if (rawBiz.includes('二手')) businessType = 'second_hand';

      const rawTier = (idxTier >= 0 ? cols[idxTier] : 'B').toUpperCase();
      const tier = ['A', 'B', 'C', 'D'].find((t) => rawTier.includes(t)) || 'B';

      const rawStage = idxStage >= 0 ? cols[idxStage] : '';
      const matchedStage = STAGES.find((s) => rawStage.includes(s.short) || rawStage.includes(s.label));
      const stage = matchedStage ? matchedStage.id : 'new';

      let budgetMin = idxMin >= 0 ? parseFloat(cols[idxMin]) || 0 : 0;
      let budgetMax = idxMax >= 0 ? parseFloat(cols[idxMax]) || 0 : 0;
      if (idxMin >= 0 && !budgetMax && cols[idxMin] && /[-–~]/.test(cols[idxMin])) {
        const parts = cols[idxMin].split(/[-–~]/).map((n) => parseFloat(n) || 0);
        budgetMin = parts[0] || 0;
        budgetMax = parts[1] || 0;
      }

      this.addClient({
        name,
        phone,
        wechat: idxWechat >= 0 ? cols[idxWechat] : '',
        businessType,
        tier,
        stage,
        budgetMin,
        budgetMax,
        targetAreas: idxArea >= 0 ? cols[idxArea] : '',
        schoolMetroReq: idxSchool >= 0 ? cols[idxSchool] : '',
        desiredLayout: idxLayout >= 0 ? cols[idxLayout] : '',
        source: (idxSource >= 0 && cols[idxSource]) || '其他来源',
        nextFollowUpDate: (idxNext >= 0 && /^\d{4}-\d{2}-\d{2}$/.test(cols[idxNext])) ? cols[idxNext] : todayStr(1),
        notes: idxNotes >= 0 ? cols[idxNotes] : '',
      });
      if (phone) existingPhones.add(phone);
      imported++;
    }
    this.state.isDemo = false;
    this.commit();
    return { imported, skipped };
  }

  /* ---- GitHub Gist Private Cloud Sync (Phone <-> PC on GitHub Pages!) ---- */
  loadSyncConfig() {
    try {
      const raw = localStorage.getItem(SYNC_CFG_KEY);
      if (raw) return JSON.parse(raw);
    } catch {}
    return { token: '', gistId: '', lastSyncedAt: '', dirty: false };
  }

  saveSyncConfig(patch = null) {
    if (patch) {
      this.syncConfig = { ...this.syncConfig, ...patch };
    }
    localStorage.setItem(SYNC_CFG_KEY, JSON.stringify(this.syncConfig));
    this.emit();
  }

  async createCloudGist(token) {
    const cleanToken = token.trim();
    if (!cleanToken) throw new Error('请先填写 GitHub Personal Access Token');
    const res = await fetch('https://api.github.com/gists', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${cleanToken}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        description: '置业澄观 · 房产客户跟进私有云同步库 (请勿删除)',
        public: false,
        files: {
          'zhiye-crm-data.json': {
            content: this.exportJSON(),
          },
        },
      }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.message || `GitHub API 错误 (${res.status})`);
    }
    const data = await res.json();
    this.saveSyncConfig({
      token: cleanToken,
      gistId: data.id,
      lastSyncedAt: nowIso(),
      dirty: false,
    });
    return data.id;
  }

  async syncWithGitHub(direction = 'bidirectional') {
    const { token, gistId } = this.syncConfig;
    if (!token || !gistId) {
      throw new Error('请先配置 GitHub Token 和 Gist ID（或点击一键创建私有同步库）');
    }
    const headers = {
      Authorization: `Bearer ${token.trim()}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
    };

    let mergeStats = { added: 0, updated: 0 };

    // 1. Pull if pulling or bidirectional
    if (direction === 'pull' || direction === 'bidirectional') {
      const getRes = await fetch(`https://api.github.com/gists/${gistId.trim()}`, { headers });
      if (!getRes.ok) {
        const err = await getRes.json().catch(() => ({}));
        throw new Error(err.message || `拉取云端失败 (${getRes.status})`);
      }
      const gist = await getRes.json();
      const file = gist.files?.['zhiye-crm-data.json'] || Object.values(gist.files || {})[0];
      if (file && file.content) {
        const remotePayload = JSON.parse(file.content);
        if (direction === 'pull') {
          this.state.clients = remotePayload.clients || [];
          if (remotePayload.advisor) this.state.advisor = remotePayload.advisor;
          if (Array.isArray(remotePayload.customScripts)) this.state.customScripts = remotePayload.customScripts;
          this.state.isDemo = false;
          this.commit(false);
          mergeStats = { added: this.state.clients.length, updated: 0 };
        } else {
          mergeStats = this.mergePayload(remotePayload);
        }
      }
    }

    // 2. Push if pushing or bidirectional
    if (direction === 'push' || direction === 'bidirectional') {
      const patchRes = await fetch(`https://api.github.com/gists/${gistId.trim()}`, {
        method: 'PATCH',
        headers,
        body: JSON.stringify({
          files: {
            'zhiye-crm-data.json': {
              content: this.exportJSON(),
            },
          },
        }),
      });
      if (!patchRes.ok) {
        const err = await patchRes.json().catch(() => ({}));
        throw new Error(err.message || `上传云端失败 (${patchRes.status})`);
      }
    }

    this.saveSyncConfig({ lastSyncedAt: nowIso(), dirty: false });
    return mergeStats;
  }
}

export const store = new CRMStore();
