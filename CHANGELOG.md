# Changelog

## 0.4.1

- Select the source session explicitly and recheck its directory. Offer to link sessions already in the workspace.

## 0.4.0

- Move the displayed session to another project directory with confirmation. Restore workspace-only context sharing and remove pinning and automatic following.

## 0.3.3

- Pin an existing OpenCode chat per workspace folder, including chats from other projects. Restore the pin on reconnect and pause sharing if the pinned chat is unavailable.

## 0.3.2

- Follow the displayed session for context sharing by default, including across projects. Reset terminal approval on switches. Disable `ocov.followSession` to pin sharing to the workspace chat.

## 0.3.1

- Refresh token and cost totals when the visible session changes or the sidebar reopens. Keep editor sharing bound to the explicitly linked chat.

## 0.3.0

- Share the primary selection (including unsaved text), cursor and workspace diagnostics by default in linked chats.
- Review the last failed terminal command's output before sharing. Automatic sharing is opt-in.
- Send context via local HTTP instead of command-line arguments. The context toggle clears all four integrations.

## 0.2.2

- Show the most recent reply's duration, generation speed and reported USD cost below the linked chat. Expand it for recent history.

## 0.2.1

- Show the linked session's context ring, token count and cumulative USD cost in the sidebar.

## 0.2.0

- Link a chat to a trusted local workspace folder. Choose an existing chat or create a new one.
- Share the active editor's relative path by default. Toggle sharing from the sidebar or user settings.

## 0.1.0

- Open the local OpenCode V2 web app in a VS Code sidebar on Windows x64.
- Reconnect, open a browser, or launch the CLI from the English or Japanese toolbar.
- Detect the CLI automatically or configure `ocov.executable`.
