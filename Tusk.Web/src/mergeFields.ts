export function mergeFields<T extends object, K extends keyof T>(fields: readonly K[], base: T, mine: T, theirs: T) {
  const isChangedByMe = (field: K) => mine[field] !== base[field]
  const isChangedByThem = (field: K) => theirs[field] !== base[field]

  const conflicts = fields.filter(
    (field) => isChangedByMe(field) && isChangedByThem(field) && mine[field] !== theirs[field],
  )
  const merged = { ...theirs }
  fields.filter(isChangedByMe).forEach((field) => {
    merged[field] = mine[field]
  })
  return { merged, conflicts }
}
