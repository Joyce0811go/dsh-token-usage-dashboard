// Token 用量面板 —— 宿主半边
// 用法：粘贴到 cordis_define 的 code.host 字段。
// 依赖：sessionQuery / skills 宿主服务（均随 DSH 提供）。

return {
  apply(ctx) {
    const sessionQuery = ctx.get('sessionQuery')

    function safeCount(value) {
      return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0
    }

    // 与产品自带 tokenUsage 投影同口径：同一 turn/step 后报替换先报（chunk 采样 -> 最终 assistant/message），不重复计数。
    function foldUsage(events) {
      const totals = { uncachedInput: 0, output: 0, cacheRead: 0, cacheWrite: 0, reasoning: 0 }
      let last = null
      let steps = 0
      let turns = 0
      let lastTurn = -1
      let lastActiveAt = 0
      for (const ev of events) {
        if (typeof ev.time === 'number' && ev.time > lastActiveAt) lastActiveAt = ev.time
        let turn
        let step
        let usage
        if (ev.type === 'assistant/chunk' && ev.data !== null && typeof ev.data === 'object'
          && ev.data.chunk !== null && typeof ev.data.chunk === 'object'
          && ev.data.chunk.type === 'usage'
          && ev.data.chunk.usage !== null && typeof ev.data.chunk.usage === 'object') {
          turn = ev.data.turn
          step = ev.data.step
          usage = ev.data.chunk.usage
        } else if (ev.type === 'assistant/message' && ev.data !== null && typeof ev.data === 'object'
          && ev.data.usage !== null && typeof ev.data.usage === 'object') {
          turn = ev.data.turn
          step = ev.data.step
          usage = ev.data.usage
        }
        if (usage !== undefined) {
          const buckets = {
            input: safeCount(usage.inputTokens),
            output: safeCount(usage.outputTokens),
            cacheRead: safeCount(usage.cacheReadTokens),
            cacheWrite: safeCount(usage.cacheWriteTokens),
            reasoning: safeCount(usage.reasoningTokens),
          }
          if (last !== null && last.turn === turn && last.step === step) {
            totals.uncachedInput += buckets.input - last.buckets.input
            totals.output += buckets.output - last.buckets.output
            totals.cacheRead += buckets.cacheRead - last.buckets.cacheRead
            totals.cacheWrite += buckets.cacheWrite - last.buckets.cacheWrite
            totals.reasoning += buckets.reasoning - last.buckets.reasoning
            last.buckets = buckets
          } else {
            totals.uncachedInput += buckets.input
            totals.output += buckets.output
            totals.cacheRead += buckets.cacheRead
            totals.cacheWrite += buckets.cacheWrite
            totals.reasoning += buckets.reasoning
            last = { turn, step, buckets }
          }
        }
        if (ev.type === 'step/end' && ev.data !== null && typeof ev.data === 'object' && typeof ev.data.turn === 'number') {
          steps += 1
          if (ev.data.turn !== lastTurn) {
            turns += 1
            lastTurn = ev.data.turn
          }
        }
      }
      const billedInput = totals.uncachedInput + totals.cacheRead + totals.cacheWrite
      return {
        uncachedInputTokens: totals.uncachedInput,
        cacheReadTokens: totals.cacheRead,
        cacheWriteTokens: totals.cacheWrite,
        inputTokens: billedInput,
        outputTokens: totals.output,
        reasoningTokens: totals.reasoning,
        totalTokens: billedInput + totals.output,
        steps,
        turns,
        lastActiveAt,
      }
    }

    async function computeUsage() {
      if (sessionQuery === undefined) throw new Error('sessionQuery 服务不可用')
      const records = await sessionQuery.listSessions()
      let titles = {}
      try {
        const titleResults = await sessionQuery.readTitleSnapshots(records.map((r) => r.header.id))
        for (const entry of titleResults) {
          if (entry.status === 'fulfilled' && entry.value !== undefined && entry.value.title !== undefined) {
            titles[entry.sessionId] = entry.value.title.title
          }
        }
      } catch (error) {
        console.error('读取会话标题失败', error)
      }
      const rows = await Promise.all(records.map(async (record) => {
        if (record === null || typeof record !== 'object' || record.header === null || typeof record.header !== 'object') return null
        const header = record.header
        try {
          const log = await sessionQuery.readSession(header.id)
          const usage = foldUsage(log.events)
          return {
            id: header.id,
            title: titles[header.id] ?? null,
            cwd: header.cwd ?? null,
            origin: header.origin ?? null,
            createdAt: header.createdAt,
            ...usage,
          }
        } catch (error) {
          return null
        }
      }))
      const sessions = rows.filter((row) => row !== null && row.totalTokens > 0)
      const totals = sessions.reduce((acc, row) => {
        acc.uncachedInputTokens += row.uncachedInputTokens
        acc.cacheReadTokens += row.cacheReadTokens
        acc.cacheWriteTokens += row.cacheWriteTokens
        acc.inputTokens += row.inputTokens
        acc.outputTokens += row.outputTokens
        acc.reasoningTokens += row.reasoningTokens
        acc.totalTokens += row.totalTokens
        acc.steps += row.steps
        acc.sessions += 1
        return acc
      }, { uncachedInputTokens: 0, cacheReadTokens: 0, cacheWriteTokens: 0, inputTokens: 0, outputTokens: 0, reasoningTokens: 0, totalTokens: 0, steps: 0, sessions: 0 })
      sessions.sort((a, b) => b.totalTokens - a.totalTokens)
      return { generatedAt: Date.now(), totals, sessions }
    }

    let cache = null
    let cacheAt = 0
    async function computeUsageCached() {
      const now = Date.now()
      if (cache !== null && now - cacheAt < 3000) return cache
      const result = await computeUsage()
      cache = result
      cacheAt = Date.now()
      return result
    }

    ctx.effect(() => harness.handle('token-dashboard/usage', async () => computeUsageCached()))

    // 注意：output.schema 对 type:'object' 必须显式声明 additionalProperties，
    // 否则 defineTool 的 ValueSchemaSpec 编译会拒绝（"must be explicitly true or false"）。
    ctx.effect(() => harness.registerTool(ctx, harness.defineTool({
      name: 'token_usage_dashboard',
      description: '查询整个 DeepSeek Harness 的 Token 消耗统计：全局总计与每个会话的输入/输出/缓存/推理 token 用量。当用户询问 token 用量、消耗、统计相关问题时使用。',
      parameters: {},
      output: {
        schema: { type: 'object', additionalProperties: true },
        render(args, value) {
          const t = value.totals
          const lines = [
            `Token 总消耗 ${t.totalTokens.toLocaleString()}（输入 ${t.inputTokens.toLocaleString()} / 输出 ${t.outputTokens.toLocaleString()}）`,
            `其中未命中输入 ${t.uncachedInputTokens.toLocaleString()} · 缓存读 ${t.cacheReadTokens.toLocaleString()} · 缓存写 ${t.cacheWriteTokens.toLocaleString()} · 推理 ${t.reasoningTokens.toLocaleString()}`,
            `统计 ${t.sessions} 个会话、${t.steps} 步`,
          ]
          const top = value.sessions.slice(0, 5)
          if (top.length > 0) {
            lines.push('', '消耗最高的会话：')
            for (const s of top) {
              lines.push(`- ${s.title || s.id}：${s.totalTokens.toLocaleString()} tok（输入 ${s.inputTokens.toLocaleString()} / 输出 ${s.outputTokens.toLocaleString()}）`)
            }
          }
          return [{ type: 'text', text: lines.join('\n') }]
        },
      },
      async execute() {
        return computeUsageCached()
      },
    })))

    // 运行时注册 dashboard skill（与 $DSH_HOME/skills/ 里的持久化文件同名不同层，不冲突）。
    const skills = ctx.get('skills')
    if (skills !== undefined) {
      ctx.effect(() => {
        try {
          return skills.register({
            name: 'dashboard',
            description: '查看 Token 消耗：打开前端设置中的「Token 用量」面板，或调用 token_usage_dashboard 工具查询并汇总。',
            whenToUse: '用户询问 token 用量、消耗、计费、缓存命中、各会话 token 统计，或需要查看用量面板时。',
            source: 'runtime',
            content: [
              '# Token 用量（dashboard）',
              '',
              '本 skill 配套「Token 用量面板」插件使用，与插件同生命周期。',
              '',
              '## 前端面板',
              '- 位置：网页左下角「设置」→「Token 用量」页。',
              '- 内容：全局总计（总消耗 / 输入 / 输出 / 缓存命中率 / 会话数）与按消耗排序的会话列表（输入、输出、缓存命中、最近活跃）。',
              '- 刷新：页面每 10 秒自动刷新，也可点击「刷新」按钮；左下角侧栏还有一枚总消耗徽标。',
              '',
              '## 查询工具',
              '- 调用工具 `token_usage_dashboard`（无参数）可获取实时数据并直接为用户汇总。',
              '',
              '## 口径说明',
              '- `uncachedInputTokens`：未命中缓存的输入；`cacheReadTokens` / `cacheWriteTokens`：提示侧缓存读/写。账单输入 = 三者之和。',
              '- `outputTokens`：输出 token，已包含 `reasoningTokens`（推理）部分，汇总时不要重复相加。',
              '- 数据来自会话日志中每次模型调用的 `assistant/message`（或 `assistant/chunk` 的 usage 采样）事件，是 provider 上报的真实用量。',
              '',
              '## 故障排查',
              '- 若工具不可用或面板报错，说明插件未运行（进程重启后动态插件会消失），需要重新运行该插件。',
            ].join('\n'),
          })
        } catch (error) {
          console.error('注册 dashboard skill 失败', error)
          return () => {}
        }
      })
    }
  },
}
