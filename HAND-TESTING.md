# Foray Assist: hand-testing checklist

Everything here needs a real phone, a real printer or a real account, so it can't be checked from the cloud. Automated tests already cover the logic (ID codes, clustering, blur scoring, sync retry, label layout, and the ID flow on a local Supabase stack, 25 of 25 checks in draft PR #2). This list is what's left for you.

Steps refer to sections of `SETUP.md`. Last updated 2026-10-13.

## 0. Before you start (one-time setup)

- [ ] Vercel: latest `main` deployment is **Ready**, Nuxt preset, no `onnxruntime-node` install error (SETUP 1)
- [ ] Create a Supabase project for Foray Assist (your account doesn't have one yet) (SETUP 2.1–2.2)
- [ ] Add `SUPABASE_URL`, `SUPABASE_KEY`, `SUPABASE_SERVICE_KEY`, `APP_ORIGIN` in Vercel and redeploy
- [ ] Decide on draft PR #2 (network-number fix) before applying migrations, so `0005` goes on with the fix
- [ ] Apply migrations `0001` to `0006` in order; check the 13 tables, RLS on `integration_tokens`, and the private `foray-media` bucket (SETUP 2.3)
- [ ] Set Site URL and the `/auth/callback` redirect URL (SETUP 2.4)

## 1. Sign-in and ID v2 (real Supabase)

- [ ] Add `{{ .Token }}` to **both** the Magic Link and Confirm signup email templates (SETUP 2.5)
- [ ] First sign-in with a **new** email, using the link: you land on the Welcome screen; "Let's go" takes you home (or into your open foray)
- [ ] Sign in again (new device or after signing out) with the link: no welcome, you go straight to your open foray, or home if none
- [ ] Open a join link while signed out, tap "Sign in", use the emailed link: you come back to the join page
- [ ] An expired or already-used link shows "Couldn't sign you in" with a way to try again
- [ ] Sign in with the **6-digit code** typed into the installed app (the case where the link opens in another browser): a new account sees the welcome, an existing one stays where it is
- [ ] Onboarding card appears on first launch and the ID stock fills (about 4,096 IDs) after sign-in
- [ ] A new find gets an ID like `B7QM-4T9R-X`; the check character catches a one-letter typo in the verify box
- [ ] Log finds while signed out or offline: they show **ID pending**, then get numbered once you sign in and reconnect
- [ ] An unverified email is refused by `claim_id_sets` (try an account that never confirmed)
- [ ] **Two devices claim IDs at the same moment** (two phones, or phone and laptop, signed in as different users, tap sign-in together): no overlapping IDs
- [ ] Same user on two devices: each device gets its own sets, no duplicates after both sync
- [ ] Access rules: a second user can't see your forays, finds, photos, ID networks or sets
- [ ] Optional: run `tests/supabase-e2e.mjs` from PR #2 against the real project
- [ ] Decide: old-format IDs (`SF-M042K`) still on a device will never sync. Ignore if nobody has pre-ID-v2 finds

## 2. Offline sync

- [ ] Sync pill turns green after sign-in; forays, finds, photos and voice notes appear in Supabase (SETUP 2.7)
- [ ] Airplane mode: create a foray, log finds with photos and voice notes, edit one, then reconnect; everything uploads once with no duplicates
- [ ] Kill the app mid-upload and reopen: the queue resumes
- [ ] Force a failure (e.g. revoke the session): the item shows under **Settings → Sync issues** with Retry and Discard, and other items keep syncing
- [ ] Phone storage stays put after a few days (the app asks the browser for persistent storage)

## 3. Install and offline app (Android, Chrome)

- [ ] Install from the Chrome menu; it opens full-screen from the home-screen icon (SETUP 5)
- [ ] First launch on Wi-Fi auto-downloads the voice model (~70 MB); progress shows in **Settings → Voice**
- [ ] With Data Saver on, the auto-download waits and the manual button works
- [ ] Microphone, Camera and Location permission prompts appear and work; finds get a location stamp
- [ ] Airplane mode after the first visit: app loads and all of Foray mode works
- [ ] Optional: iPhone Safari "Add to Home Screen" (everything except printing should work)

## 4. Speech (from the "Test speech on phone" thread)

- [ ] **Web Speech** (online, no voice model yet): 15-second note, check for doubled words
- [ ] **Whisper** (after download, hint says "On-device Whisper"): 15-second note, check the transcript isn't empty
- [ ] **Whisper offline** in airplane mode
- [ ] "Could not start audio source" when another app holds the mic: closing it and retrying works
- [ ] Report phone model and browser for each step

## 5. Camera and Review mode

- [ ] In-app camera capture in Foray mode
- [ ] Review mode: add a burst from the phone's photo picker, **Group into finds** clusters it sensibly by time and place
- [ ] Best 2–4 sharp photos are pre-selected and blurry ones hidden
- [ ] Desktop layout: side navigation and two-pane foray and review screens on a laptop browser

## 6. Google Photos import

- [ ] Google Cloud project, Photos Picker API, consent screen with you as test user, OAuth client with the callback URL (SETUP 3)
- [ ] `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` in Vercel, redeploy
- [ ] **Settings → Google Photos → Connect** returns showing connected
- [ ] Review mode → **Pick from Google Photos** imports photos with time and location intact
- [ ] Reconnect prompt after a week is expected while the app is in Testing mode

## 7. iNaturalist publishing

- [ ] Register the OAuth app with the callback URL; `INAT_APP_ID`, `INAT_APP_SECRET` in Vercel (SETUP 4)
- [ ] **Settings → iNaturalist → Connect** returns showing your username
- [ ] Publish **one** test find: photos, species guess, notes, time and location arrive correctly
- [ ] Geoprivacy: one find each as Open, Obscured and Private shows the right location on iNaturalist
- [ ] A find with **ID pending** is left out of Publish selected, with the warning shown
- [ ] Delete the test observations afterwards

## 8. Bluetooth label printing (Chrome on Android)

- [ ] Printer: an ESC/POS or TSPL Bluetooth thermal printer (Niimbot isn't supported) (SETUP 6)
- [ ] Bluetooth and Location both on; **Print label → Connect** lists the printer without pairing first
- [ ] Print with **ESC/POS**, then **TSPL** if blank
- [ ] Label reads correctly: ID, QR code scans back to the ID, text not inverted or cut off
- [ ] A find with **ID pending** shows the no-ID warning and Print stays disabled
- [ ] Printing works in airplane mode
- [ ] Report printer model and which protocol worked

## 9. Shared forays, societies and nearby sharing (Phases 12 and 13, PR #3)

Needs migration `0006` and two signed-in phones (or a phone and a laptop) on different accounts.

- [ ] Share a foray: the Share dialog shows a join code and QR; the second phone joins by scanning the QR, opening `/join/<code>`, or typing the code
- [ ] Everyone's finds: each phone sees the other's finds, and new finds appear while both have signal
- [ ] A third account that hasn't joined can't see the foray or its finds
- [ ] Comment and add an ID suggestion on the other person's find; it shows on their phone, and you can't edit their record
- [ ] Location privacy: a find set to Obscured or Private shows only a coarse location (or none) on the other phone
- [ ] Download a shared photo from a find with a hidden location: it has no GPS in its EXIF
- [ ] Owner rotates the join code and turns joining off: the old code stops working, existing members keep access
- [ ] Leave the foray: live access stops, past shared finds stay with their authors
- [ ] Sharing or joining while signed out or unverified shows "Confirm your email"
- [ ] Group admin: add yourself to `app_admins` (SETUP 2.6), then Settings → Groups → Create a group; with a blank officer email you become its officer and see the code
- [ ] Group: create one (in the app or the SQL Editor), the officer sees the join code under Settings → Groups, a member joins with it
- [ ] Officer or leader gets a voucher sheet (`U`–`Z` class) and adds a voucher number to a find; run a shared foray as a group foray
- [ ] Send a single find (Send on the find card) and open it on another phone (Open a shared find): preview, approve, no duplicate, nothing overwritten
- [ ] Opening the same shared find twice doesn't create a second copy
- [ ] Nearby mode: today it only reaches other windows on the same device; check it turns on and off cleanly and doesn't drain the battery
- [ ] Not testable yet: alerts and record sync over Bluetooth between phones (needs the native Android wrapper)

## 10. Voice notes: mycology vocabulary (draft PR #4)

Speech hasn't been tried on a real phone yet, so do the basic voice items first.

- [ ] With the Whisper model downloaded, record: "Stipe white with an annulus, cap with a low umbo, spore print white, probably Amanita muscaria." Terms and the Latin name come out spelled right
- [ ] Record a few more names (Cantharellus cibarius, Laetiporus sulphureus, Hericium erinaceus) and note any that are still wrong
- [ ] Enter a species guess on a find (one not in the built-in list), then say it in a voice note on that foray: it's recognised
- [ ] Settings → Voice notes model: add a name to "Species and words to recognise", leave the page and come back (it's saved), then say it in a note
- [ ] Record about 5 seconds of silence: no prompt text (lists of species or terms) appears in the transcript
- [ ] Record a long note (over 30 seconds) and use Re-transcribe: no missing or doubled words at the 30-second mark
- [ ] Try both Tiny and Base models; report which gets the Latin names right and how slow each feels
- [ ] Without the model (Web Speech, online): "um bow" / "stype" / misspelled Latin names still get cleaned up in the saved note

## 11. Voice notes fill the field form, and printing it

- [ ] On a find, record: "Brown convex cap about 6 centimeters across, white gills, smells like anise, growing in moss under oaks." While you talk (or right after you stop), the matching fields fill in and a "Filled in from your voice" box lists them
- [ ] Type a value into a field first (e.g. Odor: mild), then say a different odor: your typed value stays
- [ ] Undo in the "Filled in from your voice" box puts the fields back the way they were
- [ ] On an older voice note, "Fill form" fills only the empty fields
- [ ] Say a few things it gets wrong and report the sentence and what landed where
- [ ] Find card → Field form → Print. The page fits one sheet (A4 or Letter), and with "fit to page" off the cm ruler measures 15 cm with a real ruler
- [ ] Print label: the label has a 0 to 3 cm scale bar at the bottom; check it measures 3 cm
- [ ] Settings → Field form: hide a field (it disappears from finds and the printout), add a field with quick picks (e.g. Taste: mild, bitter, acrid), then say "taste is bitter" in a voice note: it fills in
- [ ] Field form → Forms per page 2 and 4, This find and All finds: each layout fits the page, the cut lines are straight, and empty spots print as blank forms

## 12. Foray and Review modes, and the New find button

- [ ] The Foray / Review switch sits in the top bar on the phone; the bottom bar has New find in the middle
- [ ] From the home screen with no foray in progress, tap New find and take a photo: a foray for today starts and the find is in it
- [ ] With a foray in progress, tap New find from Settings or the Dex: the find lands in that foray and the app opens it
- [ ] On a foray, tap New find: the find lands in the foray you're looking at, even an ended one
- [ ] Foray mode on a find: Take photo, voice note, the form, Print label, Send, Delete. No privacy, voucher, comments or Field form
- [ ] Review mode on a foray: "Identify & edit" shows each find with the form, privacy, voucher and comments, saved voice notes (no record button), Field form, Print label. "Sort photos" is the old photo grouping screen
- [ ] The mode you pick is remembered after closing and reopening the app

## 13. Browser speech option and Whisper retranscribe

- [ ] Settings → Voice → Speech recognition → Browser speech recognition. Record a note on a find: words appear as you speak and the field form still fills in
- [ ] The saved note has an audio player and a "Retranscribe with Whisper" button (needs the Whisper model downloaded). Tap it: the transcript is replaced and any new details fill empty fields
- [ ] If the Settings text says this browser can't keep the audio, recording still works, just with no audio on the note. Report phone and Chrome version
- [ ] Airplane mode with Browser speech chosen: the recorder uses Whisper (if downloaded)
- [ ] Switch back to On-device Whisper: notes use Whisper again

## 14. Photo tag suggestions (Gemma, desktop)

- [ ] On a computer with Chrome or Edge, open a foray in Review mode → Identify & edit. A find with a photo shows "Suggest tags from photos". On a phone it does not show
- [ ] Tap it: a dialog asks before the ~3 GB download. Download: the progress bar fills, then "Looking at N photos…"
- [ ] Suggestions appear as chips (only for empty fields, never the species). ✓ adds one to the form, ✕ skips it, Add all adds the rest
- [ ] Note how long the first answer takes and how good the suggestions are, and the computer's graphics card
- [ ] Reload and tap again: no download, it starts from the saved copy. The ⋮ menu can remove the model

## 15. Map tab, and leaving a foray

- [ ] The bottom bar reads Forays, MycoDex, New find, Map, Settings, and fits without labels clipping
- [ ] Map shows a pin for each find that has a location; tapping one shows its name, ID, date and foray, and Open foray goes there
- [ ] The foray picker narrows the pins; the frame button fits them all; the target button shows where you are
- [ ] Look at the map with signal, then turn on airplane mode and reopen it: the area you viewed still draws
- [ ] Open a foray, then tap MycoDex, Map or Settings: the page shows (it used to come up blank)

## 16. ID key ("Not sure? Narrow it down")

- [ ] Under Species guess, tap Not sure? Narrow it down: on a phone the key fills the screen, on desktop it is a dialog
- [ ] The first question is the kind of mushroom (gills, pores, shelf...). Each answer lowers the "N of 190 species fit" count
- [ ] Fill in spore print, ring or substrate on the form first, then open the key: those show as answers with a form icon and are not asked again
- [ ] Not sure, skip moves on; Back undoes the last answer; tapping an answer chip clears it
- [ ] Walk it with a mushroom you know: it should end in a short list that includes it. Note any species it gets wrong
- [ ] Deadly and poisonous species show a red or orange badge
- [ ] Use on a match: the key closes, Species guess reads "Name?", and empty underside, spore print and stem fields are filled from the answers
- [ ] Works in airplane mode

## 17. Guided capture, AR and scores

- [ ] On a find in Foray mode, tap **Guided capture**. The camera fills the screen with the Thoroughness ring, the four shot chips and a hint
- [ ] Take a photo: the screen flashes, the chip gets a check, "+N% Thoroughness" pops up and the next missing shot is selected
- [ ] Tap the mic and talk ("brown convex cap, white gills, smells like anise"): captions appear at the bottom and filled fields show as tags on the left
- [ ] Tap the pin button, tap the picture, then record a note: the pin shows your words
- [ ] Open the checklist button: it lists what is still missing
- [ ] Android Chrome only: an **AR** button appears. Tap it, move the phone until the circle turns yellow, aim at the mushroom and tap **Place**. Four shot markers ring the find and stay put as you walk around
- [ ] In AR, take a photo. If the phone can't save photos from AR, the app switches back to the camera and takes it there. Report which happened
- [ ] In AR, the pin button drops a note where the circle is; it stays there as you move
- [ ] MycoDex shows the Finds score, Thoroughness, streak and badges. A find counts toward Finds once it is at least 50% complete
- [ ] iPhone: no AR button; the camera screen works
- [ ] Android Chrome: tap **New find** in the bottom bar. A find starts and AR opens straight away (first time, Chrome asks to allow AR). If it shows "AR couldn't start", report the error text under it
- [ ] Tap New find, then back without taking anything: the empty find is gone from the foray
- [ ] Settings → Capture → **Quick photo**: New find opens the camera app again, like before

## 18. QR code to join a foray (offline)

Needs two phones. Phone A has a shared foray; phone B is signed in.

- [ ] Phone A: open the shared foray, tap **Shared**. The join code and a QR code show. Turn on airplane mode and reopen the dialog: the QR still shows
- [ ] Phone B, online: **Join a shared foray**, **Scan QR code**. The camera opens (allow it if asked), reads A's QR within a second or two, fills the code and joins straight away when your name is filled in
- [ ] Phone B, airplane mode: leave the foray (or use a second one) and scan again. The note names the foray and the button reads **Join offline**. Tap it: the foray opens right away
- [ ] Still offline, log a find or two in it (photo, voice note). The Shared dialog says joining finishes when you're online
- [ ] Turn airplane mode off: within a minute "Waiting to join" on home goes away, the Shared dialog lists the members, and A sees B's finds in the foray after A's next refresh
- [ ] Offline, type a code instead of scanning: the button reads **Join later**, and home lists it under "Waiting to join" until you're online
- [ ] iPhone Safari: scanning works too (it uses a different decoder there)
- [ ] Scan a QR that isn't a foray code (any website QR): it says so and keeps scanning
- [ ] Block the camera permission: the scanner says so and you can still type the code
- [ ] A saved code that the owner changed (New code) before you got signal: "Waiting to join" shows the reason with **Try again** and an X to forget it. Finds you logged stay on your phone
## 19. Offline base map and map layers

- [ ] Open Map with location allowed and signal: within a few seconds the map centres on you and the layers button lists "Around you" under Saved for offline, with its size
- [ ] Turn on airplane mode, close the app fully and reopen Map: roads, trails and place names still draw around you, from zoomed out to street level
- [ ] Still offline, pan about 10 km away and zoom in: the map gets blank or blurry there (only the saved area is detailed). That is expected
- [ ] Offline, open the layers button: Satellite and Terrain are greyed out and it says you're offline
- [ ] Back online, pick Satellite: aerial photos show and your find pins stay on top. Pick Terrain: contour lines show. Leave the map and come back: your choice is kept
- [ ] Pan somewhere else and tap Save this area: a progress bar runs and a new area is listed. Tap an area to jump to it; the bin icon removes it
- [ ] Drive or walk to a new spot more than a few km away and open Map with signal: a second "Around you" area saves on its own (the three newest are kept)
- [ ] The bottom right credits read OpenFreeMap, OpenMapTiles and OpenStreetMap on the Map layer, and Esri on Satellite

## 20. Deleting forays

- [ ] On Home, open a foray's ⋮ menu and tap **Delete foray**. The dialog names the foray and says it removes its finds, photos and voice notes. Cancel leaves everything in place
- [ ] Confirm: the card disappears, and its finds and photos are gone from Dex and Map
- [ ] On a foray's page, tap the bin icon beside the title, then Delete: the app returns to Home and the foray is gone
- [ ] Sync on a second device signed in to the same account (Settings → Sync now): the foray is gone there too, and does not come back after a restart
- [ ] Offline: delete a foray, go back online, and confirm it is removed on the server (Supabase table `forays` has no row for it)
- [ ] A foray shared with others: the dialog says it is also removed for everyone it is shared with. A joined (not owned) foray shows no delete option

## 21. Guided capture by mushroom form

- [ ] Open **Guided capture** on a new find with no form. Nothing pops up: the camera works straight away with the standard shots, and the hint says "Not sure yet? Tap the Form chip". Tap **Form**: the sheet "What kind of fungus is it?" lists each form with an icon and examples
- [ ] Pick **Gilled mushroom**: the top row shows a Gilled chip, then Cap top, Gills, Stipe and base, and Habitat, each with an icon. The hint card shows the form's tip
- [ ] Tap the Gilled chip: the sheet opens again. Pick **Crust or resupinate**: only Surface and Wood remain, and the stem and cap details leave the "What's left" list
- [ ] Pick **Bracket or shelf**: Top, Pores or gills and Wood, with no stem shot. Take the three shots. The find reaches 100% without a stem photo
- [ ] Pick **Stinkhorn** and **Jelly** in turn: each shows its own shots and tip; "What's left" lists only those shots
- [ ] Pick **Not sure or other**: the four generic shots come back (Cap top, Gills or pores, Stem and base, Habitat)
- [ ] Take a photo for each shot: the chip gets a check, the next missing shot is selected, and "+N% Thoroughness" pops up
- [ ] Leave the guide and open the find in Foray mode or MycoDex: its Form line shows the form name. Open it on a second device signed in to the same account (Settings → Sync now): the form is there too
- [ ] Older finds (made before this change) with no form: they open on the standard shots with no pop-up, and their completeness drops by one item until a form is picked
- [ ] On Android Chrome in AR: the rings show only the shots for the find's form (no stem ring for a bracket)

## Browser pass, 2026-12-10 (Claude, cloud Chrome)

Tested on `https://foray-assist.vercel.app` (main at `309bec2`) in a desktop Chrome window, 1440 px wide, time zone UTC. Signed out, because the Supabase project is paused. All test data was local to that browser (one test foray, one find, one past foray) and was deleted at the end. No email was sent and nothing reached the server.

### Passed

- **5. Desktop layout**: side navigation; foray page shows two panes (finds and the field desk); Review shows the publish panel on the right.
- **7. iNaturalist**: a find with "ID pending" is left out of **Publish selected**, and a warning says why.
- **9. Share a foray (signed out)**: an empty name shows "Add the name members will see."; with a name, it shows "Sign in on the Settings page first." No server call is made.
- **10. Species words**: text typed in **Species and words to recognise** is still there after leaving Settings and coming back.
- **11. Field form**: hiding **Cap texture** removes it from the find card. A custom field **Taste** (quick picks mild, bitter, acrid) shows under "Your fields". The printable form (1, 2 and 4 per page) follows both changes. **Remove Taste** removes it.
- **12. Modes**: Foray mode find card has Take photo, gallery, Guided capture, voice, form, Print label, Send, Delete, and no privacy, voucher, comments or Field form. Review mode has Identify & edit (form, privacy, Field form, Print label, Send, Delete) and Sort photos. The mode is kept after a reload.
- **15. Pages after a foray**: MycoDex, Map and Settings all show after opening a foray.
- **16. ID key**: opens as a dialog on desktop. First question is the kind of mushroom. Counts fall 190, 94, 65, 43, 28, 12. Not sure (skip), Back and tapping a chip to clear all work. Deadly and poisonous badges show. **Use** writes "Amanita muscaria?" to Species guess and fills underside and spore print. Reopening shows those answers with a form icon and does not ask them again.
- **17. MycoDex scores**: species count, genus count, Finds score (a find under 50% is "not counted yet"), Thoroughness, badges with tooltips, and the sort chips all show.
- **18. Join a shared foray**: the dialog explains the code and offers "Save the code now". **Scan QR code** with no camera shows "No camera found. Type the code instead." A short code shows "A code is 8 letters and numbers (no I, O, 0 or 1)."
- **19. Map layers**: Satellite loads with the Esri credit. Terrain loads with the OpenStreetMap, SRTM and OpenTopoMap credit. With no pins, **Show all finds** is off and a message says there are no pins. "Saved for offline" says "Nothing saved yet".
- **20. Delete a foray**: from the foray page bin icon and from the Home ⋮ menu. The dialog names the foray and lists finds, photos and voice notes. Delete removes the card. **End foray** in the ⋮ menu marks the card "ended".
- **21. Guided capture by form**: with no form, the standard shots show (Cap top, Gills or pores, Stem and base, Habitat) and the hint says "Not sure yet? Tap the Form chip". **Form** opens "What kind of fungus is it?" with ten forms, each with an icon and example genera.
- **Log a past foray**: makes a foray with the chosen date and name. Google Photos is off with "Sign in on the Settings page to use Google Photos".

### Failed (bugs)

1. **Home totals show wrong numbers while they count.** Repro: start a foray, or go from Settings back to Home, or delete a foray. The chips read "-1 forays", "-45 forays / -45 finds", or "2 forays" for about a second before they settle on the right number (seen after deleting the only foray: 1, then 2, then 0). Expected: the count moves from the old number to the new one only.
2. **Plural form.** Home chips read "1 forays" and "1 finds".
3. **Foray mode header shows icons with no numbers.** Repro: switch to Foray mode and open a foray. The header chips show only icon glyphs (as text "󰌪 󰄀 󰓎" to a screen reader) and no counts.
4. **"Foray not found." flashes after a delete.** Repro: open a foray, tap the bin icon, Delete. The page shows "Foray not found." before it goes to Home.
5. **A past foray ends "now".** Repro: Log a past foray for today at 9:00. The foray page reads "ended 12/10/2026, 9:53:29 AM", the time it was made, not a time the user gave.

### Could not test here, and why

- **Sign-in, ID block, sync, groups, joining a shared foray, iNaturalist and Google Photos connections (0, 1, 2, 6, 7, 9)**: the Supabase project is paused, and sign-in would send an email.
- **Camera, photos, voice notes, Whisper, AR, Bluetooth printing, location pins (3, 4, 8, 13, 17, 21 shots)**: the cloud browser has no camera, microphone, Bluetooth or GPS. Guided capture shows the no-camera error correctly.
- **Default "Map" vector layer (19)**: shows "The base map didn't load." in this browser. Not clear if this is a bug or the cloud browser's graphics. Check on a phone.
- **Photo tag suggestions (14)**: needs a find with a photo and a 3 GB download.
- **Vercel previews**: the Vercel connector needs team access, so only production was tested.
