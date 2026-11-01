// Online Judge 查询组件。
// 文章里只需要写：<div class="oj-box">Lab1 - DataLab</div>
// 首次加载时脚本会把占位内容替换成完整组件，并加上 .loaded。
// course/module 从 .oj-box 的 course/module 属性读取，并作为 query 参数发送。
// 后端约定返回 HTML 片段（不含 CSS）：
// { score: "<div>...</div>", best_score: 70, detail: "...", content: "<ol>...</ol>" }
// 同时兼容 { data: ... }、{ summary: ... } 和纯 HTML 字符串。

document.addEventListener('DOMContentLoaded', () => {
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
    const { resultEl, scoreEl, bestEl, detailEl, submitAtEl, testsEl } = elements
    const data = payload && !Array.isArray(payload) && payload.data ? payload.data : payload
    let score = ''
    let best = ''
    let detail = ''
    let submitAt = ''
    let content = ''

    if (typeof data === 'string') {
      content = data
    } else if (data && typeof data === 'object' && !Array.isArray(data)) {
      score = toHTML(data.score ?? data.summary ?? data.total ?? data.grade)
      best = toHTML(data.best_score ?? data.bestScore ?? data.highest_score ?? data.highestScore).trim()
      detail = toHTML(data.detail ?? data.description ?? '').trim()
      submitAt = toHTML(data.submit_at ?? data.submitAt).trim()
      content = toHTML(data.content ?? '')
    }

    scoreEl.innerHTML = score
    bestEl.textContent = best ? `Best ${best}pts` : ''
    detailEl.innerHTML = detail
    submitAtEl.textContent = submitAt ? `submitted at: ${submitAt}` : ''
    testsEl.innerHTML = content
    resultEl.hidden = !score && !best && !detail && !submitAt && !content.trim()
  }

  function extractStuid(value) {
    if (typeof value === 'string') {
      const text = value.trim()
      return /^\d{4,}$/.test(text) ? text : ''
    }
    if (!value || typeof value !== 'object') return ''

    const candidates = [
      value.stuid,
      value.student_id,
      value.studentId,
      value.user?.stuid,
      value.user?.student_id,
      value.user?.studentId,
      value.data?.stuid,
      value.data?.student_id,
      value.data?.studentId
    ]
    for (const candidate of candidates) {
      if (candidate != null && String(candidate).trim()) return String(candidate).trim()
    }
    return ''
  }

  function apiSibling(apiUrl, name) {
    const url = new URL(apiUrl, window.location.href)
    url.pathname = url.pathname.replace(/\/[^/]+\/?$/, `/${name}/`)
    url.search = ''
    url.hash = ''
    return url
  }

  async function fetchJSON(url, options = {}) {
    const res = await fetch(url, {
      credentials: 'include',
      cache: 'no-store',
      ...options
    })

    const text = await res.text()
    let data = null
    try {
      data = text ? JSON.parse(text) : null
    } catch {
      data = text
    }

    if (!res.ok) {
      let message = 'HTTP ' + res.status
      if (data && typeof data === 'object' && typeof data.error === 'string' && data.error.trim()) {
        message = data.error.trim()
      } else if (typeof data === 'string' && data.trim()) {
        message = data.trim()
      }
      const error = new Error(message)
      error.status = res.status
      throw error
    }

    return data
  }

  async function fetchResult(apiUrl, course, moduleName) {
    const url = new URL(apiUrl, window.location.href)
    if (course) url.searchParams.set('course', course)
    if (moduleName) url.searchParams.set('module', moduleName)

    return fetchJSON(url, {
      headers: { Accept: 'application/json' }
    })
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
        '  <span class="oj-user" id="oj-user" hidden></span>',
        '</div>',
        '<div class="oj-desc"><p id="hint">未登录</p></div>',
        '<div class="oj-result" id="oj-result" aria-live="polite" hidden>',
        '  <div class="oj-result-head">',
        '    <div class="oj-score" id="oj-score"></div>',
        '    <div class="oj-best" id="oj-best"></div>',
        '    <div class="oj-submit-at" id="oj-submit-at"></div>',
        '    <div class="test-detail" id="oj-detail"></div>',
        '  </div>',
        '  <div class="oj-tests" id="oj-tests"></div>',
        '</div>'
      ].join('')
    }

    box.classList.add('loaded')

    const tokenEl = box.querySelector('#token')
    const stuidEl = box.querySelector('#stuid')
    let userEl = box.querySelector('#oj-user')
    const hintEl = box.querySelector('#hint')
    const descEl = hintEl ? hintEl.closest('.oj-desc') : null
    const resultEl = box.querySelector('#oj-result')
    const scoreEl = box.querySelector('#oj-score')
    let bestEl = box.querySelector('#oj-best')
    let detailEl = box.querySelector('#oj-detail')
    let submitAtEl = box.querySelector('#oj-submit-at')
    const testsEl = box.querySelector('#oj-tests')

    if (!userEl && stuidEl) {
      userEl = document.createElement('span')
      userEl.id = 'oj-user'
      userEl.className = 'oj-user'
      userEl.hidden = true
      stuidEl.insertAdjacentElement('afterend', userEl)
    }

    // 兼容旧版完整结构：把分数和最高分放进同一行.
    let headEl = box.querySelector('.oj-result-head')
    if (!headEl && resultEl && scoreEl) {
      headEl = document.createElement('div')
      headEl.className = 'oj-result-head'
      resultEl.insertBefore(headEl, scoreEl)
      headEl.appendChild(scoreEl)
      if (bestEl) headEl.appendChild(bestEl)
    }

    if (!bestEl && headEl) {
      bestEl = document.createElement('div')
      bestEl.id = 'oj-best'
      bestEl.className = 'oj-best'
      headEl.appendChild(bestEl)
    }

    if (!detailEl && headEl) {
      detailEl = document.createElement('div')
      detailEl.id = 'oj-detail'
      detailEl.className = 'test-detail'
      headEl.appendChild(detailEl)
    }

    if (!submitAtEl && headEl) {
      submitAtEl = document.createElement('div')
      submitAtEl.id = 'oj-submit-at'
      submitAtEl.className = 'oj-submit-at'
      if (detailEl) headEl.insertBefore(submitAtEl, detailEl)
      else headEl.appendChild(submitAtEl)
    }

    if (!tokenEl || !stuidEl || !userEl || !hintEl || !descEl || !resultEl || !scoreEl || !bestEl || !detailEl || !submitAtEl || !testsEl) return

    const elements = { resultEl, scoreEl, bestEl, detailEl, submitAtEl, testsEl }
    const apiUrl = (box.dataset.api || '/api/oj/submission/').trim() || '/api/oj/submission/'
    const course = (box.getAttribute('course') || box.dataset.course || '').trim()
    const moduleName = (box.getAttribute('module') || box.dataset.module || '').trim()
    const loginUrl = box.dataset.login ? new URL(box.dataset.login, window.location.href) : apiSibling(apiUrl, 'login')
    const whoamiUrl = box.dataset.whoami ? new URL(box.dataset.whoami, window.location.href) : apiSibling(apiUrl, 'whoami')
    let timer = null
    let lastKey = ''
    let queryId = 0
    let loggedIn = false

    function setHint(text) {
      hintEl.textContent = text
      descEl.hidden = !text
    }

    function setLoggedIn(stuid) {
      loggedIn = true
      tokenEl.hidden = true
      stuidEl.hidden = true
      userEl.hidden = false
      userEl.innerHTML = `<span class="oj-user-label">for</span> <span class="oj-user-id">${escapeHTML(stuid)}</span>`
      tokenEl.value = ''
      lastKey = 'session|' + stuid
    }

    function setLoggedOut() {
      loggedIn = false
      tokenEl.hidden = false
      stuidEl.hidden = false
      userEl.hidden = true
      userEl.replaceChildren()
      tokenEl.value = ''
      stuidEl.value = ''
      lastKey = ''
    }

    async function checkLogin() {
      try {
        const data = await fetchJSON(whoamiUrl, {
          headers: { Accept: 'application/json' }
        })
        return extractStuid(data)
      } catch {
        return ''
      }
    }

    async function login(token, stuid) {
      const data = await fetchJSON(loginUrl, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'X-Token': token,
          'X-Stuid': stuid
        }
      })
      return extractStuid(data) || stuid
    }

    function onInput() {
      if (loggedIn) return
      clearTimeout(timer)
      const token = tokenEl.value.trim()
      const stuid = stuidEl.value.trim()

      if (!token || !stuid) {
        setHint('未登录')
        resultEl.hidden = true
        scoreEl.replaceChildren()
        bestEl.replaceChildren()
        detailEl.replaceChildren()
        submitAtEl.replaceChildren()
        testsEl.replaceChildren()
        lastKey = ''
        queryId++
        return
      }

      const key = token + '|' + stuid
      if (key === lastKey && !resultEl.hidden) return

      timer = setTimeout(() => {
        lastKey = key
        loginAndQuery(token, stuid)
      }, 400)
    }

    async function loginAndQuery(token, stuid) {
      const id = ++queryId
      setHint('正在登录…')
      resultEl.hidden = true

      try {
        const loggedStuid = await login(token, stuid)
        if (id !== queryId) return

        setLoggedIn(loggedStuid)
        await query()
      } catch (e) {
        if (id !== queryId) return
        setHint('登录失败：' + e.message)
        resultEl.hidden = true
      }
    }

    async function query() {
      const id = ++queryId
      setHint('正在查询…')
      resultEl.hidden = true

      try {
        const data = await fetchResult(apiUrl, course, moduleName)
        if (id !== queryId) return

        renderResult(elements, data)
        if (resultEl.hidden) {
          setHint('没有返回评测结果。')
        } else {
          setHint('')
        }
      } catch (e) {
        if (id !== queryId) return
        if (e.status === 401 || e.status === 403) {
          setLoggedOut()
          setHint('登录已过期，请重新登录。')
        } else {
          setHint('查询失败：' + e.message)
        }
        resultEl.hidden = true
      }
    }

    tokenEl.addEventListener('input', onInput)
    stuidEl.addEventListener('input', onInput)

    async function bootstrap() {
      setHint('正在检查登录状态…')
      const stuid = await checkLogin()
      if (stuid) {
        setLoggedIn(stuid)
        await query()
      } else {
        setLoggedOut()
        setHint('未登录')
      }
    }

    bootstrap()
  }

  document.querySelectorAll('.oj-box').forEach(initBox)
})
