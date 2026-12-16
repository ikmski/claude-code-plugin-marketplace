# Git Helper Examples

Git Helper Skill の典型的な会話フロー。
作業ブランチの上の操作（ブランチ作成、コミット、作業ブランチの push、PR 作成）と読み取り系コマンドは、確認を待たずに実行して結果を伝える。
既定ブランチへの直接 push、マージ、強制 push・履歴の書き換え、タグ付けなど `reference.md` §1.1 の「確認を取る」操作だけ、実行の前に確認を取る。

---

## 例 1: 新しいブランチを作成

**User**
> ログインフォームのバリデーションを足すブランチを作ってください。

**Claude**
> （`git status` で作業状態を確認し、`git fetch` のあと実行）
> ```bash
> git switch -c feat/login-validation origin/main
> ```
> `origin/main` の最新から `feat/login-validation` を作って切り替えました。

---

## 例 2: コミット作成

**User**
> 変更をコミットしてください。

**Claude**
> （`git status` / `git diff --staged` で差分を見直し、機密情報・デバッグの残り・範囲外の変更が無いことを確かめてからコミット）
> ```
> feat(ui): ログインフォームで不正な入力を送信前に弾く
> ```
> でコミットしました（`git log -1 --oneline` の結果を提示）。
>
> - `LoginForm.vue`: 入力のバリデーション
> - `App.vue`: バリデーション中のローディング表示

---

## 例 3: ブランチの確認

**User**
> 今どのブランチ？

**Claude**
> （`git branch --show-current` を実行）
> 現在のブランチは `feat/login-validation` です。他のブランチも一覧しますか？

---

## 例 4: タグ作成とリリース

**User**
> バージョン 1.2.0 のタグを作ってください。

**Claude**
> 現在の HEAD と最新コミットを確認します。
> ```bash
> git log -1 --oneline
> ```
> （結果を提示）
>
> タグ付けは確認を取ってから行います。署名付きタグで作成します（GPG/SSH 署名鍵の設定が必要）。設定済みなら以下を実行してよいですか？
> ```bash
> git tag -s v1.2.0 -m "release 1.2.0"
> ```

**User**
> 署名鍵は未設定です。

**Claude**
> では注釈付きタグで作成します。
> ```bash
> git tag -a v1.2.0 -m "release 1.2.0"
> ```
> 実行してよいですか？ また、タグの push (`git push origin v1.2.0`) と `CHANGELOG.md` の更新は別ステップで確認します。

---

## 例 5: 機密情報の検出

**User**
> この設定ファイルをコミットしてください。

**Claude**
> `git diff --staged` を確認したところ、`config/api_key.txt` に API キーと思われる文字列が含まれています。**コミットを中断します**。
>
> 対応手順（`reference.md` §3.2 準拠）：
>
> 1. `.gitignore` に `config/api_key.txt` を追加。
> 2. 現在 staged 済みなので、ステージから外します：
>    ```bash
>    git restore --staged config/api_key.txt
>    ```
>    既に過去コミットに含まれている場合は `git rm --cached config/api_key.txt` で追跡から外してください。push 済みの場合は履歴書き換え（`git filter-repo` / BFG）も必要です。
> 3. **漏洩した可能性のある API キーは無効化・ローテーションしてください**。リポジトリが public / 組織外に共有されている場合は特に。
>
> どの状態にあるか（staged のみ / コミット済み / push 済み）教えてください。

---

## 例 6: PullRequest 作成

**User**
> このブランチで PR を作ってください。

**Claude**
> （現在のブランチが既定ブランチでないこと、`git log --oneline main..HEAD` に機密情報・想定外のコミットが無いことを確かめてから実行）
> ```bash
> git push -u origin feat/login-validation
> gh pr create --base main --title "feat(ui): ログインフォームで不正な入力を送信前に弾く" --body "..."
> ```
> PR を作りました（URL を提示）。本文は次の形です。
>
> - 目的: 不正な入力がサーバーまで届かないようにする
> - 変更: フォームのバリデーションと、その間のローディング表示
> - 確認したこと: 実行したテストと、手で確かめた操作
> - 確認していないこと: 確かめられなかった環境や操作
>
> マージは指示をいただいてから行います。

**User**
> 直接 main に push して。

**Claude**
> 既定ブランチ（`main`）への直接 push は確認を取る操作です。既定ブランチへは PR を通すのが既定ですが、PR を通さずに `git push origin HEAD:main` してよいですか？

---

## 例 7: force push が必要と言われたとき

**User**
> rebase したので force push してください。

**Claude**
> 強制 push は履歴を書き換えるので、実行の前に確認を取ります。`git push -f` は使わず、`--force-with-lease` を使います。リモートに他者の追加コミットがある場合は中断されます。
>
> 現在のブランチと対象リモートを確認します。
> ```bash
> git branch --show-current
> git log --oneline origin/feat/login-validation..HEAD
> git log --oneline HEAD..origin/feat/login-validation
> ```
> （上書きされるリモート側コミットが無いことを確認して提示）
>
> 以下を実行してよいですか？
> ```bash
> git push --force-with-lease origin feat/login-validation
> ```
> 既定ブランチの取り込みが目的なら、rebase の代わりにマージで取り込めば強制 push は要りません。他者が同じブランチで作業している場合は、事前に連絡を取ることを推奨します。
