# Open Code On VSCode

[![Visual Studio Marketplace](https://img.shields.io/badge/Marketplace-Open%20Code%20On%20VSCode-007ACC)](https://marketplace.visualstudio.com/items?itemName=libert-liberta.open-code-on-vscode)
[![Build and test](https://github.com/libert-liberta/open-code-on-vscode/actions/workflows/ci.yml/badge.svg)](https://github.com/libert-liberta/open-code-on-vscode/actions/workflows/ci.yml)

[日本語](README.ja.md) · Windows x64 · OpenCode V2 · MIT

Use the OpenCode web app in the VS Code sidebar alongside your editor. This independent extension connects to the local OpenCode service through `opencode pair`. You can continue an existing session, start a chat, or open the same service in your browser without configuring a port.

This is an unofficial personal project. It is not affiliated with or endorsed by OpenCode or Microsoft.

## Getting started

1. Install [OpenCode V2 CLI](https://opencode.ai/docs/) on Windows and check `opencode --version`. The initial release targets Windows x64, desktop VS Code 1.94+ and a local workspace. A WSL-only CLI installation is insufficient.
2. Install [Open Code On VSCode](https://marketplace.visualstudio.com/items?itemName=libert-liberta.open-code-on-vscode) from the Marketplace or run `code --install-extension libert-liberta.open-code-on-vscode`. For a local `.vsix`, run **Extensions: Install from VSIX...** in the Command Palette and select the package.
3. Open a trusted folder. Click the chat bubble with code brackets in the Activity Bar or run **Open Code On VSCode: Open Sidebar**.
4. Opening the sidebar creates or resumes a linked chat for the active local workspace folder. Use **Link chat** to choose the startup chat. **Reconnect** returns to it. Check **Share to** after switching tabs.

**Browser** opens a separate link in your default browser. **Terminal** starts the CLI in the linked folder, first local folder or home directory.

## Pin an existing chat (0.3.3)

1. Open the chat in the sidebar. Chats created on desktop and in other projects are supported.
2. Select **Pin this chat**, verify the source folder, chat title, working directory and ID, then choose **Pin**.
3. Check **Pinned** above the chat. Context keeps going to that chat when you view another one. Usage tracks the displayed chat.

VS Code remembers the ID per folder in workspace state and reopens it on reconnect. Pinning preserves the original session, history, costs and OpenCode working directory. Sharing pauses if the pin cannot be restored. **Unpin** resumes the `ocov.followSession` setting. **Context sharing** can stop sharing while retaining the pin.

## Editor, Problems and terminal context (0.3.0)

Opening the sidebar in a trusted local folder links the chat to that folder. Context continues to update while the view is hidden. Switching workspace roots switches chats. Updates do not submit a prompt. Check the sidebar summary before asking a question.

| User setting | Default | What is shared |
| --- | --- | --- |
| `ocov.shareActiveFile` | `true` | Relative file path and unsaved status (`*`). Master switch for **all** context below. |
| `ocov.shareSelection` | `true` | Primary range and up to 2,000 selected characters, **including unsaved text**. Deselect to clear. |
| `ocov.shareCursor` | `true` | Line and UTF-16 column, both starting at 1. |
| `ocov.shareProblems` | `true` | Up to eight errors/warnings in the linked folder, prioritizing the active file. Diagnostic text is limited to 250 characters per item. |
| `ocov.terminalOutput` | `confirm` | Latest failed command in the linked folder, up to 1,500 trailing characters. `off` disables capture; `auto` shares failures without review. |

Run a command after opening the sidebar in a VS Code integrated terminal with [shell integration](https://code.visualstudio.com/docs/terminal/shell-integration). The shell must report a local working directory and a nonzero exit code. Choose **Terminal error** to review the output, then **Share with chat** or **Clear**. Closing the dialog does not approve sharing. Use the same button to clear a shared failure. A successful command does not clear the last failure. No historical scrollback is read.

Use **Context sharing** to toggle the master switch across windows. Turn off `ocov.workspaceChat` for the standalone web view. Untitled editors, files outside the folder and some sensitive names such as `.env` and `.pem` are skipped. Redaction cannot catch every secret. Keep sensitive text out of selections, diagnostics and shared output. Context goes to the local OpenCode session via its experimental instructions API and can reach the model on its next step, including in a running task. Other clients of that session share this context. Cleanup is attempted on unlink and shutdown; a crash may leave previous context in the session. Turning sharing off does not erase history or restrict file access.

## Usage meter (0.2.1)

The ring shows the displayed chat's latest measured context as a percentage of the model limit. `131k · $8.45` means about 131,000 context tokens and $8.45 in cumulative costs reported by OpenCode, including up to 100 direct child sessions when available. It is not an invoice. Hover for the session title and exact counts, or click to refresh. The meter refreshes on session changes, on reopening the sidebar and every 12 seconds while visible. A dash means a reading is unavailable.

The extension serves the web app's entry page on a temporary loopback port to observe the active session ID. The app connects directly to OpenCode. If this fails to start, only the linked session is measured. Reply history is hidden outside the linked chat.

**Since 0.3.2, `ocov.followSession` defaults to true.** Selections, cursor and diagnostics follow the displayed session, including chats in other projects. Cross-project context includes the absolute source workspace path. Sharing pauses when the session cannot be identified. On switching sessions, the extension attempts to clear the previous context and resets terminal output and approval. Disable `ocov.followSession` to keep sharing with the linked chat.

### Reply costs (0.2.2)

Below the web app, expand **Last reply** to see elapsed time, estimated generation speed and USD cost for up to ten completed replies from the last 200 messages in the linked chat. Each amount sums the assistant steps for that turn, including tool calls. Separate child sessions are excluded. A dash means missing cost data. The extension reads messages locally to compute the figures and sends only times and formatted statistics to the sidebar. The built-in message footers inside the OpenCode web app are unchanged.

## Configuration and troubleshooting

The extension looks for `opencode.exe` in `%LOCALAPPDATA%\Programs\OpenCode` and then in absolute directories on `PATH`. To override detection, set `ocov.executable` in your VS Code **User** settings to the absolute path of a trusted `opencode.exe`, then click **Reconnect**.

If connection fails, run `opencode service status` and `opencode api get /api/info` in Windows. Confirm that your CLI supports `opencode pair`. The extension accepts only local IPv4 loopback pairing links. OpenCode controls model access, permissions, provider charges and the web app's language. Toolbar labels support English and Japanese.

## Privacy

Opening the view may start the local OpenCode service. A one-time sign-in link is passed to the embedded web app or, on request, your browser. Treat links and signed-in windows as private. The extension does not log pairing links or collect telemetry. OpenCode and configured providers may process prompts, files and tool output. Review the selected project and permissions before submitting a request.

## Build from source

Use Node.js 22 and npm. Run `npm ci`, `npm test`, then `npm run package` to produce a Windows x64 VSIX. Only the compiled extension, resources and documentation are needed at runtime. The OpenCode CLI is installed separately.

## Authorship and contributions

This project was created with **GPT Astra**. It is maintained as a personal project by **libert-liberta**. Pull requests and other unsolicited contributions are unlikely to be accepted. Please ask in an issue before investing time in a change. Reviews, replies and fixes are not guaranteed. Please remove private information from bug reports.

Released under the [MIT License](LICENSE).
