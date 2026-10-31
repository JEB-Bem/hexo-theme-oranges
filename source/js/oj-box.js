// Online Judge 查询组件。
// 后端约定返回 HTML 片段（不含 CSS）：
// { score: "<div>...</div>", tests: ["<div>...</div>", ...] }
// 同时兼容 [scoreHTML, ...testHTML]、{ data: ... } 和纯 HTML 字符串。

document.addEventListener('DOMContentLoaded', () => {
  const box = document.querySelector('.oj-box')
  if (!box) return

  const tokenEl = box.querySelector('#token')
  const stuidEl = box.querySelector('#stuid')
  const hintEl = box.querySelector('#hint')
  const descEl = hintEl ? hintEl.closest('.oj-desc') : null
  const resultEl = box.querySelector('#oj-result')
  const scoreEl = box.querySelector('#oj-score')
  const testsEl = box.querySelector('#oj-tests')

  if (!tokenEl || !stuidEl || !hintEl || !descEl || !resultEl || !scoreEl || !testsEl) return

  function setHint(text) {
    hintEl.textContent = text
    descEl.hidden = !text
  }

  // 本地预览：在文章 URL 后加 ?mock=1，会自动展示下面的 Mock 数据。
  const USE_MOCK = new URLSearchParams(window.location.search).has('mock')
  const MOCK_RESULT = {
    score: '<span class="oj-partial">Partial</span> · 70/70 pts · 5/7 passed',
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

  let timer = null
  let lastKey = ''
  let queryId = 0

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

  function renderResult(payload) {
    const data = payload && !Array.isArray(payload) && payload.data ? payload.data : payload
    let score = ''
    let tests = []

    if (typeof data === 'string') {
      tests = [data]
    } else if (Array.isArray(data)) {
      score = toHTML(data[0])
      tests = data.slice(1).map(toHTML)
    } else if (data && typeof data === 'object') {
      score = toHTML(data.score ?? data.summary ?? data.total ?? data.grade)
      const list = data.tests ?? data.subtests ?? data.results ?? data.details ?? data.messages ?? []
      tests = (Array.isArray(list) ? list : [list]).map(toHTML)
    }

    scoreEl.innerHTML = score
    testsEl.replaceChildren()

    tests.filter(Boolean).forEach((html) => {
      const item = document.createElement('div')
      item.className = 'oj-test'
      item.innerHTML = html
      testsEl.appendChild(item)
    })

    resultEl.hidden = !score && !testsEl.childElementCount
  }

  async function fetchResult(token, stuid) {
    if (USE_MOCK) {
      await new Promise((resolve) => setTimeout(resolve, 350))
      return MOCK_RESULT
    }

    const res = await fetch(`https://okpy.org/api/v3/submission?student_id=${encodeURIComponent(stuid)}&access_token=${encodeURIComponent(token)}`)
    if (!res.ok) throw new Error('HTTP ' + res.status)

    const text = await res.text()
    try {
      return JSON.parse(text)
    } catch {
      return text
    }
  }

  async function query(token, stuid) {
    const id = ++queryId
    setHint(USE_MOCK ? '正在查询（Mock 数据）…' : '正在查询…')
    resultEl.hidden = true

    try {
      const data = await fetchResult(token, stuid)
      if (id !== queryId) return

      renderResult(data)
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

  function onInput() {
    clearTimeout(timer)
    const token = tokenEl.value.trim()
    const stuid = stuidEl.value.trim()

    if (!token || !stuid) {
      setHint('请输入 Token 和 Student ID 登录。')
      resultEl.hidden = true
      scoreEl.replaceChildren()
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

  tokenEl.addEventListener('input', onInput)
  stuidEl.addEventListener('input', onInput)

  if (USE_MOCK) {
    query('mock-token', 'mock-student')
  }
})
