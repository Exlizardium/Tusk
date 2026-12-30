type Handler = (...args: unknown[]) => void

export class FakeConnection {
  static current: FakeConnection | undefined

  url = ''
  starts = 0
  stops = 0
  private handlers = new Map<string, Handler>()
  private handleClose: () => void = () => {}
  private pending: { resolve: () => void; reject: (error: Error) => void } | undefined

  constructor() {
    FakeConnection.current = this
  }

  static forget() {
    FakeConnection.current = undefined
  }

  on(name: string, handler: Handler) {
    this.handlers.set(name, handler)
  }

  onclose(handler: () => void) {
    this.handleClose = handler
  }

  start() {
    this.starts++
    return new Promise<void>((resolve, reject) => {
      this.pending = { resolve, reject }
    })
  }

  stop() {
    this.stops++
    this.handleClose()
    return Promise.resolve()
  }

  accept() {
    this.pending?.resolve()
  }

  refuse() {
    this.pending?.reject(new Error('refused'))
  }

  drop() {
    this.handleClose()
  }

  receive(name: string, ...args: unknown[]) {
    const handler = this.handlers.get(name)
    if (!handler) throw new Error(`Nothing listens to ${name}.`)
    handler(...args)
  }
}

export class HubConnectionBuilder {
  private connection = new FakeConnection()

  withUrl(url: string) {
    this.connection.url = url
    return this
  }

  configureLogging() {
    return this
  }

  build() {
    return this.connection
  }
}

export const LogLevel = { None: 6 }
