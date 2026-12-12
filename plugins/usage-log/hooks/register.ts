import type { EngineInterface, Register, SessionMeasureInput } from 'claude-code'

const LOG_DIR = '.local/state/claude-usage'

// $.fs.write は全体の書き換えしかない。ファイルをセッション×日 (UTC) で分けて書き手を 1 セッションに限り、
// それでも同じ ID が二重に動く場合 (resume など) に備えて ifVersion で書き、取られたら読み直す。
const ATTEMPTS = 3

export type UsageRecord = {
  ts: string
  sessionId: string
  cwd: string
  rateLimits: SessionMeasureInput['rateLimits']
  cost?: SessionMeasureInput['cost']
}

export const logPath = (home: string, sessionId: string, ts: string): string =>
  `${home}/${LOG_DIR}/${ts.slice(0, 10)}/${sessionId}.jsonl`

// まず無いものとして作り (ifVersion 0)、外れたら miss が返す version で読み直して書く。
// 読んでから書くまでに他が書けば version が変わって外れるので、その行は失われない。
const append = async ($: EngineInterface, path: string, line: string): Promise<void> => {
  let head = ''
  let version = 0
  for (let i = 0; i < ATTEMPTS; i++) {
    const result = await $.fs.write(path, head + line, { ifVersion: version })
    if (result.isSet) return
    version = result.version
    const text = await $.fs.read(path)
    head = text === '' || text.endsWith('\n') ? text : `${text}\n`
  }
  throw new Error(`${path}: another writer kept changing it`)
}

export const register: Register = (on) => {
  on('session.measure', { changed: 'rateLimits' }, async ($, e, next) => {
    const result = await next(e)
    try {
      const home = await $.env.get('HOME')
      if (home === undefined) throw new Error('HOME is unset')
      const record: UsageRecord = {
        ts: new Date(await $.clock.now()).toISOString(),
        sessionId: await $.session.id(),
        cwd: await $.session.cwd(),
        rateLimits: e.rateLimits,
        ...(e.cost === undefined ? {} : { cost: e.cost }),
      }
      await append($, logPath(home, record.sessionId, record.ts), `${JSON.stringify(record)}\n`)
    } catch (error) {
      $.ui.log(`usage-log: ${error instanceof Error ? error.message : String(error)}`)
    }
    return result
  })
}
