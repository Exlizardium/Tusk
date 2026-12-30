import { ColorMode, ColorTheme, colorModeValues, colorThemeValues } from './api/enums'
import type { UpdateAppearanceDto } from './api/types'

const STORAGE_KEY = 'tusk.appearance'

export function toAppearance(saved: Partial<UpdateAppearanceDto> | null | undefined): UpdateAppearanceDto {
  return {
    colorTheme: colorThemeValues.find((value) => value === saved?.colorTheme) ?? ColorTheme.CaveWall,
    colorMode: colorModeValues.find((value) => value === saved?.colorMode) ?? ColorMode.Automatic,
  }
}

export function readDeviceAppearance(): UpdateAppearanceDto {
  try {
    return toAppearance(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Partial<UpdateAppearanceDto> | null)
  } catch {
    return toAppearance(null)
  }
}

export function saveDeviceAppearance(appearance: UpdateAppearanceDto) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance))
  } catch {
    return
  }
}
