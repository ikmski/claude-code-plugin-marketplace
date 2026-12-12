import { expect, mock, test } from 'claude-code/testing'
import type { On, SessionMeasureInput, UsageUnit } from 'claude-code'

const HOME = '/home/u'
const NOW = Date.UTC(2026, 11, 12, 3, 4, 5)
const PATH = `${HOME}/.local/state/claude-usage/2026-12-12/s1.jsonl`

const LIMITS = [
  { kind: 'five_hour', percentUsed: 23.5, resetsAt: '2026-12-12T05:00:00Z' },
  { kind: 'seven_day', percentUsed: 41, resetsAt: '2026-12-15T00:00:00Z' },
]

// 下側 (engine) の fs を 1 つのファイルだけ持つ記憶で答える
const world = (
  on: On,
  initial?: string,
  { env = {}, seed = {} }: { env?: Record<string, string>; seed?: Record<string, string> } = {},
) => {
  const files = new Map<string, { text: string; version: number }>()
  if (initial !== undefined) files.set(PATH, { text: initial, version: 1 })
  for (const [path, text] of Object.entries(seed)) files.set(path, { text, version: 1 })
  const writes: string[] = []
  mock.clock(on, { now: NOW })
  mock.env(on, { HOME, ...env })
  on('session.id', () => ({ value: 's1' }))
  on('session.cwd', () => ({ value: '/repo' }))
  on('fs.read', (_, e) => ({ value: files.get(e.path)?.text ?? '' }))
  on('fs.write', (_, e) => {
    const version = files.get(e.path)?.version ?? 0
    if (e.ifVersion !== undefined && e.ifVersion !== version) return { value: { isSet: false, version } }
    files.set(e.path, { text: e.text, version: version + 1 })
    writes.push(e.path)
    return { value: { isSet: true, version: version + 1 } }
  })
  return { files, writes }
}

const measure = (changed: UsageUnit[]): SessionMeasureInput => ({
  context: { window: 200_000 },
  rateLimits: LIMITS,
  cost: { usd: 1.25 },
  changed,
})

test('a moved rate limit is written as one JSON line', async ($, on) => {
  const { files } = world(on)
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.measure(measure(['rateLimits', 'cost']))

  const text = files.get(PATH)?.text ?? ''
  expect(text.endsWith('\n')).toBe(true)
  expect(JSON.parse(text)).toEqual({
    ts: '2026-12-12T03:04:05.000Z',
    sessionId: 's1',
    cwd: '/repo',
    rateLimits: LIMITS,
    cost: { usd: 1.25 },
  })
})

test('a later record is appended after what the file holds', async ($, on) => {
  const { files } = world(on, '{"old":1}\n')
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.measure(measure(['rateLimits']))

  const lines = (files.get(PATH)?.text ?? '').split('\n')
  expect(lines.length).toBe(3)
  expect(lines[0]).toBe('{"old":1}')
  expect(JSON.parse(lines[1] ?? '').sessionId).toBe('s1')
  expect(lines[2]).toBe('')
})

test('a measurement where only cost or context moved writes nothing', async ($, on) => {
  const { writes } = world(on)
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.measure(measure(['cost', 'context']))

  expect(writes).toEqual([])
})

const CONFIG = JSON.stringify({
  oauthAccount: {
    accountUuid: 'a-1',
    emailAddress: 'u@example.com',
    userRateLimitTier: 'default_claude_max_20x',
    displayName: 'U',
  },
})

test('the account from the login record goes with the record, three fields only', async ($, on) => {
  const { files } = world(on, undefined, { seed: { [`${HOME}/.claude.json`]: CONFIG } })
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.measure(measure(['rateLimits']))

  expect(JSON.parse(files.get(PATH)?.text ?? '').account).toEqual({
    accountUuid: 'a-1',
    emailAddress: 'u@example.com',
    userRateLimitTier: 'default_claude_max_20x',
  })
})

test('CLAUDE_CONFIG_DIR moves where the login record is read', async ($, on) => {
  const { files } = world(on, undefined, {
    env: { CLAUDE_CONFIG_DIR: '/cfg' },
    seed: { '/cfg/.claude.json': CONFIG },
  })
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.measure(measure(['rateLimits']))

  expect(JSON.parse(files.get(PATH)?.text ?? '').account?.accountUuid).toBe('a-1')
})

test('an unreadable login record leaves the account out and still writes', async ($, on) => {
  const { files } = world(on, undefined, { seed: { [`${HOME}/.claude.json`]: '{"oauthAccount":' } })
  on('session.measure', (_, e) => ({ changed: e.changed }))

  await $.session.measure(measure(['rateLimits']))

  const record = JSON.parse(files.get(PATH)?.text ?? '')
  expect(record.account).toBe(undefined)
  expect(record.sessionId).toBe('s1')
})
