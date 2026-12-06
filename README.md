# 📚 Homework Hustle

A family app for homework, chores and lessons, made for **Jacob 🐍**, **James 🐒** and **Mom 🦜**.

- **Dashboard:** today's list, what's coming up in the next 7 days, XP, level and streak
- **Tasks:** homework, chores and lessons, including repeating ones (every day, school days or set days)
- **Calendar:** a month view plus a day timeline. Tap any empty time to slot in homework work-time.
- **Level Up 🚀:** tips from teachers for each subject, plus a goal. Science and Visual Arts start as focus subjects for Jacob.
- **Badges 🏆:** 21 badges, XP and levels, with confetti when you check things off
- **Just me / Everyone:** see only your own list, or the whole family's
- **Google Calendar sync:** tasks show up on the shared family calendar in each person's colour, and family events show up in the app

The app is five files: `index.html`, `style.css`, `app.js`, `manifest.json`, `icon.png`. There's no build step and no server, and it's free to host.

---

## Part 1: Put it online with GitHub Pages (about 10 minutes, no coding)

Use a computer for this part. It's much easier than a phone.

1. **Make a new repository**
   - Go to **github.com** and sign in.
   - Click the **+** in the top-right, then **New repository**.
   - Name it `homework-hustle`.
   - Choose **Public**. Free GitHub accounts can only publish Pages from public repositories. That's fine here: only the app's code is public. Your family's tasks are never stored in GitHub. They live on your devices and in your Google Calendar.
   - Click **Create repository**.

2. **Upload the files**
   - On the new, empty repository page, click the link **"uploading an existing file"**.
   - Drag in all the files from this folder: `index.html`, `style.css`, `app.js`, `manifest.json`, `icon.png`, `README.md`.
   - Scroll down and click **Commit changes**.

3. **Turn on GitHub Pages**
   - In the repository, click **Settings**, then **Pages** in the left menu.
   - Under **Build and deployment**, set **Source** to **Deploy from a branch**.
   - Set **Branch** to **main** and the folder to **/ (root)**, then click **Save**.
   - Wait 1–2 minutes and refresh. A link will appear that looks like this:
     **`https://YOUR-USERNAME.github.io/homework-hustle/`**

4. **Add it to each device's home screen** so it opens like a real app:
   - **iPhone / iPad (Safari):** open the link, tap **Share**, then **Add to Home Screen**.
   - **Android (Chrome):** open the link, tap the **⋮** menu, then **Add to Home screen**.

### Updating the app later
In the repository, click the file you want to change, then click the ✏️ pencil to edit it, then **Commit changes**. You can also use **Add file → Upload files** and drop in a new version, which replaces the old one. The site updates within a minute or two. On phones you may need to close and reopen the app.

<details>
<summary>Prefer the command line? (optional)</summary>

```bash
cd homework-hustle            # the folder with these files
git init
git add .
git commit -m "Homework Hustle v1"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/homework-hustle.git
git push -u origin main
```
Then do step 3 above to turn on Pages. For later changes: `git add . && git commit -m "update" && git push`.
</details>

---

## Part 2: Connect your shared Google Calendar (one time, about 15 minutes)

The app works without this, but each device would then keep its own separate list. Once it's connected, everyone shares one family list through Google Calendar.

Do this part **after** Part 1, because Google needs your GitHub Pages address.

### A. Create a free Google "client ID"
1. Go to **console.cloud.google.com** and sign in with the Google account that owns the family calendar.
2. At the top, click the project picker, then **New project**. Name it `Homework Hustle` and click **Create**, then select it.
3. Search the top bar for **Google Calendar API**, open it, and click **Enable**.
4. Search for **Google Auth Platform** and open it. If you're asked to set up the app:
   - **App name:** Homework Hustle. **Support email:** your email.
   - **Audience:** External.
   - **Contact info:** your email. Agree and **Create**.
5. Go to **Audience**, then **Test users**, then **Add users**. Add every Google account that will sign in to the app (yours, and the boys' accounts if they have them). Leave the app in **Testing**. That's fine for a family.
6. Go to **Clients**, then **Create client**:
   - **Application type:** Web application. **Name:** Homework Hustle.
   - Under **Authorized JavaScript origins**, click **Add URI** and enter
     `https://YOUR-USERNAME.github.io`
     (no `/homework-hustle`, no slash at the end).
   - Click **Create**, then copy the **Client ID** (it ends in `.apps.googleusercontent.com`). You don't need the client secret.
   - Google notes it can take from 5 minutes to a few hours for this to start working.

### B. Find your shared calendar's ID
In Google Calendar on a computer, hover over the shared calendar in the left list, click **⋮**, then **Settings and sharing**. Scroll to **Integrate calendar** and copy the **Calendar ID** (it often looks like `abc123…@group.calendar.google.com`).
*(Or skip this step: the app's **Find my calendars** button can list them for you.)*

### C. Connect each device
1. Open Homework Hustle, tap **⚙️**, and scroll to **Google Calendar sync**.
2. Paste the **Client ID** and **Calendar ID**, then tap **Save & sync**.
3. Sign in with Google and tap **Allow**. If you see "Google hasn't verified this app", tap **Continue**. It's your own app.

Repeat on each device. Whoever signs in needs permission to **"Make changes to events"** on the shared calendar. If the boys don't have their own Google accounts, sign in with yours on their devices.

### Adding tasks straight from Google Calendar
Put the person's emoji anywhere in an event's title, like `🐍 Science lab report` or `🐒 Piano lesson`. On the next sync it becomes a task for that person.
- **Type:** words like *homework, quiz, project, due* (or 📚) make it homework. *Lesson, practice, class* (or 🎵) make it a lesson. *Clean, dishes, garbage, chore* (or 🧹) make it a chore. With none of those, an all-day event becomes homework and a timed event becomes a lesson.
- **Subject:** if the title mentions one of the child's subjects (e.g. *Science*), it's set automatically.
- Repeating events work if they repeat daily or weekly. Monthly or "until a date" events are left as plain calendar events.
- When a task is checked off in the app, its calendar title gets a ✅.

### Google Tasks
To-dos made in Google Tasks (the check-circle items in Google Calendar) work the same way: put 🐍 or 🐒 (🐵 works too) in the title, and they show up for that child on every phone, even phones signed in with a different Google account. A phone that can see those Tasks shares them through a hidden calendar event called "📚 Homework Hustle Google Tasks" on Jan 1, 2020. Please don't delete it. Ticking one off in the app ticks it off in Google Tasks, and the other way around. A task tagged for both boys gets ticked off in Google once both have done it. Change the title or date in Google Tasks, not in the app.
**One-time setup:** in Google Cloud, search for **Google Tasks API** and click **Enable** (same project as before). Then in the app, tap 🔑 or 🔄 and allow the new Tasks permission.

### Good to know
- For safety, Google sign-in lasts about an hour. After that, the sync button shows 🔑. Tap it once to sync again.
- The app syncs by itself every 5 minutes while it's open, and a couple of seconds after any change.
- Tasks appear on Google Calendar like `🐍 📚 Science: Lab report (due)`, in each person's colour. Checked-off tasks get a ✅. Homework work-times appear at the time they were planned.
- If you move a task's time in Google Calendar, the app picks up the change.
- Level Up tips and family settings are stored in one hidden event on **Jan 1, 2020** called "📚 Homework Hustle app data". Please don't delete it.

---

## Customizing
- **Names, emojis and subjects:** ⚙️ Settings → Family. Tap ⭐ on the Level Up page to mark a focus subject.
- **XP values, level names and badges:** near the top of `app.js` (look for `TYPES`, `LEVELS` and `BADGES`).
- **Colours:** the `DEFAULT_PEOPLE` list in `app.js`.
- **Backup:** ⚙️ → Download backup / Restore backup.

## Privacy
Nothing is sent anywhere except your own Google Calendar, using your own sign-in. There are no ads, no tracking and no outside servers.

---

## Kitchen display (Raspberry Pi touch screen, replaces Dakboard)

The kitchen display shows the clock, the weather, a 7-day colour-coded family calendar and a big tick-off column for each boy.

**1. On the Pi, set the app up once (in the normal Chromium browser):**
- Go to `https://jaytori.github.io/homework-hustle/?display=1`
- Tap ⚙️ (bottom-right corner) → **Weather city** → type your city → **Save**
- Same screen → **Google Calendar sync** → paste the Client ID → **Find my calendars** → sign in as **j4nguyen19** → tick **Select all** → choose **J4** → **Save & sync**

**2. Stop the screen going to sleep:** Raspberry Pi menu → **Preferences → Control Centre** (or *Raspberry Pi Configuration*) → **Display** → turn **Screen Blanking** off.

**3. Start it automatically, full screen, at power-on.** Open **Terminal** on the Pi and run:
```bash
mkdir -p ~/.config/labwc
echo 'sleep 5; $(command -v chromium || command -v chromium-browser) --kiosk --noerrdialogs --disable-infobars --disable-session-crashed-bubble --disable-popup-blocking --touch-events=enabled --check-for-update-interval=31536000 "https://jaytori.github.io/homework-hustle/?display=1" &' >> ~/.config/labwc/autostart
sudo reboot
```
`--disable-popup-blocking` lets the display renew its Google sign-in by itself every hour. If it ever shows **🔑 Tap to reconnect Google**, tap it.
*(Older Pi set-ups that use Wayfire or X instead of labwc: ask Claude for the matching steps.)*

**Good to know**
- Updates install themselves on the display, with no banner to tap.
- Tapping a task ticks it off for that boy, with confetti. Badge pop-ups close by themselves after 8 seconds.
- To leave the display: tap ⚙️ in the corner → **Turn off kitchen display**. To quit kiosk mode on the Pi, plug in a keyboard and press **Alt+F4**.

---

## ✨ Automatic sync (no more "sign in" prompts)

A browser can only stay signed in to Google for about an hour. To sync with no sign-in at all, a small free **Google Apps Script** runs in the parent's Google account and passes the app's Calendar and Tasks requests through. Its code is in [`apps-script/`](apps-script/). It only allows Google Calendar and Google Tasks addresses, and only with your secret key.

**One-time setup (about 10 minutes, on a computer, signed in as j4nguyen19):**
1. Go to **script.google.com**, click **New project**, and name it *Homework Hustle sync*.
2. In **Code.gs**, delete everything and paste the `Code.gs` Claude sent you, which has your personal key filled in. Don't use the copy here, which has a placeholder key.
3. Click **⚙️ Project Settings**, tick **Show "appsscript.json" manifest file**, go back to the **Editor**, open `appsscript.json`, and replace it with [`apps-script/appsscript.json`](apps-script/appsscript.json). Then click 💾 **Save**.
4. In the toolbar, choose the function **authorize** and click **▶ Run**. Then go to **Review permissions** → your account → **Advanced** → **Go to Homework Hustle sync** → **Allow**.
5. Click **Deploy → New deployment**, then **⚙️ Select type → Web app**. Set **Execute as: Me** and **Who has access: Anyone**, click **Deploy**, and copy the **Web app URL**.
6. In Homework Hustle: tap ⚙️ → **Automatic sync link** and paste the URL. Under **Sync key**, paste your key. Then tap **Find my calendars** → **J4** → **Save & sync**.
7. Tap **📋 Copy setup link for other devices** and text it to each phone or iPad:
   - **Android / the Pi:** open the link. Done.
   - **iPhone / iPad home-screen app:** copy the link, open the app from its icon, tap ⚙️, paste the whole link into **Automatic sync link**, and tap **Save & sync**.

Keep the key and the setup link private. They give access to your calendar and tasks. To cut off access, change the key in the script and re-deploy.
If you edit the script later: **Deploy → Manage deployments → ✏️ → Version: New version → Deploy** (the URL stays the same).
