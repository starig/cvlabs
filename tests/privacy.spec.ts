import { test, expect } from '@playwright/test'
const script = `
let filter = event=>event;
window.va = (name,payload)=>{
 if(name==='beforeSend'){filter=payload;return}
 const body=filter({type:name,url:location.href,...payload})
 if(body)fetch('/_vercel/insights/'+name,{method:'POST',body:JSON.stringify(body)})
};
for(const args of window.vaq||[])window.va(...args);
window.va('pageview',{})
`
for (const [index, provider] of ['posthog', 'vercel', 'preview', 'off'].entries())
  test('Сеть ' + provider, async ({ page }) => {
    const base = 'http://127.0.0.1:' + (index === 3 ? 4173 : 4180 + index)
    const requests: string[] = [],
      bodies: string[] = []
    await page.route('**/*', async (route) => {
      const req = route.request(),
        url = new URL(req.url())
      if (url.origin === base && !url.pathname.startsWith('/_vercel/') && url.pathname !== '/stats.html')
        return route.continue()
      requests.push(decodeURIComponent(url.href) + JSON.stringify(req.headers()))
      if (url.pathname === '/stats.html') return route.continue()
      if (url.pathname.endsWith('script.js'))
        return route.fulfill({ contentType: 'application/javascript', body: script })
      const body = req.postData()
      if (body) {
        const decoded = body.startsWith('data=')
          ? Buffer.from(new URLSearchParams(body).get('data')!, 'base64').toString()
          : body
        bodies.push(JSON.stringify(JSON.parse(decoded)))
      }
      return route.fulfill({ json: { status: 1 }, headers: { 'Access-Control-Allow-Origin': '*' } })
    })
    await page.goto(base + '/?secretURL#secretHash')
    await page.getByRole('textbox', { name: 'Имя' }).fill('secretCV')
    expect(requests).toEqual([])
    if (index < 2) await page.getByRole('button', { name: 'Разрешить' }).click()
    await page.locator('input[type=file]').setInputFiles({
      name: 'secretFile.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.from('broken'),
    })
    await expect(page.getByRole('alert')).toBeVisible()
    await page.getByRole('textbox', { name: 'О себе / Summary' }).fill('Flutter')
    await page.getByRole('button', { name: 'Сохранить резюме', exact: true }).click()
    await page.getByRole('link', { name: 'Сравнить с вакансией' }).click()
    await page.getByLabel('Описание вакансии').fill('Flutter secretJob')
    await page.getByText('Сравнить', { exact: true }).click()
    await expect(page.locator('strong')).toHaveText('100%')
    if (index >= 2) {
      expect(requests).toEqual([])
      return
    }
    await expect.poll(() => bodies.join(' ')).toContain('analysis_completed')
    const events = bodies.join(' ')
    for (const name of [
      'app_opened',
      'resume_pdf_selected',
      'resume_import_failed',
      'analysis_completed',
    ])
      expect(events.split(name)).toHaveLength(2)
    expect(events).not.toContain('resume_pdf_imported')
    expect(events + requests.join('')).not.toMatch(/secret|Flutter|broken/i)
    expect(events).not.toContain('stats.html')
    if (!index) expect(events).not.toMatch(/current_url|referrer|initial_|session_id|pathname/)
    else expect(events).toContain('pageview')
    await page.getByLabel('Настройки').click()
    await page.getByRole('button', { name: 'Отказаться' }).click()
    await page.getByRole('button', { name: 'Закрыть' }).click()
    const count = requests.length
    await page.getByText('Сравнить', { exact: true }).click()
    await page.waitForTimeout(450)
    expect(requests.length).toBe(count)
    expect(await page.evaluate(() => localStorage.getItem('resume-tailor:visitor'))).toBeNull()
  })
test('Три посетителя', async ({ browser }) => {
  const visitors: string[][] = []
  for (let index = 0; index < 3; index++) {
    const page = await browser.newPage({ acceptDownloads: true })
    const events: string[] = []
    visitors.push(events)
    await page.route('**/*', async (route) => {
      const request = route.request()
      if (request.url().startsWith('http://127.0.0.1:4181/')) {
        if (request.url().endsWith('/script.js'))
          return route.fulfill({ contentType: 'application/javascript', body: script })
        if (request.url().endsWith('/insights/event')) {
          const event = request.postDataJSON()
          events.push(event.name)
          return route.fulfill({ json: {} })
        }
        if (request.url().includes('/insights/')) return route.fulfill({ json: {} })
        return route.continue()
      }
      return route.abort()
    })
    await page.goto('http://127.0.0.1:4181/')
    await page.getByRole('button', { name: 'Разрешить' }).click()
    await expect.poll(() => events).toContain('app_opened')
    if (index < 2) {
      await page.locator('input[type=file]').setInputFiles('tests/fixtures/single.pdf')
      await page.getByText('Подтвердить профиль').click()
      await expect.poll(() => events).toContain('resume_ready')
    }
    if (!index) {
      await page.getByRole('button', { name: 'Сохранить резюме', exact: true }).click()
      await page.getByRole('link', { name: 'Сравнить с вакансией' }).click()
      await page.getByLabel('Описание вакансии').fill('Flutter')
      await page.getByText('Сравнить', { exact: true }).click()
      await expect(page.locator('strong')).toHaveText('100%')
      await page.getByRole('link', { name: 'Редактор резюме' }).click()
      for (let count = 0; count < 2; count++) {
        const download = page.waitForEvent('download')
        await page.getByRole('button', { name: 'Скачать PDF' }).click()
        await download
      }
      await expect.poll(() => events.filter((name) => name === 'pdf_download_started').length).toBe(2)
    }
    await page.close()
  }
  for (const [name, total, unique] of [
    ['app_opened', 3, 3],
    ['resume_pdf_imported', 2, 2],
    ['vacancy_entered', 1, 1],
    ['pdf_generated', 1, 1],
    ['pdf_download_started', 2, 1],
  ] as const) {
    expect(visitors.flat().filter((event) => event === name)).toHaveLength(total)
    expect(visitors.filter((events) => events.includes(name))).toHaveLength(unique)
  }
})
test('Блокировка статистики не блокирует экспорт', async ({ page }) => {
  await page.route('**/stats.html', (route) => route.abort())
  await page.goto('http://127.0.0.1:4180/')
  await page.getByRole('button', { name: 'Разрешить' }).click()
  await page.getByRole('textbox', { name: 'Имя' }).fill('Alex Morgan')
  await page.getByRole('textbox', { name: 'О себе / Summary' }).fill('Flutter')
  await page.getByRole('button', { name: 'Сохранить резюме', exact: true }).click()
  await page.getByRole('link', { name: 'Сравнить с вакансией' }).click()
  await page.getByLabel('Описание вакансии').fill('Flutter')
  await page.getByText('Сравнить', { exact: true }).click()
  await expect(page.locator('strong')).toHaveText('100%')
  await page.getByRole('link', { name: 'Редактор резюме' }).click()
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Скачать PDF' }).click()
  await download
})
