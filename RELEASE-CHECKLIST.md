# Release package for Token 用量面板 (Route A)

Standalone GitHub repo for the dynamic-plugin recipe of the DeepSeek Harness
token usage dashboard. No harness source changes required.

```
token-usage-dashboard-release/
├── README.md              # 项目首页：说明 / 安装 / 使用 / 已知限制 / 兼容性
├── LICENSE                # MIT（发布前把版权行改成你的名字）
├── plugin-host.js         # 粘贴到 cordis_define 的 code.host
├── plugin-client.js       # 粘贴到 cordis_define 的 code.client
└── skills/dashboard/SKILL.md  # 持久化 skill（存到对方 $DSH_HOME/skills/dashboard/）
```

## 发布前 checklist

- [ ] 把 `LICENSE` 第 3 行的 `[your name / handle]` 改成你的名字/代号
- [ ] 在 GitHub 新建仓库后，把这个目录内容推上去
- [ ] （可选）给仓库加 `install`/`usage` 截图，README 更有说服力
- [ ] （可选）在 README 的"兼容性"里注明你验证的 Harness 版本号

## 安全提醒

- 只发布本目录内容；**不要**把本机 `$DSH_HOME`（含 `.credentials.yaml`、会话日志）任何内容带进仓库。
- 插件源码与 skill 不含任何密钥，可放心发布。
