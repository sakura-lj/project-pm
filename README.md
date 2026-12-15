# project-pm

[English](README.en.md)

一个很轻的 Claude Code skill：**Claude 当 PM，Codex 和 Kimi 当执行者。**

你只负责定目标、讨论需求、拍板、上机实测和最终验收。Claude 负责理清需求、写规格、定接口、拆任务、做小改动和验收；固件、协议、算法等大批量代码交给 Codex，界面和前端交给 Kimi。

> 早期版本，还在实际项目里打磨，流程可能会调整。这是作者自己在用的流程，分支和推送规则、模型和强度的选择都是按作者的环境定的，自己用之前按需修改。

## 为什么这样分工

- **省 Claude 额度**：大量编码由 Codex 和 Kimi 完成。
- **不污染上下文**：Codex 和 Kimi 在后台运行，只交回简短汇报；Claude 不逐行读它们的代码，而是分层验收：看汇报并抽查测试，再看改了哪些文件，只读关键部分，重要任务在独立上下文里再审查一次。
- **设计质量由 Claude 把关**：先定接口和骨架，执行者在接口内写实现，接口就是验收边界。
- **考虑硬件开发**：只跑不连设备的离线测试，连接设备、烧录、高压和运动都由你亲自操作；仿真结果不能当实测结果。

整个 skill 是几个 Markdown 文件，加一个派活给 Kimi 用的 Node 脚本，没有 hook。

## 需要先装好

1. [Claude Code](https://code.claude.com)（命令行或桌面端 Code 标签页）
2. Codex CLI：`npm install -g @openai/codex`，然后 `codex login`
3. 可选：Kimi Code，派界面任务时用。脚本默认在 `~/.kimi-code/bin` 里找它，需要 Node.js 18 或更高版本。
4. 可选：OpenAI 官方的 Codex 插件，用 `/codex:setup` 检查 Codex CLI 是否就绪。在 Claude Code 里运行：
   ```
   /plugin marketplace add openai/codex-plugin-cc
   /plugin install codex@openai-codex
   ```

## 安装

把仓库克隆到 Claude Code 的个人 skill 目录：

```bash
# macOS / Linux
git clone https://github.com/sakura-lj/project-pm ~/.claude/skills/project-pm

# Windows PowerShell
git clone https://github.com/sakura-lj/project-pm "$HOME\.claude\skills\project-pm"
```

更新：

```bash
cd ~/.claude/skills/project-pm && git pull
```

## 使用

在项目文件夹里打开 Claude Code，输入：

```
/project-pm 我想做……
```

这套流程只在你输入这条命令时启用，平时的普通对话不受影响。

## 流程

0. **接手已有项目**（第一次时）：Claude 只读摸底，写出 SPEC，建好 git 基线，清理过期文档，都经你确认。
1. **理清需求**：Claude 采访你，写出 `plan/SPEC.md`（目标、完成标准、约束、不做什么），你确认一次。
2. **定接口、拆任务**：Claude 定下关键接口，小活自己做，大活写成任务卡 `plan/Txx-短名.md`。
3. **派活**：Codex 用 `codex exec`、Kimi 用自带的脚本在后台执行，只交回简短汇报。
4. **验收**：汇报和抽查测试 → 改动文件清单 → 关键部分 → 重要任务再审查一次（高风险的让 Codex 审，其他的交给审查子代理）。不通过就接着原来的会话返工，同一种做法最多两次。通过后在 `dev` 分支上提交。
5. **汇报和结项**：每个阶段简短汇报；所有完成标准都有证据后，请你确认结项。

项目状态都在仓库的 `plan/` 目录里，随代码一起提交。新会话读 `plan/SPEC.md` 就能接着做。

## 文件

```
SKILL.md              协作流程本身
reviewer.md           审查子代理的指令
migrate-legacy.md     接手已有项目的步骤
scripts/kimi-task.mjs 通过 Kimi 的本地接口派任务卡，只输出会话编号和汇报
```

## 许可

MIT
