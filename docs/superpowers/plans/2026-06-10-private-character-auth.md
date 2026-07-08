# Private Character Auth Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Allow users to log in to D&D Beyond via an Electron browser window so they can import private character sheets using the same URL/ID flow that exists today.

**Architecture:** Store the captured `cobalt-session` cookie in plugin settings (`data.json`). Inject it as a `Cookie` header on every character API request. On 401/403, clear the stored cookie and show a re-login notice.

**Tech Stack:** TypeScript, Obsidian Plugin API, Electron (`@electron/remote` for `BrowserWindow` + session cookies)

---

## Files Modified

- `main.ts` — all code changes (settings interface, login window function, API layer, settings UI)
- `esbuild.config.mjs` — add `@electron/remote` to externals so it isn't bundled

---

## Task 1: Extend Settings

**Files:**
- Modify: `main.ts:12-21` (interface)
- Modify: `main.ts:190-198` (defaults)

- [ ] **Step 1: Add `cobaltSession` to the settings interface**

Replace lines 12-21 in `main.ts`:

```typescript
interface DnDBeyondImporterSettings {
	outputFolder: string;
	includeSpells: boolean;
	includeEquipment: boolean;
	includeFeatures: boolean;
	includeBackstory: boolean;
	// 5etools integration (disabled by default)
	fiveEtoolsEnabled: boolean;
	fiveEtoolsBaseUrl: string;
	cobaltSession: string;
}
```

- [ ] **Step 2: Add the default value**

Replace lines 190-198 in `main.ts`:

```typescript
const DEFAULT_SETTINGS: DnDBeyondImporterSettings = {
	outputFolder: "Characters",
	includeSpells: true,
	includeEquipment: true,
	includeFeatures: true,
	includeBackstory: true,
	fiveEtoolsEnabled: false,
	fiveEtoolsBaseUrl: "https://5e.tools",
	cobaltSession: "",
};
```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
cd /home/mike/Development/D-D-Beyond-Character-Importer---Obsidian-Plugin
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add main.ts
git commit -m "feat: add cobaltSession to settings interface and defaults"
```

---

## Task 2: Add Login Window

**Files:**
- Modify: `esbuild.config.mjs:18-33` (externals)
- Modify: `main.ts:1076-1079` (insert new method after `saveSettings`)

- [ ] **Step 1: Add `@electron/remote` to esbuild externals**

Replace the `external` array in `esbuild.config.mjs` (lines 18-33):

```javascript
  external: [
    "obsidian",
    "electron",
    "@electron/remote",
    "@codemirror/autocomplete",
    "@codemirror/collab",
    "@codemirror/commands",
    "@codemirror/language",
    "@codemirror/lint",
    "@codemirror/search",
    "@codemirror/state",
    "@codemirror/view",
    "@lezer/common",
    "@lezer/highlight",
    "@lezer/lr",
    ...builtins,
  ],
```

- [ ] **Step 2: Add `openLoginWindow()` after `saveSettings` (after line 1078)**

Insert the following method between `saveSettings` and `importCharacter` in `main.ts`:

```typescript
	async openLoginWindow(): Promise<void> {
		// @ts-ignore — @electron/remote is initialized by Obsidian's main process
		const { BrowserWindow } = require("@electron/remote") as {
			BrowserWindow: new (opts: Record<string, unknown>) => {
				loadURL(url: string): void;
				close(): void;
				webContents: {
					session: {
						cookies: {
							on(
								event: "changed",
								cb: (
									e: unknown,
									cookie: { name: string; value: string },
									cause: unknown,
									removed: boolean
								) => void
							): void;
						};
					};
				};
			};
		};

		const win = new BrowserWindow({
			width: 900,
			height: 700,
			title: "Log in to D&D Beyond",
			webPreferences: {
				nodeIntegration: false,
				contextIsolation: true,
			},
		});

		win.loadURL("https://www.dndbeyond.com/login");

		win.webContents.session.cookies.on(
			"changed",
			async (_e, cookie, _cause, removed) => {
				if (cookie.name === "cobalt-session" && !removed) {
					this.settings.cobaltSession = cookie.value;
					await this.saveSettings();
					new Notice("✅ Logged in to D&D Beyond");
					win.close();
				}
			}
		);
	}

```

- [ ] **Step 3: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 4: Commit**

```bash
git add main.ts esbuild.config.mjs
git commit -m "feat: add openLoginWindow() using Electron BrowserWindow and cobalt-session cookie capture"
```

---

## Task 3: Authenticate API Calls

**Files:**
- Modify: `main.ts:1092-1097` (the `requestUrl` call and status check in `importCharacter`)

- [ ] **Step 1: Inject Cookie header and add 401/403 handling**

Replace lines 1092-1097 in `main.ts`:

```typescript
			const resp = await requestUrl({
				url: apiUrl,
				headers: {
					Accept: "application/json",
					...(this.settings.cobaltSession
						? { Cookie: `cobalt-session=${this.settings.cobaltSession}` }
						: {}),
				},
			});
			if (resp.status === 401 || resp.status === 403) {
				this.settings.cobaltSession = "";
				await this.saveSettings();
				throw new Error("Session expired — please log in again in Settings");
			}
			if (resp.status < 200 || resp.status >= 300)
				throw new Error(`HTTP ${resp.status}`);
```

- [ ] **Step 2: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add main.ts
git commit -m "feat: inject cobalt-session cookie header and handle 401/403 with re-login notice"
```

---

## Task 4: Settings UI

**Files:**
- Modify: `main.ts:2579-2582` (insert auth section at start of `display()`)

- [ ] **Step 1: Add auth status and login/logout button at the top of `display()`**

In `DnDBeyondSettingTab.display()`, after `containerEl.empty();` (line 2581) and before the first existing `new Setting(containerEl)` call (line 2583), insert:

```typescript
		// ── D&D Beyond account ──────────────────────────────────────────────────
		new Setting(containerEl)
			.setName("D&D Beyond account")
			.setDesc(
				this.plugin.settings.cobaltSession
					? "✅ Logged in — private characters can be imported."
					: "Not logged in — only public characters can be imported."
			)
			.addButton((btn) => {
				if (this.plugin.settings.cobaltSession) {
					btn.setButtonText("Log out").onClick(async () => {
						this.plugin.settings.cobaltSession = "";
						await this.plugin.saveSettings();
						this.display();
					});
				} else {
					btn
						.setButtonText("Log in to D&D Beyond")
						.setCta()
						.onClick(() => {
							this.plugin.openLoginWindow();
						});
				}
			});

```

- [ ] **Step 2: Verify TypeScript compiles and builds**

```bash
npx tsc --noEmit && node esbuild.config.mjs production
```

Expected: no errors, `main.js` updated.

- [ ] **Step 3: Commit**

```bash
git add main.ts
git commit -m "feat: add D&D Beyond account section to settings with login/logout button"
```

---

## Verification

Manual testing in Obsidian with the plugin enabled (copy `main.js` and `manifest.json` to your test vault's `.obsidian/plugins/dndbeyond-importer/`):

1. **Login happy path**: Settings → "Log in to D&D Beyond" button → D&D Beyond window opens → log in → window closes → status shows "✅ Logged in"
2. **Private character import**: Enter a private character URL in the import modal → imports successfully
3. **Public character still works**: Import a public character while logged in → still works correctly
4. **Session expiry**: In `data.json`, manually set `cobaltSession` to `"invalid"` → attempt import → gets 401 → notice "Session expired — please log in again in Settings" shown, no crash, status reverts to "Not logged in"
5. **Log out**: Settings → "Log out" → status resets to "Not logged in" → private character import fails with 401 notice
6. **User closes login window early**: Open login window, close it without logging in → no settings change, no error, can open again
