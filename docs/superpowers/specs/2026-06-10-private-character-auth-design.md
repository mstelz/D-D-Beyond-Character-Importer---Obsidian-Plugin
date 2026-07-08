# Private Character Auth — Design Spec
Date: 2026-06-10

## Context

The plugin currently only works with public D&D Beyond characters. Users with private characters (the default privacy setting for most accounts) have no way to import them. This spec adds a login flow so users can authenticate with D&D Beyond and import their private sheets using the same URL/ID entry flow that exists today.

---

## Architecture

Three targeted changes to `main.ts`, no new files:

1. **Settings** — add `cobaltSession: string` (default `""`)
2. **Login function** — `openLoginWindow()` opens an Electron `BrowserWindow` to capture the session cookie
3. **API layer** — `requestUrl()` gains a `Cookie` header and 401/403 handling

---

## Settings

Add one field to `DnDBeyondImporterSettings`:

```typescript
cobaltSession: string;  // D&D Beyond cobalt-session cookie value, empty when not authenticated
```

Default: `""`. Persisted to `data.json` via existing `saveSettings()`. No encryption — consistent with how other Obsidian plugins store API keys/tokens.

---

## Login Flow

`openLoginWindow()` is a method on `DnDBeyondImporterPlugin`:

1. Uses `require('electron')` to construct a `BrowserWindow` (modal, sized for comfortable login)
2. Loads `https://www.dndbeyond.com/login`
3. On each `did-navigate` event, calls `win.webContents.session.cookies.get({ name: 'cobalt-session' })`
4. When the cookie is present: store its value in `settings.cobaltSession`, call `saveSettings()`, close the window, show a `Notice("Logged in to D&D Beyond")`
5. If the user closes the window manually before logging in: no-op, settings unchanged

No separate modal class needed — the Electron window is the UI.

---

## API Layer

The existing `requestUrl()` call in the character fetch function gains a conditional `Cookie` header:

```typescript
headers: {
  'Accept': 'application/json',
  ...(this.settings.cobaltSession
    ? { 'Cookie': `cobalt-session=${this.settings.cobaltSession}` }
    : {})
}
```

**401/403 handling**: If the response status is 401 or 403, the plugin:
1. Clears `settings.cobaltSession` and saves settings
2. Shows `Notice("D&D Beyond session expired — please log in again in Settings")`
3. Throws to abort the import/refresh (same path as other fetch errors today)

This applies to both the import flow and the in-note refresh button.

---

## Settings UI

Add to `DnDBeyondSettingTab`:

- **Status line**: "D&D Beyond: Logged in" or "D&D Beyond: Not logged in" (read-only text)
- **Button**: "Log in to D&D Beyond" (when not authenticated) or "Log out" (when authenticated)
  - Log in → calls `openLoginWindow()`
  - Log out → clears `settings.cobaltSession`, saves, re-renders the settings tab

---

## What Doesn't Change

- Import flow (URL/ID entry modal) — identical
- In-note refresh button — identical, gains auth header transparently
- Public character support — still works, cookie header is only added when session exists

---

## Verification

1. **Login happy path**: Open Settings → click "Log in" → D&D Beyond window opens → log in → window closes → status shows "Logged in"
2. **Private character import**: Enter a private character URL → imports successfully
3. **Public character still works**: Import a public character while logged in → still works
4. **Session expiry**: Clear `cobaltSession` in `data.json` manually → attempt import → gets 401 → notice shown, no crash
5. **Log out**: Click "Log out" in settings → status resets to "Not logged in" → import of private character fails with 401 notice
6. **User closes login window early**: No settings change, no error
