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
4. 編集を依頼する前に OpenCode 側で対象プロジェクトを選択してください。サイドバーは VS Code の作業フォルダーに自動追従しません。表示が狭い場合はサイドバーの幅を広げてください。

**再接続** は新しいリンクで接続します。**ブラウザー** は別のリンクを既定のブラウザーで開きます。**ターミナル** は最初のローカル作業フォルダーで CLI を起動します。フォルダーがない場合はホームディレクトリを使います。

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
