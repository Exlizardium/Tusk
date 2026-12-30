import type {
  ColorMode,
  ColorTheme,
  LabelColor,
  RoleType,
  TicketChangeType,
  TicketCloseReason,
  TicketPriority,
  TicketSortColumn,
  TicketStatus,
} from './enums'

export type IsoDateString = string

export interface PagedResultDto<T> {
  items: T[]
  page: number
  pageSize: number
  totalCount: number
  totalPages: number
}

export interface PageQueryParams {
  page?: number
  pageSize?: number
}

export interface LoginDto {
  email: string
  password: string
}

export interface RegisterDto {
  firstName: string
  lastName: string
  email: string
  password: string
}

export interface ConfirmEmailDto {
  userId: string
  token: string
}

export interface ResendConfirmationDto {
  email: string
}

export interface ForgotPasswordDto {
  email: string
}

export interface ResetPasswordDto {
  userId: string
  token: string
  password: string
}

export interface ConfirmNewEmailDto {
  userId: string
  email: string
  token: string
}

export interface ProfileDto {
  firstName: string
  lastName: string
  email: string
}

export interface UpdateNameDto {
  firstName: string
  lastName: string
}

export interface ChangePasswordDto {
  currentPassword: string
  newPassword: string
}

export interface ChangeEmailDto {
  email: string
  currentPassword: string
}

export interface AuthResponseDto {
  token: string
  expiration: IsoDateString
}

export interface UserWithRoleDto {
  id: string
  fullName: string
  email: string
  role: RoleType | null
}

export interface CurrentUserDto extends UserWithRoleDto {
  colorTheme: ColorTheme
  colorMode: ColorMode
}

export interface UpdateAppearanceDto {
  colorTheme: ColorTheme
  colorMode: ColorMode
}

export interface SetUserRoleDto {
  role: RoleType
}

export interface UploadUsageDto {
  userId: string
  fullName: string
  email: string
  usedBytes: number
  limitBytes: number
  doubledUntil: IsoDateString | null
}

export interface UserQueryParams extends PageQueryParams {
  search?: string
  role?: RoleType
}

export interface ProjectDto {
  id: number
  version: number
  name: string
  description: string | null
  createdAt: IsoDateString
  createdById: string | null
}

export interface CreateProjectDto {
  name: string
  description?: string | null
}

export interface UpdateProjectDto {
  name: string
  description?: string | null
  version: number
}

export type ProjectQueryParams = PageQueryParams

export interface TicketDto {
  id: number
  version: number
  title: string
  description: string | null
  status: TicketStatus
  priority: TicketPriority
  createdAt: IsoDateString
  updatedAt: IsoDateString | null
  closedAt: IsoDateString | null
  closedById: string | null
  closedByName: string | null
  closeReason: TicketCloseReason | null
  customerId: string
  customerName: string
  assignedToId: string | null
  assignedToName: string | null
  projectId: number
  projectName: string
  labels: LabelDto[]
  attachments: AttachmentDto[]
}

export interface LabelDto {
  id: number
  name: string
  color: LabelColor
}

export interface LabelListItemDto extends LabelDto {
  ticketCount: number
}

export interface SaveLabelDto {
  name: string
  color: LabelColor
}

export interface TicketChangeDto {
  id: number
  type: TicketChangeType
  createdAt: IsoDateString
  userId: string
  userName: string
  from: string | null
  fromName: string | null
  to: string | null
  toName: string | null
}

export interface CreateTicketDto {
  title: string
  description?: string | null
  priority: TicketPriority
  attachmentIds?: string[]
}

export interface UpdateTicketContentDto {
  title: string
  description?: string | null
  version: number
  attachmentIds?: string[] | null
}

export interface UpdateTicketStatusDto {
  status: TicketStatus
}

export interface UpdateTicketPriorityDto {
  priority: TicketPriority
}

export interface AssignableUserDto {
  id: string
  fullName: string
  email: string | null
}

export interface AssignTicketDto {
  assignedToId: string
}

export interface CloseTicketDto {
  reason: TicketCloseReason
}

export interface TicketQueryParams extends PageQueryParams {
  status?: TicketStatus
  priority?: TicketPriority
  assignedToId?: string
  labelId?: number
  unassigned?: boolean
  excludeClosed?: boolean
  sortBy?: TicketSortColumn
  descending?: boolean
}

export interface AttachmentDto {
  id: string
  fileName: string
  contentType: string
  size: number
}

export interface CommentDto {
  id: number
  ticketId: number
  userId: string
  userName: string
  message: string
  createdAt: IsoDateString
  updatedAt: IsoDateString | null
  attachments: AttachmentDto[]
}

export interface CreateCommentDto {
  message: string
  attachmentIds?: string[]
}

export interface UpdateCommentDto {
  message: string
}
