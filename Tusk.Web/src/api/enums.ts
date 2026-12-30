export const RoleType = {
  Customer: 0,
  Agent: 1,
  Admin: 2,
} as const
export type RoleType = (typeof RoleType)[keyof typeof RoleType]

export const TicketStatus = {
  Open: 0,
  InProgress: 1,
  Closed: 3,
} as const
export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus]

export const TicketPriority = {
  Low: 0,
  Medium: 1,
  High: 2,
  Critical: 3,
} as const
export type TicketPriority = (typeof TicketPriority)[keyof typeof TicketPriority]

export const TicketCloseReason = {
  Fixed: 0,
  Duplicate: 1,
  WontFix: 2,
  CannotReproduce: 3,
  NoResponse: 4,
} as const
export type TicketCloseReason = (typeof TicketCloseReason)[keyof typeof TicketCloseReason]

export const TicketChangeType = {
  Title: 0,
  Description: 1,
  Files: 2,
  Status: 3,
  Priority: 4,
  Assignee: 5,
  Closed: 6,
  Reopened: 7,
  LabelAdded: 8,
  LabelRemoved: 9,
} as const
export type TicketChangeType = (typeof TicketChangeType)[keyof typeof TicketChangeType]

export const LabelColor = {
  Clay: 0,
  Ochre: 1,
  Moss: 2,
  Pine: 3,
  River: 4,
  Violet: 5,
  Berry: 6,
  Stone: 7,
} as const
export type LabelColor = (typeof LabelColor)[keyof typeof LabelColor]

export const ColorTheme = {
  CaveWall: 0,
  MammothFur: 1,
  Pitfire: 2,
} as const
export type ColorTheme = (typeof ColorTheme)[keyof typeof ColorTheme]

export const ColorMode = {
  Automatic: 0,
  Light: 1,
  Dark: 2,
} as const
export type ColorMode = (typeof ColorMode)[keyof typeof ColorMode]

export const roleLabels: Record<RoleType, string> = {
  [RoleType.Customer]: 'Customer',
  [RoleType.Agent]: 'Agent',
  [RoleType.Admin]: 'Admin',
}

export const ticketStatusLabels: Record<TicketStatus, string> = {
  [TicketStatus.Open]: 'Open',
  [TicketStatus.InProgress]: 'In progress',
  [TicketStatus.Closed]: 'Closed',
}

export const ticketPriorityLabels: Record<TicketPriority, string> = {
  [TicketPriority.Low]: 'Low',
  [TicketPriority.Medium]: 'Medium',
  [TicketPriority.High]: 'High',
  [TicketPriority.Critical]: 'Critical',
}

export const ticketCloseReasonLabels: Record<TicketCloseReason, string> = {
  [TicketCloseReason.Fixed]: 'Fixed',
  [TicketCloseReason.Duplicate]: 'Duplicate',
  [TicketCloseReason.WontFix]: "Won't fix",
  [TicketCloseReason.CannotReproduce]: 'Cannot reproduce',
  [TicketCloseReason.NoResponse]: 'No response',
}

export const labelColorNames: Record<LabelColor, string> = {
  [LabelColor.Clay]: 'Clay',
  [LabelColor.Ochre]: 'Ochre',
  [LabelColor.Moss]: 'Moss',
  [LabelColor.Pine]: 'Pine',
  [LabelColor.River]: 'River',
  [LabelColor.Violet]: 'Violet',
  [LabelColor.Berry]: 'Berry',
  [LabelColor.Stone]: 'Stone',
}

export const colorThemeLabels:Record<ColorTheme, string> = {
  [ColorTheme.CaveWall]: 'Cave wall',
  [ColorTheme.MammothFur]: 'Mammoth fur',
  [ColorTheme.Pitfire]: 'Pitfire',
}

export const colorModeLabels: Record<ColorMode, string> = {
  [ColorMode.Automatic]: 'Automatic',
  [ColorMode.Light]: 'Light',
  [ColorMode.Dark]: 'Dark',
}

export const labelColorValues = Object.values(LabelColor)
export const colorThemeValues = Object.values(ColorTheme)
export const colorModeValues = Object.values(ColorMode)
export const roleValues = Object.values(RoleType)
export const ticketStatusValues = Object.values(TicketStatus)
export const ticketPriorityValues = Object.values(TicketPriority)
export const ticketCloseReasonValues = Object.values(TicketCloseReason)

export const ticketSortColumns = ['title', 'status', 'priority', 'project', 'customer', 'assignedTo', 'created'] as const

export type TicketSortColumn = (typeof ticketSortColumns)[number]
