---
name: commit
description: リポジトリの変更をコミットする。ユーザーが「コミット」「commit」と指示したときに発火する。
allowed-tools:
  - Bash(git:*)
  - Read
---

現在のリポジトリの変更をコミットしてください。

1. `git status` と `git diff --staged` で差分を自分で見直す（機密情報、デバッグの残り、依頼の範囲外の変更）。機密情報があれば中断する。
2. Conventional Commits 形式でコミットメッセージを書く。
3. 確認を待たずに `git commit` を実行し、`git log -1 --oneline` の結果を伝える。

利用者やプロジェクトにコミットの規約があれば、そちらを優先する。規約・機密情報チェック・安全対策の詳細は `${CLAUDE_PLUGIN_ROOT}/skills/helper/reference.md` を参照してください。
