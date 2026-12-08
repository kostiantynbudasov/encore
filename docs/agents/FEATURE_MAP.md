# Feature map

What a person sees and can do, screen by screen. Agents resolve instructions against this map ("the gift panel", "the moderator's ban form"). If something named in a task is not here, it does not exist yet: say so instead of guessing. A change to anything user-visible updates this file in the same run.

Locators are what Playwright and the browser tools should use: role and accessible name first, then `data-testid`. English names are given; in Arabic the same elements carry translated names, and the layout is mirrored.

## Running it

| App   | Dev URL               | Docker URL            | Start                                                                                  |
| ----- | --------------------- | --------------------- | -------------------------------------------------------------------------------------- |
| Web   | http://localhost:5173 | http://localhost:8080 | `pnpm dev`, or `.claude/launch.json` → `web` (needs `api`)                             |
| Admin | http://localhost:5174 | http://localhost:8081 | `pnpm dev`, or `.claude/launch.json` → `admin` (needs `api`)                           |
| API   | http://localhost:3000 | http://localhost:3000 | Needs PostgreSQL: `docker compose up -d postgres`, then migrate and seed (`CLAUDE.md`) |

**Seed data:**

- **Streams.** "Late-night synthwave session" (live), "Speedrunning retro platformers" (live), "Cooking ramen from scratch" (offline).
- **Users.** Viewers `viewer_01`…`viewer_40` with 1,000 coins each, and moderator `moderator`.
- **Transactions.** 10,000 gift transactions.

**Fresh state.** Any new nickname signs up with 1,000 coins. Use a unique nickname per check (e.g. `qa_<time>`), so earlier runs do not leak into yours.

**Limits a tester will hit:**

- at most 5 messages per 10 s;
- at most 1 gift per second;
- a message is 1–300 characters;
- a nickname is 3–20 characters of `[A-Za-z0-9_]`.

## Web (viewers)

### Header (every page)

| Element         | Locator                                   | Behaviour                                                                 |
| --------------- | ----------------------------------------- | ------------------------------------------------------------------------- |
| Brand link      | link "Encore"                             | Goes to the stream list                                                   |
| Nickname        | text in the header                        | Shown when signed in                                                      |
| Balance         | `data-testid=balance`, e.g. "1,000 coins" | Drops at once when a gift is sent; settles to the server value            |
| Sign out        | button "Sign out"                         | Ends the session; goes to Sign in                                         |
| Language select | combobox "Language" (English / العربية)   | Switches language and direction (`<html dir>`); remembered across reloads |

No sidebar, no user menu, no modal dialogs.

### Sign in — `/login`

- **Controls:** a textbox "Nickname" with a hint about the rule, and a button "Sign in".
- **Invalid nickname:** the hint turns into an error and no request is sent.
- **Valid nickname:** goes to the stream list, or back to the page the user came from (`?redirect=`).
- **Signed-out users** who open any other page land here.

### Stream list — `/`

- Heading "Streams". One row per stream: a title link, the streamer name, and a badge **LIVE** or **Offline**.
- **States:** "Loading streams…"; "No streams yet."; an error with "Try again".

### Stream page — `/streams/:id`

| Region            | Locator                                                                                 | What it does                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Reconnect banner  | status "Reconnecting…" above the page                                                   | Shown while the socket is down                                                                                             |
| Stage             | the 16:9 box, label "● LIVE" or "Offline"                                               | Stand-in for video (no real video)                                                                                         |
| Title and viewers | heading = stream title; `data-testid=viewer-count` "N watching"                         | Count updates live; several tabs of one user count once; moderators are not counted                                        |
| Gift panel        | heading "Send a gift", balance, 6 buttons "Send Rose for 10 coins" … `[data-gift=<id>]` | Unaffordable gifts disabled; a click deducts at once and adds a gift line to the chat; a rejection rolls back with a toast |
| Leaderboard       | heading "Top supporters", ordered list                                                  | Top 5 senders by coins; the current user in bold; "No gifts yet. Be the first!"                                            |
| Chat              | region "Chat", list `data-testid=chat-list`                                             | Messages and gifts in one timeline, last 200; a pending line is dimmed until confirmed                                     |
| Composer          | textbox "Message" (placeholder "Send a message"), counter, button "Send"                | Disabled while empty or over 300; Enter sends; locked with a reason when offline, banned or reconnecting                   |
| New messages      | button "New messages" (visible text "N new messages ↓")                                 | Shown when scrolled up and others' lines arrive; counts them. Bottom or click resets it. Read aloud at most every 3 s      |
| Toasts            | status region at the bottom end; button "Dismiss notification"                          | Errors and info; 3 visible at most, each disappears after 4 s                                                              |

**Unread count:** lines sent from this tab (pending or confirmed) are not counted; messages and gifts from anyone else are, including the same user in another tab. A counted line that a moderator deletes stops counting (the count drops); one pushed out of the full 200-line feed still counts. The button's accessible name is always "New messages"; the visible text carries the count. A visually hidden status region `data-testid=chat-unread-status` (`aria-live="polite"`) says "N new messages" at once, then at most once per 3 s with the latest count. It is empty while nothing is unread.

**Blocked states, shown as text above the composer and the gifts:**

- "This stream is offline."
- "You are banned from chat until HH:MM."
- "Reconnecting… sending is paused."

**Perf tools:** add `?perf` to the URL, then call `window.__encorePerf.run({ rate, durationMs })` in the console (ADR-006).

## Admin (moderators)

### Header

Brand "Encore · Admin", navigation links "Streams" and "Transactions", the nickname, "Sign out" and the language select. Viewers who sign in here are signed out.

### Sign in — `/login`

Textboxes "Nickname" and "Access code", and a button "Sign in". A wrong pair shows "Wrong moderator nickname or access code." without saying which part was wrong.

### Streams — `/`

The same list as Web. Each title opens moderation for that stream.

### Moderate — `/streams/:id`

- **Header:** the stream title as a heading, the streamer, "N watching", and "· Reconnecting…" while the socket is down.
- **Chat feed:** a list "Chat messages". Every confirmed message from another user has two buttons, "Delete message from X" and "Ban X".
- **Delete:** the message disappears for every viewer at once.
- **Ban form:** opens after "Ban X". It reads "Ban **X** for", with a combobox "Ban duration" (5 minutes, 15 minutes, 1 hour, 24 hours) and the buttons "Ban" and "Cancel". After a ban, the viewer's composer and gifts lock at once and a toast confirms it.

### Transactions — `/transactions`

- **Filters:** a combobox "Stream" ("All streams" or one stream), and a searchbox "Sender" that matches the start of a nickname, applied after 300 ms. A count reads "10,000 transactions".
- **Table:** a role `table` labelled "Gift transactions, newest first", with columns Time, Stream, Sender, Gift, Coins.
  - It is virtualised: the body scrolls inside `data-testid=feed-scroller`, and only visible rows exist in the DOM.
  - The next page loads near the end.
- **States:** "Loading…"; "No transactions match these filters."; an error with "Try again".

## Cross-cutting

- **Languages:** English and Arabic. In Arabic the layout is mirrored, counts use Arabic plural forms, and nicknames keep their own direction.
- **Errors:** every server error is shown as fixed text for its code, never a raw code or stack.
- **Reconnect:** stop the API process to see the banner. When it is back, the chat reloads without duplicates and without messages deleted meanwhile, and gifts pending during the outage are re-sent once.
