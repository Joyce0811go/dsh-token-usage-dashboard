// Token 用量面板 —— 浏览器半边
// 用法：粘贴到 cordis_define 的 code.client 字段。
// 依赖：slots / timer 客户端服务；通过 host.call 调宿主半边。

return {
  inject: ['timer', 'slots'],
  apply(ctx) {
    const h = React.createElement
    const css = [
      '.td-root{display:flex;flex-direction:column;gap:18px;padding:18px 8px 12px;box-sizing:border-box}',
      '.td-head{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}',
      '.td-title{margin:0;font-size:16px;font-weight:600;line-height:22px;color:var(--dsw-alias-label-primary)}',
      '.td-meta{margin-top:4px;font-size:12px;line-height:16px;color:var(--dsw-alias-label-secondary)}',
      '.td-btn{flex:none;background:transparent;border:1px solid var(--dsw-alias-border-l2);border-radius:8px;padding:5px 14px;font-size:12px;color:var(--dsw-alias-label-primary);cursor:pointer;transition:border-color .15s ease,color .15s ease}',
      '.td-btn:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-brand-primary)}',
      '.td-cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}',
      '.td-card{background:var(--dsw-alias-bg-layer-1);border:1px solid var(--dsw-alias-border-l1);border-radius:12px;padding:14px 16px;min-width:0}',
      '.td-card-value{font-size:22px;font-weight:650;line-height:28px;color:var(--dsw-alias-label-primary);font-variant-numeric:tabular-nums}',
      '.td-card-label{margin-top:6px;font-size:12px;color:var(--dsw-alias-label-secondary)}',
      '.td-card-hint{margin-top:2px;font-size:11px;line-height:15px;color:var(--dsw-alias-label-secondary);opacity:.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
      '.td-sec{margin-top:2px;font-size:13px;font-weight:600;color:var(--dsw-alias-label-primary)}',
      '.td-table{width:100%;border-collapse:collapse;font-size:13px;line-height:18px}',
      '.td-table th{text-align:left;font-weight:500;color:var(--dsw-alias-label-secondary);padding:6px 10px;border-bottom:1px solid var(--dsw-alias-border-l1);white-space:nowrap}',
      '.td-table td{padding:8px 10px;border-bottom:1px solid var(--dsw-alias-border-l1);color:var(--dsw-alias-label-primary);white-space:nowrap}',
      '.td-session-name{font-weight:500;color:var(--dsw-alias-label-primary);overflow:hidden;text-overflow:ellipsis;max-width:300px}',
      '.td-sub{font-size:11px;line-height:14px;color:var(--dsw-alias-label-secondary);overflow:hidden;text-overflow:ellipsis;max-width:300px}',
      '.td-empty{padding:28px 12px;text-align:center;font-size:13px;color:var(--dsw-alias-label-secondary)}',
      '.td-error{font-size:13px;color:var(--dsw-alias-state-error-primary)}',
      '.tdb-pill{display:inline-flex;align-items:center;gap:6px;background:transparent;border:1px solid var(--dsw-alias-border-l1);border-radius:999px;padding:3px 10px;font-size:11px;line-height:14px;color:var(--dsw-alias-label-secondary);cursor:pointer;transition:border-color .15s ease,color .15s ease}',
      '.tdb-pill:hover{border-color:var(--dsw-alias-brand-primary);color:var(--dsw-alias-label-primary)}',
      '.tdb-dot{width:6px;height:6px;border-radius:50%;background:var(--dsw-alias-state-success-primary)}',
    ].join('\n')
    ctx.effect(() => styles.insert(css))

    function formatTokens(n) {
      const scaled = (v) => (v >= 100 ? String(Math.round(v)) : String(Math.round(v * 10) / 10))
      if (n < 1000) return String(n)
      if (n < 1000000) return `${scaled(n / 1000)}K`
      return `${scaled(n / 1000000)}M`
    }

    function formatTime(ms) {
      if (typeof ms !== 'number' || ms <= 0) return '—'
      const d = new Date(ms)
      const pad = (v) => String(v).padStart(2, '0')
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
    }

    function errorText(err) {
      if (err !== null && typeof err === 'object' && typeof err.message === 'string') return err.message
      return String(err)
    }

    function useUsage(intervalMs) {
      const [state, setState] = React.useState({ status: 'loading', data: null, error: null })
      const refresh = React.useCallback(() => {
        setState((prev) => ({ ...prev, status: prev.data === null ? 'loading' : 'refreshing' }))
        host.call('token-dashboard/usage', {}).then(
          (res) => setState({ status: 'ready', data: res, error: null }),
          (err) => {
            const message = errorText(err)
            setState((prev) => prev.data === null
              ? { status: 'error', data: null, error: message }
              : { ...prev, status: 'ready', error: message })
          },
        )
      }, [])
      React.useEffect(() => {
        refresh()
        return ctx.interval(refresh, intervalMs)
      }, [refresh, intervalMs])
      return [state, refresh]
    }

    function Dashboard() {
      const [state, refresh] = useUsage(10000)
      const data = state.data
      if (data === null) {
        return h('div', { className: 'td-root' },
          h('div', { className: 'td-title' }, 'Token 用量'),
          h('div', { className: 'td-meta' }, state.status === 'error' ? `加载失败：${state.error}` : '加载中…'),
        )
      }
      const t = data.totals
      const cachePct = t.inputTokens > 0 ? Math.round(t.cacheReadTokens / t.inputTokens * 100) : null
      const cards = [
        { label: '总消耗', value: formatTokens(t.totalTokens), hint: `${t.totalTokens.toLocaleString()} tok` },
        { label: '输入（账单）', value: formatTokens(t.inputTokens), hint: `未命中 ${formatTokens(t.uncachedInputTokens)} · 缓存读 ${formatTokens(t.cacheReadTokens)} · 缓存写 ${formatTokens(t.cacheWriteTokens)}` },
        { label: '输出', value: formatTokens(t.outputTokens), hint: `含推理 ${formatTokens(t.reasoningTokens)}` },
        { label: '缓存命中率', value: cachePct === null ? '—' : `${cachePct}%`, hint: `读 ${formatTokens(t.cacheReadTokens)} / 输入 ${formatTokens(t.inputTokens)}` },
        { label: '会话', value: String(t.sessions), hint: `共 ${t.steps} 步` },
      ]
      const header = h('div', { className: 'td-head' },
        h('div', null,
          h('div', { className: 'td-title' }, 'Token 用量'),
          h('div', { className: 'td-meta' }, state.status === 'refreshing' ? '刷新中…' : `更新于 ${formatTime(data.generatedAt)} · 每 10 秒自动刷新`),
        ),
        h('button', { className: 'td-btn', onClick: refresh }, '刷新'),
      )
      const cardNodes = cards.map((card) =>
        h('div', { className: 'td-card', key: card.label },
          h('div', { className: 'td-card-value' }, card.value),
          h('div', { className: 'td-card-label' }, card.label),
          h('div', { className: 'td-card-hint' }, card.hint),
        ),
      )
      let table
      if (data.sessions.length === 0) {
        table = h('div', { className: 'td-empty' }, '还没有产生 Token 消耗记录')
      } else {
        const th = (content, right) => h('th', right ? { style: { textAlign: 'right' } } : null, content)
        table = h('table', { className: 'td-table' },
          h('thead', null, h('tr', null,
            th('会话'), th('输入', true), th('输出', true), th('总计', true), th('缓存', true), th('最近活跃'),
          )),
          h('tbody', null, data.sessions.map((row) => {
            const rowCachePct = row.inputTokens > 0 ? Math.round(row.cacheReadTokens / row.inputTokens * 100) : null
            const title = row.title || (row.cwd ? String(row.cwd).split(/[\\/]/).pop() : null) || row.id
            return h('tr', { key: row.id },
              h('td', null,
                h('div', { className: 'td-session-name' }, title),
                h('div', { className: 'td-sub' }, `${row.origin === 'subagent' ? '子代理 · ' : ''}${row.id}`),
              ),
              h('td', { style: { textAlign: 'right' } }, formatTokens(row.inputTokens)),
              h('td', { style: { textAlign: 'right' } }, formatTokens(row.outputTokens)),
              h('td', { style: { textAlign: 'right' } }, h('strong', null, formatTokens(row.totalTokens))),
              h('td', { style: { textAlign: 'right' } }, rowCachePct === null ? '—' : `${rowCachePct}%`),
              h('td', null, h('span', { className: 'td-sub' }, formatTime(row.lastActiveAt))),
            )
          })),
        )
      }
      return h('div', { className: 'td-root' },
        header,
        h('div', { className: 'td-cards' }, cardNodes),
        h('div', { className: 'td-sec' }, '按会话'),
        table,
      )
    }

    function TokenBadge() {
      const [state, refresh] = useUsage(30000)
      const data = state.data
      if (data === null) return null
      const t = data.totals
      return h('button', {
        className: 'tdb-pill',
        title: `Token 总消耗 ${t.totalTokens.toLocaleString()}（输入 ${t.inputTokens.toLocaleString()} / 输出 ${t.outputTokens.toLocaleString()}）· 点击刷新`,
        onClick: refresh,
      }, h('span', { className: 'tdb-dot' }), `${formatTokens(t.totalTokens)} tok`)
    }

    ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register(
      { name: 'settings.section', id: 'token-dashboard', order: 9, label: 'Token 用量' },
      Dashboard,
    )))
    ctx.effect(() => ctx.slots.inject('sidebar.footer.action', () => ctx.slots.register(
      { name: 'sidebar.footer.action', id: 'token-dashboard-badge', order: 0, label: 'Token 用量' },
      TokenBadge,
    )))
  },
}
