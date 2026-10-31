// Online Judge 查询组件。
// 文章里只需要写：<div class="oj-box">Lab1 - DataLab</div>
// 首次加载时脚本会把占位内容替换成完整组件，并加上 .loaded。
// 后端约定返回 HTML 片段（不含 CSS）：
// { score: "<div>...</div>", tests: ["<div>...</div>", ...] }
// 同时兼容 [scoreHTML, ...testHTML]、{ data: ... }、{ summary: ... } 和纯 HTML 字符串。

document.addEventListener('DOMContentLoaded', () => {
  // 本地预览：在文章 URL 后加 ?mock=1，会自动展示下面的 Mock 数据。
  const USE_MOCK = new URLSearchParams(window.location.search).has('mock')
  const MOCK_RESULT = {
    score: '<span class="oj-partial">Partial</span> · 70/70 pts · 5/7 passed',
    best_score: '<span>70</span><small> / 70</small>',
    tests: [
      '<div class="test-name">test_basic</div><div class="test-meta"><span class="oj-accepted">Accepted</span> · 10 pts · 50 ms</div>',
      '<div class="test-name">test_single</div><div class="test-meta"><span class="oj-accepted">Accepted</span> · 10 pts · 32 ms</div>',
      '<div class="test-name">test_wall</div><div class="test-meta"><span class="oj-accepted">Accepted</span> · 15 pts · 78 ms</div>',
      '<div class="test-name">test_dead_end</div><div class="test-meta"><span class="oj-accepted">Accepted</span> · 15 pts · 61 ms</div>',
      '<div class="test-name">test_cycle</div><div class="test-meta"><span class="oj-accepted">Accepted</span> · 20 pts · 94 ms</div>',
      '<div class="test-name">test_large</div><div class="test-meta"><span class="oj-wrong">Wrong Answer</span> · 0 pts · 1203 ms</div><div class="test-detail">expected 42<br>got 0</div>',
      '<div class="test-name">test_max</div><div class="test-meta"><span class="oj-time-limit">Time Limit</span> · 0 pts · 2000 ms</div><div class="test-detail">limit 2000 ms</div>'
    ]
  }

  function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, (char) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    })[char])
  }

  function toHTML(value) {
    if (value == null) return ''
    if (typeof value === 'string') return value
    if (typeof value === 'number') return String(value)
    if (Array.isArray(value)) return value.map(toHTML).join('')
    if (typeof value === 'object') {
      return toHTML(value.html ?? value.content ?? value.result ?? value.output ?? value.message ?? value.text ?? '')
    }
    return ''
  }

  function renderResult(elements, payload) {
    const { resultEl, scoreEl, bestEl, testsEl } = elements
    const data = payload && !Array.isArray(payload) && payload.data ? payload.data : payload
    let score = ''
    let best = ''
    let tests = []

    if (typeof data === 'string') {
      tests = [data]
    } else if (Array.isArray(data)) {
      score = toHTML(data[0])
      tests = data.slice(1).map(toHTML)
    } else if (data && typeof data === 'object') {
      score = toHTML(data.score ?? data.summary ?? data.total ?? data.grade)
      best = toHTML(data.best_score ?? data.bestScore ?? data.highest_score ?? data.highestScore).trim()
      const list = data.tests ?? data.subtests ?? data.results ?? data.details ?? data.messages ?? []
      tests = (Array.isArray(list) ? list : [list]).map(toHTML)
    }

    scoreEl.innerHTML = score
    bestEl.innerHTML = best
    testsEl.replaceChildren()

    tests.filter(Boolean).forEach((html) => {
      const item = document.createElement('div')
      item.className = 'oj-test'
      item.innerHTML = html
      testsEl.appendChild(item)
    })

    resultEl.hidden = !score && !best && !testsEl.childElementCount
  }

  async function fetchResult(token, stuid, apiUrl) {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 350))
      return MOCK_RESULT
    }

    const url = new URL(apiUrl, window.location.href)
    url.searchParams.set('student_id', stuid)
    url.searchParams.set('access_token', token)

    const res = await fetch(url.toString(), {
      headers: { Accept: 'application/json' },
      cache: 'no-store'
    })

    if (!res.ok) {
      let message = 'HTTP ' + res.status
      try {
        const errorBody = await res.json()
        if (errorBody && typeof errorBody.error === 'string' && errorBody.error.trim()) {
          message = errorBody.error.trim()
        }
      } catch {
        // 忽略非 JSON 错误响应
      }
      throw new Error(message)
    }

    const text = await res.text()
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  }

  function initBox(box) {
    if (box.dataset.ojReady === '1') return
    box.dataset.ojReady = '1'

    // 支持最小写法 <div class="oj-box">Lab1 - DataLab</div>，也兼容已经写好完整结构的旧文章。
    if (!box.querySelector('.oj-row')) {
      const title = (box.dataset.title || box.textContent || '').trim() || 'Online Judge'
      box.innerHTML = [
        '<div class="oj-row">',
        `  <span class="oj-title"><b>${escapeHTML(title)}</b></span>`,
        '  <input id="token" type="text" placeholder="Token">',
        '  <input id="stuid" type="text" placeholder="Student ID">',
        '</div>',
        '<div class="oj-desc"><p id="hint">未登录</p></div>',
        '<div class="oj-result" id="oj-result" aria-live="polite" hidden>',
        '  <div class="oj-score" id="oj-score"></div>',
        '  <div class="oj-best" id="oj-best"></div>',
        '  <div class="oj-tests" id="oj-tests"></div>',
        '</div>'
      ].join('')
    }

    box.classList.add('loaded')

    const tokenEl = box.querySelector('#token')
    const stuidEl = box.querySelector('#stuid')
    const hintEl = box.querySelector('#hint')
    const descEl = hintEl ? hintEl.closest('.oj-desc') : null
    const resultEl = box.querySelector('#oj-result')
    const scoreEl = box.querySelector('#oj-score')
    let bestEl = box.querySelector('#oj-best')
    const testsEl = box.querySelector('#oj-tests')

    // 兼容没有 #oj-best 的旧版完整结构。
    if (!bestEl && resultEl && scoreEl) {
      bestEl = document.createElement('div')
      bestEl.id = 'oj-best'
      bestEl.className = 'oj-best'
      scoreEl.insertAdjacentElement('afterend', bestEl)
    }

    if (!tokenEl || !stuidEl || !hintEl || !descEl || !resultEl || !scoreEl || !bestEl || !testsEl) return

    const elements = { resultEl, scoreEl, bestEl, testsEl }
    const apiUrl = (box.dataset.api || '/api/oj/submission').trim() || '/api/oj/submission'
    let timer = null
    let lastKey = ''
    let queryId = 0

    function setHint(text) {
      hintEl.textContent = text
      descEl.hidden = !text
    }

    function onInput() {
      clearTimeout(timer)
      const token = tokenEl.value.trim()
      const stuid = stuidEl.value.trim()

      if (!token || !stuid) {
        setHint('未登录')
        resultEl.hidden = true
        scoreEl.replaceChildren()
        bestEl.replaceChildren()
        testsEl.replaceChildren()
        lastKey = ''
        queryId++
        return
      }

      const key = token + '|' + stuid
      if (key === lastKey && !resultEl.hidden) return

      timer = setTimeout(() => {
        lastKey = key
        query(token, stuid)
      }, 400)
    }

    async function query(token, stuid) {
      const id = ++queryId
      setHint(USE_MOCK ? '正在查询（Mock 数据）…' : '正在查询…')
      resultEl.hidden = true

      try {
        const data = await fetchResult(token, stuid, apiUrl)
        if (id !== queryId) return

        renderResult(elements, data)
        if (resultEl.hidden) {
          setHint('没有返回评测结果。')
        } else {
          setHint('')
        }
      } catch (e) {
        if (id !== queryId) return
        setHint('查询失败：' + e.message)
        resultEl.hidden = true
      }
    }

    tokenEl.addEventListener('input', onInput)
    stuidEl.addEventListener('input', onInput)

    if (USE_MOCK) {
      query('mock-token', 'mock-student')
    }
  }

  document.querySelectorAll('.oj-box').forEach(initBox)
})
