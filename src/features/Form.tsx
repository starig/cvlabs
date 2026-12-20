import { JobDates } from './JobDates'
import { listEditorValue, editList } from '../domain/resume/skills'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../components/ui/tabs'
import { safeHref } from '../domain/resume/links'
import { ExternalLink, ArrowUp, ArrowDown, Trash2, Plus } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Item, ResumeDocument } from '../domain/resume'
export function Field({
  label,
  value,
  onChange,
  long = false,
  placeholder,
  required = false,
  invalid = false,
}: {
  label: string
  value: string
  onChange: (text: string) => void
  long?: boolean
  placeholder?: string
  required?: boolean
  invalid?: boolean
}) {
  const Control = long ? 'textarea' : 'input'
  return (
    <label>
      {label}
      {required && (
        <span aria-hidden="true" className="required-star">
          {' '}
          *
        </span>
      )}
      <Control
        required={required}
        aria-invalid={invalid || (required && !value.trim())}
        data-empty={!value.trim()}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  )
}
function List<Entry extends { id: string }>({
  items,
  update,
  render,
  create,
  label,
}: {
  items: Entry[]
  update: (items: Entry[]) => void
  render: (entry: Entry, set: (entry: Entry) => void) => ReactNode
  create: () => Entry
  label: string
}) {
  return (
    <>
      {items.map((entry, index) => {
        function move(offset: number) {
          const next = items.slice()
          next.splice(index, 1)
          if (offset) next.splice(index + offset, 0, entry)
          update(next)
        }
        return (
          <div className="entry" key={entry.id}>
            <div className="row">
              <b>
                {label} {index + 1}
              </b>
              <div>
                <button aria-label={'Выше ' + label} disabled={!index} onClick={() => move(-1)}>
                  <ArrowUp />
                </button>
                <button
                  aria-label={'Ниже ' + label}
                  disabled={index === items.length - 1}
                  onClick={() => move(1)}
                >
                  <ArrowDown />
                </button>
                <button aria-label={'Удалить ' + label} onClick={() => move(0)}>
                  <Trash2 />
                </button>
              </div>
            </div>
            {render(entry, (next) => update(items.map((item) => (item.id === entry.id ? next : item))))}
          </div>
        )
      })}
      <button onClick={() => update([...items, create()])}>
        <Plus />
        {label}
      </button>
    </>
  )
}
function Items({
  items,
  label,
  update,
}: {
  items: Item[]
  label: string
  update: (items: Item[]) => void
}) {
  return (
    <List
      items={items}
      label={label}
      update={update}
      create={() => ({ id: crypto.randomUUID(), text: '' })}
      render={(item, set) => (
        <Field long label={label} value={item.text} onChange={(text) => set({ ...item, text })} />
      )}
    />
  )
}
function LinkField({
  text,
  url,
  update,
  company = false,
}: {
  text: string
  url: string
  update: (url: string) => void
  company?: boolean
}) {
  const href = safeHref(url, !company)
  return (
    <>
      <Field
        label={company ? 'Сайт компании (необязательно)' : 'Адрес ссылки'}
        required={!company}
        invalid={!!url.trim() && !href}
        placeholder="https://example.com"
        value={url}
        onChange={update}
      />

      {href && text.trim() && (
        <a
          className="inline-flex items-center gap-1 text-indigo-700 underline mb-2"
          target="_blank"
          rel="noopener noreferrer"
          href={href}
        >
          <ExternalLink />
          {text}
        </a>
      )}
    </>
  )
}
export function Form({ doc, change }: { doc: ResumeDocument; change: (doc: ResumeDocument) => void }) {
  // Older documents had no import flag. Keep existing PDF content editable.
  const legacyText = !doc.importedFromPdf && doc.raw.trim()
  function field(
    key: 'name' | 'role' | 'contacts' | 'summary' | 'education' | 'raw',
    label: string,
    long = false,
  ) {
    return (
      <Field
        label={label}
        required={key === 'name'}
        value={doc[key]}
        long={long}
        onChange={(value) => change({ ...doc, [key]: value })}
      />
    )
  }
  return (
    <div className="profile-form grid gap-2 min-w-0">
      <div className="legend">
        <span>Обязательное поле</span>
        <span>Необязательное поле</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {field('name', 'Имя')}
        {field('role', 'Желаемая должность')}
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field
          label="Местоположение"
          value={doc.location}
          placeholder="Город, страна"
          onChange={(location) => change({ ...doc, location })}
        />
        <Field
          label="Часовой пояс"
          value={doc.timezone}
          placeholder="UTC+3 или Europe/Berlin"
          onChange={(timezone) => change({ ...doc, timezone })}
        />
      </div>
      <Field
        long
        label="Языки общения"
        value={doc.languages}
        placeholder="Русский — родной, English — B2"
        onChange={(languages) => change({ ...doc, languages })}
      />
      <Field
        long
        label="Контакты (обычный текст)"
        value={doc.contacts}
        placeholder="Gmail: name@example.com"
        onChange={(contacts) => change({ ...doc, contacts })}
      />
      <List
        label="Контактная ссылка"
        items={doc.contactLinks}
        update={(contactLinks) => change({ ...doc, contactLinks })}
        create={() => ({ id: crypto.randomUUID(), text: '', url: '' })}
        render={(link, set) => (
          <>
            <Field
              required
              label="Текст ссылки"
              placeholder="Personal Website"
              value={link.text}
              onChange={(text) => set({ ...link, text })}
            />
            <LinkField text={link.text} url={link.url} update={(url) => set({ ...link, url })} />
          </>
        )}
      />
      <h3>О себе и навыки</h3>
      {field('summary', 'О себе / Summary', true)}
      <Tabs
        value={doc.skillMode}
        onValueChange={(value) => change({ ...doc, skillMode: value === 'list' ? 'list' : 'grouped' })}
      >
        <div className="row mb-2">
          <b>Навыки</b>
          <TabsList aria-label="Формат навыков" className="flex gap-1">
            <TabsTrigger value="grouped">По группам</TabsTrigger>
            <TabsTrigger value="list">Списком</TabsTrigger>
          </TabsList>
        </div>
        <TabsContent value="grouped">
          <List
            label="Группа навыков"
            items={doc.skills}
            update={(skills) => change({ ...doc, skills })}
            create={() => ({ id: crypto.randomUUID(), title: '', text: '' })}
            render={(group, set) => (
              <>
                <Field
                  label="Название группы"
                  placeholder="Architecture & State Management"
                  value={group.title ?? ''}
                  onChange={(title) => set({ ...group, title })}
                />
                <Field
                  long
                  label="Группа навыков"
                  placeholder="Clean Architecture, MVVM, BLoC"
                  value={group.text}
                  onChange={(text) => set({ ...group, text })}
                />
              </>
            )}
          />
        </TabsContent>
        <TabsContent value="list">
          <Field
            long
            label="Список навыков"
            placeholder="Flutter, Dart, Clean Architecture, MVVM, BLoC"
            value={listEditorValue(doc.skills)}
            onChange={(value) =>
              change({ ...doc, skills: editList(doc.skills, value, () => crypto.randomUUID()) })
            }
          />
          <p>
            Вводите навыки через запятую или с новой строки. В PDF они будут перечислены через запятую.
          </p>
        </TabsContent>
      </Tabs>
      <h3>Опыт работы</h3>
      <List
        label="Место работы"
        items={doc.jobs}
        update={(jobs) => change({ ...doc, jobs })}
        create={() => ({
          id: crypto.randomUUID(),
          company: '',
          companyUrl: '',
          position: '',
          dates: '',
          bullets: [],
        })}
        render={(job, set) => (
          <>
            <Field
              required={!!job.companyUrl.trim()}
              label="Компания"
              value={job.company}
              onChange={(company) => set({ ...job, company })}
            />
            <LinkField
              company
              text={job.company}
              url={job.companyUrl}
              update={(companyUrl) => set({ ...job, companyUrl })}
            />
            <Field
              label="Должность"
              value={job.position}
              onChange={(position) => set({ ...job, position })}
            />
            <JobDates job={job} onChange={(period) => set({ ...job, dates: '', period })} />
            <Items
              label="Достижение"
              items={job.bullets}
              update={(bullets) => set({ ...job, bullets })}
            />
          </>
        )}
      />
      <h3>Образование и дополнения</h3>
      {field('education', 'Образование', true)}
      <Items
        label="Дополнительный раздел"
        items={legacyText ? [...doc.extras, { id: 'legacy-raw', text: doc.raw }] : doc.extras}
        update={(extras) => change({ ...doc, extras, raw: legacyText ? '' : doc.raw })}
      />
      {doc.importedFromPdf && field('raw', 'Неразобранный текст', true)}
    </div>
  )
}
