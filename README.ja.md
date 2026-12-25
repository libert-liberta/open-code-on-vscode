# Open Code On VSCode

[![Visual Studio Marketplace](https://img.shields.io/badge/Marketplace-Open%20Code%20On%20VSCode-007ACC)](https://marketplace.visualstudio.com/items?itemName=libert-liberta.open-code-on-vscode)
[![ビルドとテスト](https://github.com/libert-liberta/open-code-on-vscode/actions/workflows/ci.yml/badge.svg)](https://github.com/libert-liberta/open-code-on-vscode/actions/workflows/ci.yml)

[English](README.md) · Windows x64 · OpenCode V2 · MIT

VS Code でコードを見ながら、サイドバーで OpenCode の Web アプリを使えます。`opencode pair` でローカルの共有サービスに接続するため、ポート番号の設定は不要です。既存の会話の続きや新しいチャットを開けます。

個人が開発する非公式の拡張機能です。OpenCode および Microsoft の公式製品・公認プロジェクトではありません。

## はじめに

1. Windows 側に [OpenCode V2 CLI](https://opencode.ai/docs/) をインストールして、`opencode --version` を確認します。初版の対象は Windows x64、デスクトップ版 VS Code 1.94 以降、ローカルの作業フォルダーです。WSL 側だけに CLI をインストールした環境には対応していません。
2. [Marketplace で Open Code On VSCode を開く](https://marketplace.visualstudio.com/items?itemName=libert-liberta.open-code-on-vscode)か、`code --install-extension libert-liberta.open-code-on-vscode` を実行してインストールします。手元に `.vsix` がある場合はコマンドパレットの「拡張機能: VSIX からのインストール」から選択します。
3. 信頼できるフォルダーを開き、アクティビティバーのコード記号入りの吹き出しをクリックするか、**Open Code On VSCode: Open Sidebar** を実行します。
4. 0.2.0 ではサイドバーを開くと作業フォルダーごとに会話を作成または再開します。上部でフォルダー名・会話名・共有ファイルを確認してください。「連携先」から同じフォルダーの既存の会話または新しい会話を選べます。Web 画面内のタブだけを切り替えても連携先は変わりません。「再接続」で連携先に戻れます。

**ブラウザー** は別のリンクを既定のブラウザーで開きます。**ターミナル** は連携先のフォルダー、最初のローカルフォルダー、ホームディレクトリの順で起動場所を決めます。

## エディター連携（0.2.0）

信頼済みのローカルフォルダーでは、既定でアクティブなエディターの相対パスを連携先の会話に共有します。サイドバーを隠した後も更新されます。必要に応じて OpenCode が保存済みのファイルを読めます。キー入力、未保存の編集内容、質問を自動送信することはありません。複数のフォルダーを開いている場合は、フォルダーをまたいでファイルを切り替えると会話も切り替わります。フォルダー外、無題のエディター、`.env` や `.pem` など一部のファイルは除外しますが、すべての機密ファイルを判別できるわけではありません。

「ファイル共有」またはユーザー設定 `ocov.shareActiveFile` で全ウィンドウのパス共有を停止できます。`ocov.workspaceChat` をオフにすると従来の Web 画面に戻ります。OpenCode V2.6.7 の実験的なセッション指示 API を使用しています。パスは次の処理時にモデルに渡ることがあり、同じ会話を使う別のクライアントにも反映されます。連携解除や終了時に削除を試みますが、異常終了時には以前のパスが残る場合があります。共有をオフにしても過去の履歴は消えず、エージェントのファイルアクセス権限も変わりません。

## 使用量の表示（0.2.1）

リングは連携先の会話で直近に計測されたコンテキスト量とモデル上限の比率です。`131k · $8.45` は約 13 万 1 千トークンと、OpenCode が報告した累計料金 8.45 米ドルを表します。取得できた直下の子セッション（最大 100 件）も含みます。請求額とは異なる場合があります。マウスを重ねると正確な数値を確認でき、クリックすると再取得します。表示中は約 12 秒ごとに更新します。未取得の項目は「—」で表示します。対象の会話は「連携先」で変更してください。

### 回答別の料金（0.2.2）

Web 画面の下にある「直近の回答」を開くと、連携先の直近 200 メッセージから、完了した回答を最大 10 件まで表示します。所要時間、生成速度の目安、米ドルでの料金を確認できます。料金はツール呼び出しを含む回答内の各ステップを合計し、別の子セッションは含めません。料金が不明な場合は「—」を表示します。拡張機能はローカルでメッセージを読み、時刻と集計結果だけをサイドバーの料金欄に渡します。OpenCode の Web 画面内にある元の回答欄は変わりません。

## 設定とトラブル対応

`%LOCALAPPDATA%\Programs\OpenCode`、続いて `PATH` の絶対パスから `opencode.exe` を探します。別の場所を使う場合は、VS Code のユーザー設定 `ocov.executable` に信頼できる `opencode.exe` の絶対パスを指定して「再接続」を押してください。

接続できないときは Windows で `opencode service status` と `opencode api get /api/info` を実行し、`opencode pair` に対応した CLI か確認してください。接続先は IPv4 の `127.0.0.1` に限定しています。モデル、権限、利用料金、Web アプリの表示言語は OpenCode 側の設定に従います。ツールバーは日本語と英語に対応しています。

## プライバシー

サイドバーを開くとローカルの OpenCode サービスが起動することがあります。使い捨てのログインリンクを埋め込み画面または指定したブラウザーに渡します。リンクやログイン済みの画面は共有しないでください。拡張機能はリンクをログに記録せず、独自のテレメトリーも収集しません。プロンプトやファイル、ツールの出力を OpenCode や設定先の AI プロバイダーが処理する場合があります。送信前に対象プロジェクトと権限を確認してください。

## ビルド

Node.js 22 と npm を用意し、`npm ci`、`npm test`、`npm run package` の順に実行すると Windows x64 用 VSIX が生成されます。OpenCode CLI は別途インストールしてください。

## 制作と開発方針

このプロジェクトは **GPT Astra** を使って作成しました。**libert-liberta** による個人開発のため、プルリクエストなど、外部からの変更提案を受け付けない可能性が高いです。作業に着手する前に Issue でご相談ください。レビュー、返信、修正をお約束することはできません。不具合を報告する際は個人情報や認証情報を除いてください。

[MIT ライセンス](LICENSE)で配布します。
