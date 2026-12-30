import { ColorMode, ColorTheme, RoleType } from '../api/enums'
import type { CurrentUserDto } from '../api/types'

export function currentUser(changes: Partial<CurrentUserDto> = {}): CurrentUserDto {
  return {
    id: 'u1',
    fullName: 'Ann Lee',
    email: 'ann@x.test',
    role: RoleType.Customer,
    colorTheme: ColorTheme.CaveWall,
    colorMode: ColorMode.Automatic,
    ...changes,
  }
}
