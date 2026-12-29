/**
 * 校园拾光 · 二手闲置交易平台
 * 文件：backend/ai.js  AI 导购助手（LLM 调用 + 无密钥时的规则兜底）
 * 作者：雷洛（Lei Luo）  学号：24001010212
 * 时间：2026-11-29
 * 说明：密钥只放在服务端环境变量，前端永远拿不到；未配置密钥时走本地规则引擎，
 *      保证功能可演示、可运行（对应评分项 14：LLM 调用与说明）。
 */
'use strict';

const LLM_BASE_URL = process.env.LLM_BASE_URL || 'https://ark.cn-beijing.volces.com/api/v3';
const LLM_API_KEY = process.env.LLM_API_KEY || '';
const LLM_MODEL = process.env.LLM_MODEL || 'doubao-seed-1-6-250615';

const LUO_SYSTEM_PROMPT =
  '你是「校园拾光」校园二手平台的导购助手，服务对象是在校大学生。' +
  '回答要简洁（不超过 120 字）、口语化、给出可执行建议；涉及价格时结合成色与新品价给区间；' +
  '不承诺平台担保，提醒当面验货。';

/** 调用 OpenAI 兼容协议的 LLM；失败时返回 null 由规则引擎兜底 */
async function luoCallLLM(question, contextText) {
  if (!LLM_API_KEY) return null;
  try {
    const messages = [
      { role: 'system', content: LUO_SYSTEM_PROMPT },
      { role: 'system', content: '可参考的商品上下文：' + (contextText || '无') },
      { role: 'user', content: question }
    ];
    const resp = await fetch(LLM_BASE_URL.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + LLM_API_KEY },
      body: JSON.stringify({ model: LLM_MODEL, messages: messages, temperature: 0.6 })
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const text = data && data.choices && data.choices[0] && data.choices[0].message
      ? data.choices[0].message.content : '';
    return text ? text.trim() : null;
  } catch (e) {
    return null;
  }
}

/** 本地规则引擎：不依赖网络也能回答估价、流程、找货三类问题 */
function luoRuleAnswer(question, q) {
  const text = String(question || '').trim();
  if (!text) return '同学想问点什么？比如“帮我估一下这台显示器值多少钱”。';

  // 1) 找货类
	if (/找|推荐|有没有|想买|想要/.test(text)) {
    const list = q.searchGoods(text, 3);
    if (list.length) {
      return '给你挑了这几件：' + list.map(function (g) {
        return '《' + g.title + '》¥' + g.price + '（' + g.condition_level + '）';
      }).join('；') + '。都在校园内可当面自提，记得验货再付款。';
    }
    return '暂时没有完全匹配的闲置，可以换个关键词，或在「发布闲置」里挂个求购需求。';
  }

  // 2) 估价类
  if (/值多少|估价|多少钱|价格/.test(text)) {
    const g = q.pickGoods(text);
    if (g) {
      const rate = { '全新': 0.85, '九成新': 0.65, '八成新': 0.5, '七成新': 0.38 };
      const r = rate[g.condition_level] || 0.5;
      const low = Math.round((g.origin_price || g.price * 1.6) * r * 0.85);
      const high = Math.round((g.origin_price || g.price * 1.6) * r);
      return '按' + g.condition_level + '、新品价 ¥' + (g.origin_price || '-') + ' 估算，《' + g.title + '》合理区间是 ¥' + low + '–¥' + high + '，平台当前挂 ¥' + g.price + '。带原包装、能当场演示可以往上谈一点。';
    }
    return '估价建议：以新品价打 5–7 折，再看成色、原包装和配件是否齐全；有划痕或电池衰减再往下压 10%–15%。';
  }

  // 3) 流程与安全类
  if (/怎么|如何|流程|安全|验货|付款|退款/.test(text)) {
    return '交易流程：浏览 → 收藏 → 站内联系卖家 → 约在校园公共区域（图书馆、门卫处）当面验货 → 确认无误再付款。平台不代收货款，别提前转账，也别点陌生链接。';
  }

  // 4) 发布类
  if (/发布|上架|卖/.test(text)) {
    return '发布很简单：登录后点右上角「发布闲置」，填标题、分类、价格与成色，选一张实拍图，描述里写清楚瑕疵和配件，发布后可在「我的」里管理。';
  }

  return '我可以帮你做三件事：①按关键词找闲置 ②按成色估个合理价 ③说明交易流程与防骗要点。你想要哪一个？';
}

module.exports = { luoCallLLM, luoRuleAnswer };
