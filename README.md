# Token 用量面板（Token Usage Dashboard）for DeepSeek Harness

在 DeepSeek Harness 网页端实时监控整个部署的 token 消耗：**设置页看板 + 侧栏徽标 + 模型工具 + skill**。

- **设置页「Token 用量」**：全局总消耗 / 输入（未命中、缓存读、缓存写拆分）/ 输出（含推理）/ 缓存命中率 / 会话数，以及按消耗排序的会话明细表（每 10 秒自动刷新）
- **左下角侧栏徽标**：实时总消耗，点击立即刷新（30 秒自动刷新）
- **`token_usage_dashboard` 模型工具**：直接问代理"我 token 用了多少"，它会调用工具拿到真实数据汇总
- **`dashboard` skill**：持久化后所有会话可见，指导代理如何查询与解读

本仓库提供的是**动态插件（recipe）**形式：无需改动 DeepSeek Harness 源码，在任意会话里粘贴代码即可运行。

## 前置条件

- DeepSeek Harness（web GUI 部署），与本仓库验证的版本接近
- 以下能力需存在：`sessionQuery` 服务、`skills` 服务、`settings.section` 槽位、`sidebar.footer.action` 槽位、`--dsw-alias-*` 主题 token
- 版本差异可能导致 API 不兼容，遇到报错按提示修正即可

## 安装（约 2 分钟）

1. 在一个 DSH 会话里让代理执行 `cordis_define`（或手动粘贴）：
   - `plugin.kind: "new"`，`idPrefix: "tokn"`
   - `name: "Token 用量面板"`
   - `code.host` = [`plugin-host.js`](plugin-host.js) 的完整内容
   - `code.client` = [`plugin-client.js`](plugin-client.js) 的完整内容
2. 执行 `cordis_run` 激活（首次运行需在网页端点击授权）。
3. 打开网页左下角「设置」→「Token 用量」查看面板；左下角侧栏出现总消耗徽标。
4. （可选，推荐）把 [`skills/dashboard/SKILL.md`](skills/dashboard/SKILL.md) 存到你的 `$DSH_HOME/skills/dashboard/SKILL.md`（`$DSH_HOME` 默认为 `~/.dsh`），skill 即持久化、重启后仍在。

## 使用

- 面板：左下角「设置」→「Token 用量」；侧栏徽标实时显示总量（点击刷新）
- 对话：直接问"我 token 用了多少？"/"这个会话消耗了多少 token？"，代理会调用 `token_usage_dashboard` 工具汇总

## 数据口径

- `uncachedInputTokens`：未命中缓存的输入；`cacheReadTokens` / `cacheWriteTokens`：提示侧缓存读/写。**账单输入 = 三者之和**。
- `outputTokens`：输出 token，**已包含** `reasoningTokens`（推理），汇总时不要重复相加。
- 数据来自会话日志中每次模型调用的 `assistant/message`（或 `assistant/chunk` 的 usage 采样）事件，是 provider 上报的真实用量；同一 turn/step 后报替换先报，不重复计数。
- 各部署只统计**自己本地**的会话日志，不会上传任何数据。

## 已知限制

- **动态插件生命周期**：重启 DSH 进程后插件消失，需在一个会话里重新 `cordis_define` + `cordis_run`（几分钟）。skill 文件（`$DSH_HOME/skills/`）不受影响、永久存在。
- **常见坑**：`output.schema` 对 `type: 'object'` 必须显式写 `additionalProperties: true`（或直接用 `type: 'json'`），否则 `defineTool` 校验会拒绝注册工具。
- 不含费用（货币）估算：定价与提供商/部署相关，刻意不纳入。

## 兼容性

针对 DeepSeek Harness `0.1.0-rc` 系列（2025 年末构建）验证。不同版本请先在小会话里试跑一次。

## License

[MIT](LICENSE)

## 致谢

由 DeepSeek Harness 用户社区成员Jingyi Qin制作；数据与 UI 均复用 Harness 自身提供的服务、槽位与主题 token，无任何外部依赖。
