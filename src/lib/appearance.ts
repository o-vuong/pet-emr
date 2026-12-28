import { z } from 'zod'

/** Colors for each theme live in src/styles.css under [data-theme]. */
export const THEMES = [
  ['forest', 'Forest'], ['ocean', 'Ocean'], ['plum', 'Plum'], ['rose', 'Rose'], ['amber', 'Amber'], ['slate', 'Slate'],
] as const
export const COLOR_MODES = [['system', 'Match device'], ['light', 'Light'], ['dark', 'Dark']] as const

export const DASHBOARD_SECTIONS = [
  ['dash.pets', 'Pet cards'], ['dash.attention', 'Needs attention'], ['dash.meds', "Today's medications"], ['dash.upcoming', 'Coming up'],
] as const
/** Overview is always shown, so a pet page is never empty. */
export const PET_TABS = [
  ['overview', 'Overview'], ['vaccines', 'Vaccines'], ['medications', 'Medications'], ['visits', 'Visits'], ['weight', 'Weight'],
  ['labs', 'Labs'], ['conditions', 'Conditions'], ['documents', 'Documents'], ['reminders', 'Reminders'],
] as const
export type PetTab = (typeof PET_TABS)[number][0]
export const PET_SECTIONS = PET_TABS.filter(([id]) => id !== 'overview').map(([id, label]) => [`pet.${id}`, label] as const)

type IdOf<T extends readonly (readonly [string, string])[]> = T[number][0]
export type Theme = IdOf<typeof THEMES>
export type ColorMode = IdOf<typeof COLOR_MODES>
export type SectionId = IdOf<typeof DASHBOARD_SECTIONS> | `pet.${Exclude<PetTab, 'overview'>}`

const ids = <T extends string>(list: readonly (readonly [T, string])[]) => list.map(([id]) => id) as [T, ...T[]]
const themeEnum = z.enum(ids<Theme>(THEMES))
const modeEnum = z.enum(ids<ColorMode>(COLOR_MODES))
const sectionEnum = z.enum(ids<SectionId>([...DASHBOARD_SECTIONS, ...(PET_SECTIONS as (readonly [SectionId, string])[])]))

export const appearanceSchema = z.object({
  theme: themeEnum,
  colorMode: modeEnum,
  hiddenSections: z.array(sectionEnum).max(50).transform((v) => [...new Set(v)]),
})
export type Appearance = z.output<typeof appearanceSchema>

/** Reads stored values. Anything a later version no longer knows falls back to the default instead of failing. */
export function readAppearance(row: { theme: string; colorMode: string; hiddenSections: string[] }): Appearance {
  return {
    theme: themeEnum.catch('forest').parse(row.theme),
    colorMode: modeEnum.catch('system').parse(row.colorMode),
    hiddenSections: row.hiddenSections.filter((s): s is SectionId => sectionEnum.safeParse(s).success),
  }
}
