import { test, expect } from '@playwright/test'
for (const width of [390, 1440])
  test('Пример ' + width, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 })
    page.on('console', (message) => {
      if (message.text().includes('non-serializable')) throw Error('Redux serialization')
    })
    await page.goto('/')
    await page.getByText('Открыть пример').focus()
    await page.keyboard.press('Enter')
    await page.getByText('Сравнить', { exact: true }).press('Enter')
    await expect(page.getByText('75%', { exact: true })).toBeVisible()
    await expect(page.getByText('Проверено 4 · Вручную 1')).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
  })
test('PDF', async ({ page }) => {
  await page.goto('/')
  const input = page.locator('input[type=file]')
  for (const file of ['single', 'multi']) {
    await input.setInputFiles('tests/fixtures/' + file + '.pdf')
    await expect(page.getByLabel('Имя').last()).toHaveValue('Alex Morgan')
    if (file === 'multi') await expect(page.getByText('Нет текста на страницах 2')).toBeVisible()
    await page.getByText(file === 'multi' ? 'Отмена' : 'Подтвердить профиль').click()
  }
  for (const [file, message] of [
    ['scan', 'скан'],
    ['many', '10 страниц'],
    ['locked', 'паролем'],
    ['bad', 'прочитать'],
    ['big', 'МиБ'],
  ]) {
    await input.setInputFiles(
      ['bad', 'big'].includes(file)
        ? {
            name: 'fake.pdf',
            mimeType: 'application/pdf',
            buffer: Buffer.alloc(file === 'big' ? 10500000 : 100),
          }
        : 'tests/fixtures/' + file + '.pdf',
    )
    await expect(page.getByRole('alert')).toContainText(message)
    await expect(page.getByLabel('Имя').first()).toHaveValue('Alex Morgan')
  }
})
test('75 → 90 → 75', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto('/')
  await page.getByText('Открыть пример').click()
  await page.getByText('Сравнить', { exact: true }).click()
  await expect(page.locator('strong')).toHaveText('75%')
  const kotlin = page.locator('details').filter({ hasText: 'Kotlin' }).first()
  await kotlin.locator('summary').click()
  await kotlin.getByText('Отклонить').click()
  await expect(page.locator('strong')).toHaveText('75%')
  const state = page.locator('details').filter({ hasText: 'State Management' }).first()
  await state.locator('summary').click()
  await state.getByText('Применить').click()
  await expect(page.locator('strong')).toHaveText('90%')
  await page.getByText('Отменить правку').click()
  await expect(page.locator('strong')).toHaveText('75%')
})
test('Экспорт и повторное чтение', async ({ page }, info) => {
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto('/')
  await page.locator('input[type=file]').setInputFiles('tests/fixtures/single.pdf')
  await page.getByRole('textbox', { name: 'Имя' }).fill('Анна Тестова')
  await page.getByText('Подтвердить профиль').click()
  await page.getByLabel('Описание вакансии').fill('Requirements\nState Management\nKotlin')
  await page.getByText('Сравнить', { exact: true }).click()
  await page.locator('summary').filter({ hasText: 'Kotlin' }).click()
  await page.getByText('Отклонить').filter({ visible: true }).click()
  await page.locator('summary').filter({ hasText: 'State Management' }).click()
  await page.getByText('Применить').filter({ visible: true }).click()
  await expect(page.locator('strong')).toHaveText('50%')
  await page.getByLabel('Заголовки').selectOption('ru')
  await page.getByRole('textbox', { name: 'Контакты' }).fill('https://example.org/' + 'test'.repeat(48))
  await page.getByRole('button', { name: 'Предпросмотр' }).click()
  await expect(page.locator('canvas')).toBeVisible()
  await page.getByRole('button', { name: 'Закрыть' }).click()
  for (const length of ['short', 'long']) {
    if (length === 'long')
      await page
        .getByRole('textbox', { name: 'О себе / Summary' })
        .fill('Пример работы с Flutter и Dart для мобильных приложений. '.repeat(130) + 'Финиш')
    const download = page.waitForEvent('download', { timeout: 12000 })
    await page.getByRole('button', { name: 'Скачать PDF' }).click()
    const path = info.outputPath(length + '.pdf')
    await (await download).saveAs(path)
    await page.locator('input[type=file]').setInputFiles(path)
    const extracted = page.locator('pre')
    await expect(extracted).toContainText('Анна Тестова')
    await expect(extracted).toContainText(/Навыки.*State Management.*Опыт работы.*2020 - 2023/s)
    await expect(extracted).not.toContainText('Kotlin')
    if (length === 'long') await expect(extracted).toContainText('Финиш')
    await page.getByText('Отмена', { exact: true }).click()
  }
})
test('Хранение', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto('/')
  const input = page.getByLabel('Описание вакансии')
  await input.fill('React')
  await page.reload()
  await expect(input).toHaveValue('')
  await page.getByLabel('Настройки').click()
  await page.getByRole('checkbox').check()
  await page.getByText('Закрыть').click()
  await input.fill('Flutter')
  await page.waitForTimeout(500)
  await page.reload()
  await expect(input).toHaveValue('Flutter')
  await input.fill('Kotlin')
  await page.getByLabel('Настройки').click()
  await page.getByText('Удалить все данные').click()
  await page.reload()
  await expect(input).toHaveValue('')
})
test('Отказ IndexedDB', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'indexedDB', { value: undefined })
  })
  await page.goto('/')
  await page.getByLabel('Настройки').click()
  await page.getByRole('checkbox').click()
  await page.getByText('Закрыть').click()
  await expect(page.getByRole('alert')).toBeVisible()
  await page.getByText('Открыть пример').click()
  await page.getByText('Сравнить', { exact: true }).click()
  await expect(page.locator('strong')).toHaveText('75%')
})
test('Профиль с нуля', async ({ page }) => {
  page.on('dialog', (dialog) => dialog.accept())
  await page.goto('/')
  await page.getByText('Заполнить вручную').click()
  await page.getByText('Создать профиль').click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Имя').fill('Анна Тестова')
  for (const company of ['Первый', 'Второй']) {
    await form.getByRole('button', { name: 'Место работы', exact: true }).click()
    await form.getByLabel('Компания').last().fill(company)
  }
  await form.getByRole('button', { name: 'Достижение', exact: true }).last().click()
  await form.getByLabel('Достижение', { exact: true }).fill('Разработка на Swift')
  await form.getByText('Подтвердить профиль').click()
  await page.getByLabel('Описание вакансии').fill('Swift')
  await page.getByText('Сравнить', { exact: true }).click()
  await expect(page.locator('strong')).toHaveText('100%')
  await page.getByRole('textbox', { name: 'О себе / Summary' }).fill('Только для первого отклика')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Скачать PDF' }).click()
  await download
  await page.getByText('Новый отклик').click()
  await expect(page.getByRole('textbox', { name: 'О себе / Summary' })).toHaveValue('')
  await expect(page.getByLabel('Описание вакансии')).toHaveValue('')
  await expect(page.getByRole('textbox', { name: 'Компания' })).toHaveCount(2)
})
test('Валидация и отсутствие оценки', async ({ page }) => {
  await page.goto('/')
  const compare = page.getByText('Сравнить', { exact: true }),
    job = page.getByLabel('Описание вакансии')
  await expect(compare).toBeDisabled()
  await page.getByLabel('Текст резюме').fill('Skills: JS')
  await job.fill('https://example.org')
  await expect(compare).toBeDisabled()
  await job.fill('Q'.repeat(100001))
  await expect(compare).toBeDisabled()
  await job.fill('Unknown language')
  await compare.click()
  await expect(page.locator('strong')).toHaveText('Недостаточно данных')
})
test('Текст, конфликт отмены и восстановление черновика', async ({ page }) => {
  await page.goto('/')
  await page.getByLabel('Текст резюме').fill('Alex Morgan\nSkills: JS')
  await page.getByLabel('Описание вакансии').fill('Requirements\nJavaScript')
  await page.getByText('Сравнить', { exact: true }).click()
  const skill = page.getByRole('textbox', { name: 'Группа навыков' })
  await page.locator('summary').filter({ hasText: 'JavaScript' }).press('Enter')
  await expect(page.getByText('Было · JS')).toBeVisible()
  await page.getByText('Применить').click()
  await expect(skill).toHaveValue('JavaScript')
  await skill.fill('JavaScript, Rust')
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByText('Отменить правку').click()
  await expect(skill).toHaveValue('JavaScript, Rust')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByText('Отменить правку').click()
  await expect(skill).toHaveValue('JS')
  await page.getByLabel('Настройки').click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Закрыть' }).click()
  await skill.fill('JS, CSS')
  await page.waitForTimeout(500)
  await page.reload()
  await expect(skill).toHaveValue('JS, CSS')
  page.once('dialog', (dialog) => dialog.accept())
  await page.getByText('Сбросить', { exact: true }).click()
  await expect(skill).toHaveValue('JS')
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Скачать PDF' }).click()
  expect((await download).suggestedFilename()).toBe('Alex_Morgan.pdf')
})
test('cvlabs — две страницы с опытом после навыков', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByText('cvlabs', { exact: true })).toBeVisible()
  await expect(page).toHaveTitle(/cvlabs/)
  await page.locator('input[type=file]').setInputFiles('tests/fixtures/work-history.pdf')
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('textbox', { name: 'Группа навыков' })).toHaveCount(1)
  await expect(dialog.getByRole('textbox', { name: 'Компания' })).toHaveValue('Лаборатория')
  await expect(dialog.getByRole('textbox', { name: 'Должность' })).toHaveValue('Flutter разработчик')
  await expect(dialog.getByRole('textbox', { name: 'Даты' })).toHaveValue('Май 2021 — настоящее время')
  await expect(dialog.getByRole('textbox', { name: 'Достижение' })).toHaveCount(57)
  await expect(dialog.getByRole('textbox', { name: 'Достижение' }).last()).toHaveValue('Задача 57')
})
test('Профиль с контактами и сайтом компании', async ({ page }, info) => {
  await page.goto('/')
  await page.getByText('Заполнить вручную').click()
  await page.getByText('Создать профиль').click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Имя').fill('Анна Тестова')
  await form.getByLabel('Местоположение').fill('Berlin, Germany')
  await form.getByLabel('Часовой пояс').fill('Europe/Berlin')
  await form.getByLabel('Языки общения').fill('Русский — родной, English — B2')
  await form.getByLabel('Контакты').fill('Gmail: alex@example.org')
  await form.getByText('Контактная ссылка', { exact: true }).click()
  await form.getByLabel('Текст ссылки').fill('Personal Website')
  await form.getByLabel('Адрес ссылки').fill('javascript:alert(1)')
  await expect(form.getByText('Подтвердить профиль')).toBeDisabled()
  await form.getByLabel('Адрес ссылки').fill('https://example.org/portfolio')
  await form.getByText('Место работы', { exact: true }).click()
  await form.getByLabel('Компания').fill('Example Lab')
  await form.getByLabel('Сайт компании').fill('example.org/company')
  await form.getByLabel('Должность').fill('Engineer')
  await form.getByLabel('Даты').fill('2022–2025')
  await form.getByText('Подтвердить профиль').click()
  await page.getByLabel('Настройки').click()
  await page.getByRole('checkbox').check()
  await page.getByRole('button', { name: 'Закрыть' }).click()
  await page.waitForTimeout(400)
  await page.reload()
  await expect(page.getByRole('link', { name: 'Personal Website' })).toHaveAttribute(
    'href',
    'https://example.org/portfolio',
  )
  await expect(page.getByRole('link', { name: 'Example Lab' })).toHaveAttribute(
    'href',
    'https://example.org/company',
  )
  await page.getByRole('button', { name: 'Предпросмотр' }).click()
  await expect(form.locator('a[href="https://example.org/portfolio"]')).toBeVisible()
  await expect(form.locator('a[href="https://example.org/company"]')).toBeVisible()
  const download = page.waitForEvent('download')
  await form.getByText('Скачать PDF').click()
  const path = info.outputPath('links.pdf')
  await (await download).saveAs(path)
  await form.getByText('Закрыть').click()
  await page.locator('input[type=file]').setInputFiles(path)
  const text = page.locator('pre')
  for (const value of [
    'Berlin, Germany',
    'Europe/Berlin',
    'Русский — родной',
    'Gmail: alex@example.org',
    'Personal Website',
    'Example Lab',
    '2022–2025',
  ])
    await expect(text).toContainText(value)
  await expect(text).not.toContainText('https://')
})
test('Компактная шапка и два формата навыков', async ({ page }, info) => {
  await page.goto('/')
  await page.getByText('Заполнить вручную').click()
  await page.getByText('Создать профиль').click()
  const form = page.getByRole('dialog')
  await form.getByLabel('Имя').fill('Alex Morgan')
  await form.getByLabel('Целевая роль').fill('Mobile Engineer')
  await form.getByLabel('Местоположение').fill('Belgrade, Serbia')
  await form.getByLabel('Часовой пояс').fill('GMT+1')
  await form.getByLabel('Контакты').fill('Gmail: alex@example.org\n+381 00 000 000')
  for (const [title, address] of [
    ['Personal Website', 'example.org/site'],
    ['GitHub', 'example.org/code'],
  ]) {
    await form.getByRole('button', { name: 'Контактная ссылка', exact: true }).click()
    await form.getByLabel('Текст ссылки').last().fill(title)
    await form.getByLabel('Адрес ссылки').last().fill(address)
  }
  for (const [title, values] of [
    ['Architecture & State Management', 'Clean Architecture, MVVM, BLoC'],
    ['Mobile', 'Flutter, Dart'],
  ]) {
    await form.getByRole('button', { name: 'Группа навыков', exact: true }).click()
    await form.getByLabel('Название группы').last().fill(title)
    await form.getByRole('textbox', { name: 'Группа навыков' }).last().fill(values)
  }
  await form.getByText('Подтвердить профиль').click()
  for (const mode of ['grouped', 'list']) {
    if (mode === 'list') await page.getByRole('tab', { name: 'Списком' }).click()
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Скачать PDF' }).click()
    const path = info.outputPath(mode + '.pdf')
    await (await download).saveAs(path)
    await page.locator('input[type=file]').setInputFiles(path)
    const original = form.locator('pre')
    await expect(original).toContainText('Belgrade, Serbia, GMT+1')
    await expect(original).toContainText(
      'Gmail: alex@example.org, +381 00 000 000, Personal Website, GitHub',
    )
    if (mode === 'list') {
      await expect(original).toContainText('Clean Architecture, MVVM, BLoC, Flutter, Dart')
      await expect(original).not.toContainText('State Management')
    } else {
      await expect(original).toContainText(
        'Architecture & State Management: Clean Architecture, MVVM, BLoC',
      )
      await expect(original).toContainText('Mobile: Flutter, Dart')
    }
    await form.getByText('Отмена', { exact: true }).click()
  }
  await page.getByRole('tab', { name: 'По группам' }).click()
  await expect(page.getByRole('textbox', { name: 'Название группы' }).first()).toHaveValue(
    'Architecture & State Management',
  )
})
