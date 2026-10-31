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
  const resultEl = box.querySelector('#oj-result')
  const scoreEl = box.querySelector('#oj-score')
  const testsEl = box.querySelector('#oj-tests')

  if (!tokenEl || !stuidEl || !hintEl || !resultEl || !scoreEl || !testsEl) return

  // 本地预览：在文章 URL 后加 ?mock=1，会自动展示下面的 Mock 数据。
  const USE_MOCK = new URLSearchParams(window.location.search).has('mock')
  const MOCK_RESULT = {
    score: '<span>42</span><small> / 62</small>',
    tests: [
      '<div class="test oj-pass"><code>bitXor</code> · 4 / 4 · <span class="oj-pass">PASS</span></div>',
      '<div class="test oj-pass"><code>tmin</code> · 1 / 1 · <span class="oj-pass">PASS</span></div>',
      '<div class="test oj-fail"><code>isTmax</code> · 0 / 2 · <span class="oj-fail">FAIL</span><br><small>期望 1，实际 0</small></div>',
      '<div class="test oj-pass"><code>allOddBits</code> · 2 / 2 · <span class="oj-pass">PASS</span></div>',
      '<div class="test oj-warn"><code>howManyBits</code> · 2 / 4 · <span class="oj-warn">WARN</span><br><small>部分边界用例未通过</small></div>'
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
      score = toHTML(data.score ?? data.total ?? data.grade)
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
    hintEl.textContent = USE_MOCK ? '正在查询（Mock 数据）…' : '正在查询…'
    resultEl.hidden = true

    try {
      const data = await fetchResult(token, stuid)
      if (id !== queryId) return

      renderResult(data)
      hintEl.textContent = resultEl.hidden
        ? '查询完成，但没有返回评测结果。'
        : (USE_MOCK ? '查询完成（Mock 数据）。' : '查询完成。')
    } catch (e) {
      if (id !== queryId) return
      hintEl.textContent = '查询失败：' + e.message
      resultEl.hidden = true
    }
  }

  function onInput() {
    clearTimeout(timer)
    const token = tokenEl.value.trim()
    const stuid = stuidEl.value.trim()

    if (!token || !stuid) {
      hintEl.textContent = '请输入 Token 和 Student ID 登录。'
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
