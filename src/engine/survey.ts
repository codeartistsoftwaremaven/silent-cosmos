// Only a first, delivered scan counts. All bonuses can be previewed from public geometry.
export const grants = [
  { count: 1, matter: 20, science: 0, label: '物质 +20' },
  { count: 3, matter: 0, science: 45, label: '科研 +45' },
  { count: 5, matter: 45, science: 60, label: '物质 +45、科研 +60' },
] as const
export function surveyBonus(ly: number, completed: number) {
  const deep = ly >= 48 ? 25 : ly >= 24 ? 12 : 0
  const grant = grants.find((m) => m.count === completed + 1)
  return { deep, grant }
}
