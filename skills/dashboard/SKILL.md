---
name: dashboard
description: 查看 Token 消耗：打开前端设置中的「Token 用量」面板，或调用 token_usage_dashboard 工具查询并汇总。
whenToUse: 用户询问 token 用量、消耗、计费、缓存命中、各会话 token 统计，或需要查看用量面板时。
---

# Token 用量（dashboard）

本 skill 配套「Token 用量面板」插件使用。它以文件形式持久存在于 `$DSH_HOME/skills/dashboard/SKILL.md`（`$DSH_HOME` 默认为 `~/.dsh`），但面板 UI 与查询工具由插件提供：插件未运行时（例如 DSH 进程重启后动态插件消失），需要先重新运行该插件。

## 前端面板

- 位置：网页左下角「设置」→「Token 用量」页。
- 内容：全局总计（总消耗 / 输入 / 输出 / 缓存命中率 / 会话数）与按消耗排序的会话列表（输入、输出、缓存命中、最近活跃）。
- 刷新：页面每 10 秒自动刷新，也可点击「刷新」按钮；左下角侧栏还有一枚总消耗徽标（30 秒刷新，点击可手动刷新）。

## 查询工具

- 调用工具 `token_usage_dashboard`（无参数）可获取实时数据并直接为用户汇总。返回结构：
  - `totals`：全局汇总（uncachedInputTokens / cacheReadTokens / cacheWriteTokens / inputTokens / outputTokens / reasoningTokens / totalTokens / steps / sessions）。
  - `sessions`：按 totalTokens 降序的会话列表（id / title / cwd / origin / 各 token 字段 / steps / turns / lastActiveAt）。

## 口径说明

- `uncachedInputTokens`：未命中缓存的输入；`cacheReadTokens` / `cacheWriteTokens`：提示侧缓存读/写。账单输入 = 三者之和。
- `outputTokens`：输出 token，已包含 `reasoningTokens`（推理）部分，汇总时不要重复相加。
- 数据来自会话日志中每次模型调用的 `assistant/message`（或 `assistant/chunk` 的 usage 采样）事件，是 provider 上报的真实用量；同一 turn/step 后报替换先报，不重复计数。

## 故障排查

- 若工具不可用或面板报错：先确认插件已运行（本会话的 cordis 运行卡显示 running）；进程重启后需重新运行该插件。
- 若「设置」中没有「Token 用量」页：插件客户端尚未激活（检查浏览器端激活状态）。
