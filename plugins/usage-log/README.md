# usage-log

Claude Code の利用枠（5 時間・週）の使用率とリセット時刻を、セッションごとに JSON Lines で残す mod。
どのセッション（作業ディレクトリ）で使っていたかも一緒に残すので、後から時系列で見られる。

user scope で入れ、どのセッションでも記録する。コマンドや画面は持たない。

## 書き出し先

```
~/.local/state/claude-usage/<YYYY-MM-DD>/<セッション ID>.jsonl
```

- 日付は記録した時刻の UTC の日付。セッションが日をまたぐと次のファイルに移る
- 書くのは `session.measure` の `changed` に `rateLimits` が入るときだけ（使用率が 1 ポイント動いた、
  ウィンドウが現れた・消えた、利用枠の状態が変わった）。サブスクリプション（Pro / Max）でないと届かない
- 利用枠の % はアカウント全体の値なので、並行するセッションから同じ値が重複して記録される。集計側で
  `rateLimits` の値とリセット時刻で重複を落とす

## 1 行の形

```json
{"ts":"2026-12-12T03:04:05.000Z","sessionId":"…","cwd":"/home/u/develop/repo","account":{"accountUuid":"…","emailAddress":"u@example.com","userRateLimitTier":"default_claude_max_20x"},"rateLimits":[{"kind":"five_hour","percentUsed":23.5,"resetsAt":"2026-12-12T05:00:00Z"},{"kind":"seven_day","percentUsed":41,"resetsAt":"2026-12-15T00:00:00Z"}],"cost":{"usd":1.25}}
```

- `account`: ログインの記録（`~/.claude.json`、`CLAUDE_CONFIG_DIR` があればその下の `.claude.json`）の
  `oauthAccount` から `accountUuid` / `emailAddress` / `userRateLimitTier` を写したもの。サーバーに確かめた値では
  なく、書き換えの途中などで読めなかった行には無い。ファイルの形は公開の仕様ではないので、Claude Code の更新で
  取れなくなることがある
- `rateLimits`: Claude Code が渡す値をそのまま残す。`kind` は `five_hour` / `seven_day`（gateway では
  `spend_limit` も）。片方だけのことも、空のこともある
- `cost`: そのセッションのそれまでの累計の見積もり（USD、請求額ではない）。Claude Code が持たないときは無い

## 集計の例

```sh
cat ~/.local/state/claude-usage/*/*.jsonl | jq -c '{ts, cwd} + (.rateLimits[] | {kind, percentUsed, resetsAt})'
```
