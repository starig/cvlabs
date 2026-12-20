import type { Item } from '.'

export type SkillGroup = Item & { title?: string }

export function parseSkillGroup(item: SkillGroup): SkillGroup {
  if (item.title !== undefined) return item
  const parts = /^([^:：\n]{1,100})[:：](?!\/\/)\s*([\s\S]+)$/.exec(item.text)
  return parts ? { id: item.id, title: parts[1].trim(), text: parts[2].trim() } : item
}

export function commaList(values: string[]) {
  return values
    .flatMap((value) => value.split(/[,;\r\n•]+/))
    .map((value) => value.trim())
    .filter(Boolean)
    .join(', ')
}

// Keep one editable row per group. The PDF combines these rows into one paragraph.
export function listEditorValue(groups: SkillGroup[]) {
  return groups.map((group) => group.text.replace(/\r?\n/g, ', ')).join('\n')
}
export function editList(groups: SkillGroup[], value: string, newId: () => string) {
  return value
    .split('\n')
    .map((text, index) => ({ ...groups[index], id: groups[index]?.id ?? newId(), text }))
}
