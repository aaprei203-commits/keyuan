/* ==========================================================================
   纯 Canvas 离线高清《专属选房对比复盘海报》生成引擎 & 微信文本报告生成
   ========================================================================== */

import { BUSINESS_TYPE_MAP, PROPERTY_STATUS_MAP } from './constants.js';
import { formatBudget, starsText } from './utils.js';

export function buildWechatSummaryText(client, advisor, customNote = '') {
  const props = client.properties || [];
  const biz = BUSINESS_TYPE_MAP[client.businessType]?.label || '购房';
  const lines = [
    `【${client.name}专属 · 选房对比复盘报告】`,
    `━━━━━━━━━━━━━━━━━━`,
    `🎯 购房需求：${biz} · ${formatBudget(client.budgetMin, client.budgetMax)}`,
    client.targetAreas ? `📍 意向板块：${client.targetAreas}` : '',
    client.desiredLayout ? `🏠 目标户型：${client.desiredLayout}` : '',
    client.schoolMetroReq ? `🚇 学区/地铁：${client.schoolMetroReq}` : '',
    '',
  ].filter((l) => l !== '');

  if (props.length === 0) {
    lines.push('（当前暂未录入具体看房楼盘，欢迎随时联系安排首轮实地踩盘）');
  } else {
    lines.push(`📋 已选/带看房源对比（共 ${props.length} 套）：`);
    props.forEach((p, idx) => {
      const st = PROPERTY_STATUS_MAP[p.status]?.label || '';
      lines.push('');
      lines.push(`${idx + 1}. 【${p.name}】${st ? `（${st}）` : ''} ${starsText(p.rating)}`);
      if (p.layout || p.price) lines.push(`   户型/报价：${[p.layout, p.price].filter(Boolean).join(' ｜ ')}`);
      if (p.floorOrientation) lines.push(`   楼层朝向：${p.floorOrientation}`);
      if (p.pros) lines.push(`   ✅ 核心亮点：${p.pros}`);
      if (p.cons) lines.push(`   ⚠️ 客观顾虑：${p.cons}`);
    });
  }

  if (customNote.trim()) {
    lines.push('');
    lines.push(`💡 顾问综合建议：${customNote.trim()}`);
  } else if (client.notes) {
    lines.push('');
    lines.push(`💡 阶段复盘备注：${client.notes}`);
  }

  lines.push('');
  lines.push(`━━━━━━━━━━━━━━━━━━`);
  lines.push(`专属置业顾问：${advisor?.name || '置业顾问'}${advisor?.title ? ' · ' + advisor.title : ''}`);
  if (advisor?.phone) lines.push(`联系电话：${advisor.phone}`);
  if (advisor?.wechat) lines.push(`微信同号/ID：${advisor.wechat}`);

  return lines.join('\n');
}

function wrapText(ctx, text, maxWidth) {
  const result = [];
  const paragraphs = String(text || '').split('\n');
  for (const para of paragraphs) {
    if (!para) {
      result.push('');
      continue;
    }
    let line = '';
    for (const ch of para) {
      const test = line + ch;
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        result.push(line);
        line = ch;
      } else {
        line = test;
      }
    }
    if (line) result.push(line);
  }
  return result;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function generateViewingPosterDataUrl(client, advisor, customAdvice = '') {
  const W = 900;
  const PAD = 54;
  const CARD_W = W - PAD * 2;
  const props = (client.properties || []).slice(0, 5);
  const fontBase = '"PingFang SC", "Microsoft YaHei UI", "Hiragino Sans GB", sans-serif';

  // First pass: measure dynamic height using an offscreen canvas
  const mCanvas = document.createElement('canvas');
  const mCtx = mCanvas.getContext('2d');

  const adviceText = customAdvice.trim() || client.notes || '综合地段流通性、得房率与您的预算节奏，建议优先锁定评分最高的 1–2 套做二次采光复访与底价测算。';
  mCtx.font = `400 24px ${fontBase}`;
  const adviceLines = wrapText(mCtx, adviceText, CARD_W - 64);

  const propLayouts = props.map((p) => {
    mCtx.font = `400 22px ${fontBase}`;
    const prosLines = wrapText(mCtx, p.pros || '地段与户型均衡', CARD_W - 110);
    const consLines = wrapText(mCtx, p.cons || '暂未发现明显短板', CARD_W - 110);
    const cardH = 148 + prosLines.length * 32 + consLines.length * 32 + 54;
    return { prop: p, prosLines, consLines, cardH };
  });

  const headerH = 264;
  const profileH = 196;
  const propsTotalH =
    propLayouts.length > 0
      ? propLayouts.reduce((s, item) => s + item.cardH + 22, 54)
      : 160;
  const adviceBoxH = 88 + adviceLines.length * 36;
  const footerH = 166;
  const H = headerH + profileH + propsTotalH + adviceBoxH + footerH + 74;

  const canvas = document.createElement('canvas');
  const dpr = 2;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  // Background Warm Ivory
  ctx.fillStyle = '#F6F3EC';
  ctx.fillRect(0, 0, W, H);

  // Top Magazine Dark Pine Teal Header
  const grad = ctx.createLinearGradient(0, 0, W, headerH);
  grad.addColorStop(0, '#143831');
  grad.addColorStop(1, '#1E5248');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, headerH);

  // Subtle geometric champagne lines in header
  ctx.strokeStyle = 'rgba(212, 165, 89, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(28, 24, W - 56, headerH - 48);

  // Top gold kicker
  ctx.fillStyle = '#D4A559';
  ctx.font = `600 20px ${fontBase}`;
  ctx.fillText('ZHIYE REAL ESTATE ADVISORY  ·  专属选房复盘报告', PAD, 76);

  // Main Headline
  ctx.fillStyle = '#FAF8F4';
  ctx.font = `700 44px ${fontBase}`;
  ctx.fillText(`${client.name || '贵宾'} · 置业对比参考`, PAD, 142);

  // Subtitle
  const dateStr = new Date().toLocaleDateString('zh-CN', { year: 'numeric', month: 'long', day: 'numeric' });
  ctx.fillStyle = 'rgba(250, 248, 244, 0.78)';
  ctx.font = `400 22px ${fontBase}`;
  ctx.fillText(`生成日期：${dateStr}   ｜   收录重点对比房源 ${props.length} 套`, PAD, 194);

  // Gold accent bar
  ctx.fillStyle = '#D4A559';
  ctx.fillRect(PAD, 218, 92, 4);

  let y = headerH + 30;

  // Profile Summary Card
  roundRect(ctx, PAD, y, CARD_W, profileH - 22, 18);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#E5DFD3';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#B78338';
  ctx.font = `700 20px ${fontBase}`;
  ctx.fillText('核心购房需求画像', PAD + 28, y + 40);

  const biz = BUSINESS_TYPE_MAP[client.businessType]?.label || '购房置业';
  const specs = [
    ['购房预算', formatBudget(client.budgetMin, client.budgetMax)],
    ['业务方向', biz],
    ['意向板块', client.targetAreas || '城市核心板块'],
    ['目标户型', client.desiredLayout || '舒适改善户型'],
  ];

  specs.forEach(([label, val], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const sx = PAD + 28 + col * ((CARD_W - 56) / 2);
    const sy = y + 78 + row * 48;
    ctx.fillStyle = '#848C88';
    ctx.font = `400 19px ${fontBase}`;
    ctx.fillText(label, sx, sy);
    ctx.fillStyle = '#191E1C';
    ctx.font = `700 22px ${fontBase}`;
    const trimmed = val.length > 15 ? val.slice(0, 15) + '…' : val;
    ctx.fillText(trimmed, sx + 96, sy);
  });

  y += profileH + 8;

  // Section Title: Properties
  ctx.fillStyle = '#1C4B42';
  ctx.font = `700 26px ${fontBase}`;
  ctx.fillText('带看与候选房源横向复盘', PAD, y + 26);
  y += 48;

  if (propLayouts.length === 0) {
    roundRect(ctx, PAD, y, CARD_W, 120, 16);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.fillStyle = '#848C88';
    ctx.font = `400 23px ${fontBase}`;
    ctx.fillText('尚未在客户详情中录入带看楼盘，请先添加对比房源后再生成海报。', PAD + 32, y + 68);
    y += 146;
  } else {
    propLayouts.forEach(({ prop, prosLines, consLines, cardH }, idx) => {
      roundRect(ctx, PAD, y, CARD_W, cardH, 18);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.strokeStyle = prop.status === 'shortlist' ? '#D4A559' : '#E5DFD3';
      ctx.lineWidth = prop.status === 'shortlist' ? 2.5 : 1.5;
      ctx.stroke();

      // Index pill
      roundRect(ctx, PAD + 26, y + 24, 42, 34, 10);
      ctx.fillStyle = prop.status === 'shortlist' ? '#1C4B42' : '#EFEAE0';
      ctx.fill();
      ctx.fillStyle = prop.status === 'shortlist' ? '#FFFFFF' : '#1C4B42';
      ctx.font = `700 20px ${fontBase}`;
      ctx.fillText(`0${idx + 1}`, PAD + 35, y + 48);

      // Property Name
      ctx.fillStyle = '#191E1C';
      ctx.font = `700 28px ${fontBase}`;
      const pName = prop.name.length > 20 ? prop.name.slice(0, 20) + '…' : prop.name;
      ctx.fillText(pName, PAD + 82, y + 51);

      // Stars right-aligned
      ctx.fillStyle = '#C98E2E';
      ctx.font = `700 24px ${fontBase}`;
      const sTxt = starsText(prop.rating);
      const sw = ctx.measureText(sTxt).width;
      ctx.fillText(sTxt, PAD + CARD_W - 28 - sw, y + 50);

      // Meta row
      const stLabel = PROPERTY_STATUS_MAP[prop.status]?.label || '';
      const metaLine = [stLabel, prop.layout, prop.price, prop.floorOrientation].filter(Boolean).join('  ·  ');
      ctx.fillStyle = '#535C58';
      ctx.font = `500 20px ${fontBase}`;
      ctx.fillText(metaLine.slice(0, 44), PAD + 26, y + 94);

      // Divider
      ctx.strokeStyle = '#EFECE5';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD + 26, y + 114);
      ctx.lineTo(PAD + CARD_W - 26, y + 114);
      ctx.stroke();

      // Pros Box
      let py = y + 132;
      const prosH = prosLines.length * 32 + 22;
      roundRect(ctx, PAD + 26, py, CARD_W - 52, prosH, 10);
      ctx.fillStyle = '#EDF8F2';
      ctx.fill();
      ctx.fillStyle = '#1F7550';
      ctx.font = `700 20px ${fontBase}`;
      ctx.fillText('亮点', PAD + 42, py + 31);
      ctx.fillStyle = '#1F2A25';
      ctx.font = `400 21px ${fontBase}`;
      prosLines.forEach((line, li) => {
        ctx.fillText(line, PAD + 98, py + 31 + li * 32);
      });

      py += prosH + 12;

      // Cons Box
      const consH = consLines.length * 32 + 22;
      roundRect(ctx, PAD + 26, py, CARD_W - 52, consH, 10);
      ctx.fillStyle = '#FDF2F0';
      ctx.fill();
      ctx.fillStyle = '#C0423B';
      ctx.font = `700 20px ${fontBase}`;
      ctx.fillText('顾虑', PAD + 42, py + 31);
      ctx.fillStyle = '#2A2020';
      ctx.font = `400 21px ${fontBase}`;
      consLines.forEach((line, li) => {
        ctx.fillText(line, PAD + 98, py + 31 + li * 32);
      });

      y += cardH + 22;
    });
  }

  // Advisor Recommendation Box
  roundRect(ctx, PAD, y, CARD_W, adviceBoxH, 18);
  ctx.fillStyle = '#FFFDF9';
  ctx.fill();
  ctx.strokeStyle = 'rgba(183, 131, 56, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#9C6C21';
  ctx.font = `700 22px ${fontBase}`;
  ctx.fillText('💡 专属顾问置业建议', PAD + 28, y + 42);

  ctx.fillStyle = '#252B28';
  ctx.font = `400 23px ${fontBase}`;
  adviceLines.forEach((line, i) => {
    ctx.fillText(line, PAD + 28, y + 84 + i * 35);
  });

  y += adviceBoxH + 26;

  // Footer Advisor Business Card
  roundRect(ctx, PAD, y, CARD_W, footerH - 26, 18);
  ctx.fillStyle = '#1C4B42';
  ctx.fill();

  ctx.fillStyle = '#FAF8F4';
  ctx.font = `700 28px ${fontBase}`;
  ctx.fillText(advisor?.name || '专属置业顾问', PAD + 32, y + 54);

  ctx.fillStyle = '#D4A559';
  ctx.font = `500 20px ${fontBase}`;
  ctx.fillText(advisor?.title || '房产配置与选筹顾问', PAD + 32, y + 88);

  ctx.fillStyle = 'rgba(250, 248, 244, 0.85)';
  ctx.font = `400 20px ${fontBase}`;
  const contactText = [
    advisor?.phone ? `电话：${advisor.phone}` : '',
    advisor?.wechat ? `微信：${advisor.wechat}` : '',
  ]
    .filter(Boolean)
    .join('   ｜   ');
  ctx.fillText(contactText || '随时欢迎微信联系预约复看与底价测算', PAD + 32, y + 120);

  return canvas.toDataURL('image/png');
}
