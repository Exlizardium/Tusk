import { describe, expect, it } from 'vitest'
import {
  ColorMode,
  ColorTheme,
  LabelColor,
  RoleType,
  TicketChangeType,
  TicketCloseReason,
  TicketPriority,
  TicketStatus,
  roleValues,
  ticketCloseReasonValues,
  ticketPriorityValues,
  ticketStatusValues,
} from './enums'

describe('enum wire values match the backend', () => {
  it('RoleType', () => {
    expect(RoleType).toEqual({ Customer: 0, Agent: 1, Admin: 2 })
  })

  it('TicketStatus keeps the gap left by the removed Solved = 2', () => {
    expect(TicketStatus).toEqual({ Open: 0, InProgress: 1, Closed: 3 })
  })

  it('TicketPriority', () => {
    expect(TicketPriority).toEqual({ Low: 0, Medium: 1, High: 2, Critical: 3 })
  })

  it('TicketCloseReason', () => {
    expect(TicketCloseReason).toEqual({ Fixed: 0, Duplicate: 1, WontFix: 2, CannotReproduce: 3, NoResponse: 4 })
  })

  it('TicketChangeType', () => {
    expect(TicketChangeType).toEqual({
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
    })
  })

  it('LabelColor', () => {
    expect(LabelColor).toEqual({ Clay: 0, Ochre: 1, Moss: 2, Pine: 3, River: 4, Violet: 5, Berry: 6, Stone: 7 })
  })

  it('ColorTheme and ColorMode', () => {
    expect(ColorTheme).toEqual({ CaveWall: 0, MammothFur: 1, Pitfire: 2 })
    expect(ColorMode).toEqual({ Automatic: 0, Light: 1, Dark: 2 })
  })

  it('value lists are in declaration order for dropdowns', () => {
    expect(roleValues).toEqual([0, 1, 2])
    expect(ticketStatusValues).toEqual([0, 1, 3])
    expect(ticketPriorityValues).toEqual([0, 1, 2, 3])
    expect(ticketCloseReasonValues).toEqual([0, 1, 2, 3, 4])
  })
})
