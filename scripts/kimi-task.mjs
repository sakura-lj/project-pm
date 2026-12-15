// 通过 Kimi 官方本地接口（KAP）派一张任务卡，等它做完，只输出会话编号和最后的汇报。
// Kimi 以最大权限运行（auto：写文件、跑命令、上网都不询问），这是用户定的；约束写在任务卡里。
// 服务只监听本机，令牌只在内存里，跑完自动关闭。
//
// 新任务：node kimi-task.mjs --dir <项目目录> --card plan/T01-xx.md
// 返工：  node kimi-task.mjs --dir <项目目录> --session <会话编号> --prompt "问题和要求"
// 可选：  --model kimi-code/k3.1-pro  --thinking high  --timeout-min 120
//
// 退出码：0 正常结束；1 参数或接口错误；2 Kimi 中途失败；3 超时，已取消。

import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { existsSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const { values: opt } = parseArgs({
  options: {
    dir: { type: 'string' },
    card: { type: 'string' },
    prompt: { type: 'string' },
    session: { type: 'string' },
    model: { type: 'string', default: 'kimi-code/k3.1-pro' },
    thinking: { type: 'string', default: 'high' },
    'timeout-min': { type: 'string', default: '120' },
  },
});

const fail = (msg) => {
  console.error(`错误：${msg}`);
  process.exit(1);
};
if (!opt.dir || !existsSync(opt.dir)) fail('--dir 必须是存在的项目目录');
if (!opt.card && !opt.prompt) fail('需要 --card 或 --prompt');
const root = realpathSync(opt.dir);
if (opt.card && !existsSync(resolve(root, opt.card))) fail(`找不到任务卡 ${opt.card}`);

const brief = [
  opt.card && `执行 ${opt.card}，按卡内的范围、已定接口和验收标准完成，最后按卡末格式简短汇报。`,
  opt.prompt,
  '没有人在线回答问题：拿不准的自己选合理做法，并写进汇报的“偏差和疑问”。',
]
  .filter(Boolean)
  .join('\n');

const exe = join(homedir(), '.kimi-code', 'bin', process.platform === 'win32' ? 'kimi.exe' : 'kimi');
if (!existsSync(exe)) fail(`找不到 Kimi：${exe}`);
const server = spawn(exe, ['web', '--port', '0', '--json'], { cwd: root, stdio: ['ignore', 'pipe', 'ignore'] });
process.on('exit', () => server.kill());
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));

const ready = await new Promise((ok, no) => {
  const t = setTimeout(() => no(new Error('Kimi 本地服务 60 秒内没有启动')), 60000);
  createInterface({ input: server.stdout }).once('line', (l) => {
    clearTimeout(t);
    ok(JSON.parse(l));
  });
  server.once('exit', (c) => no(new Error(`Kimi 本地服务提前退出，代码 ${c}`)));
}).catch((e) => fail(e.message));

async function api(method, path, body) {
  const r = await fetch(`${ready.origin}/api/v1${path}`, {
    method,
    headers: { Authorization: `Bearer ${ready.token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json();
  if (j.code !== 0) throw new Error(`${method} ${path} → ${j.code} ${j.msg}`);
  return j.data;
}

let code = 0;
let sid = opt.session;
try {
  const models = (await api('GET', '/models')).items;
  const m = models.find((x) => [x.model, `${x.provider}/${x.model}`].includes(opt.model));
  if (!m) throw new Error(`没有模型 ${opt.model}，可用：${models.map((x) => x.model).join('、')}`);
  if (m.support_efforts?.length && !m.support_efforts.includes(opt.thinking))
    throw new Error(`${opt.model} 不支持强度 ${opt.thinking}，可用：${m.support_efforts.join('、')}`);

  const agent = { permission_mode: 'auto', model: opt.model, thinking: opt.thinking, plan_mode: false };
  if (sid) {
    await api('POST', `/sessions/${sid}/profile`, { agent_config: agent });
  } else {
    const ws = (await api('GET', '/workspaces')).items
      .filter((w) => existsSync(w.root) && realpathSync(w.root).toLowerCase() === root.toLowerCase())
      .sort((a, b) => (a.kind === 'managed' ? 0 : 1) - (b.kind === 'managed' ? 0 : 1))[0];
    const title = opt.card ? basename(opt.card, '.md') : opt.prompt.slice(0, 40);
    sid = (
      await api('POST', '/sessions', { ...(ws ? { workspace_id: ws.id } : { workspace_root: root }), title, agent_config: agent })
    ).id;
  }
  console.error(`会话 ${sid}，模型 ${opt.model}，强度 ${opt.thinking}`);
  await api('POST', `/sessions/${sid}/prompts`, {
    prompt_id: `pm-${Date.now()}`,
    content: [{ type: 'text', text: brief }],
  });

  const deadline = Date.now() + Number(opt['timeout-min']) * 60000;
  for (;;) {
    const w = await api('POST', `/sessions/${sid}:wait`, { timeout_ms: 30000 });
    for (const i of w.pending_interactions) {
      await api(
        'POST',
        `/sessions/${sid}/interactions/${i.interaction_id}`,
        i.kind === 'question' ? { kind: 'question', dismissed: true } : { kind: 'approval', decision: 'approved' },
      );
    }
    if (!w.pending_interactions.length && w.session.activity === 'idle') {
      if (w.session.last_turn_outcome !== 'completed') code = 2;
      console.error(`结束：${w.session.last_turn_outcome}`);
      break;
    }
    if (Date.now() > deadline) {
      await api('POST', `/sessions/${sid}:cancel`, { include_background: true });
      console.error('超时，已取消');
      code = 3;
      break;
    }
    // 后台任务还在跑时 :wait 会立刻返回，稍等再查。
    if (w.session.activity === 'background') await new Promise((r) => setTimeout(r, 5000));
  }

  const { turns } = await api('GET', `/sessions/${sid}/agents/main/turns?page_size=5`);
  const last = turns.at(-1);
  const text = (last?.items ?? []).filter((x) => x.type === 'assistant_message').at(-1)?.text ?? '（没有汇报）';
  console.log(`会话编号：${sid}\n\n${text}`);
  if (code) console.log(`\n最后一轮状态：${last?.outcome ?? '未知'}`);
} catch (e) {
  console.error(`错误：${e.message}${sid ? `（会话 ${sid}）` : ''}`);
  code = 1;
} finally {
  await api('POST', '/shutdown').catch(() => {});
}
process.exit(code);
