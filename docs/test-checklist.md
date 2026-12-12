# Test checklist: Gameworks, store and launcher v0.5.0

Tick each box as you go. If something breaks, send a screenshot.

## 1. Gameworks account (gameworks.jace.company)
- [ ] Your picture and name are at the top right. Click them: the menu opens.
- [ ] **Your public profile** opens your profile on game.jace.company.
- [ ] **Jace account settings ↗** opens Jace in a new tab.
- [ ] Sign out, then sign back in.

## 2. Studios (Gameworks dashboard → Studios)
- [ ] Create a test studio (for example "Test Studio").
- [ ] **Rename** it: the new name shows.
- [ ] Invite a second account by its Jace Games username. You should see it in the list as "invited".
- [ ] **Cancel invite** removes them.
- [ ] Invite them again and accept on the other account. Then remove them with **Remove**.
- [ ] **Delete studio** works while the studio has no games.
- [ ] Deleting a studio that has a game says "Delete the studio's games first."

## 3. Publishing a game
- [ ] **Publish a game**: the release date is already today.
- [ ] Pick a date in the future: the box **Make it public on this date** appears.
- [ ] **Who can see it** has Public, Unlisted and Private.
- [ ] Save. On the dashboard the game says **Draft: upload a version…**.
- [ ] Your review page (/review) does **not** list the game yet.

## 4. Uploading a version
- [ ] On the game's page, add version 1.0 with a Linux file (your AppImage works).
- [ ] The progress bar fills and the version is added, with no CORS or "pieces" error.
- [ ] A storage bar with **Need more? Ask** shows under the upload, and also under pictures and video.
- [ ] Upload a .zip: two boxes appear, **Program to start** and **First-run script**.
- [ ] You get the "New version to review" email.

## 5. Reviewing (you)
- [ ] /review now lists the game. Clicking its name opens its store page on Gameworks, with a preview banner.
- [ ] Approve it.

## 6. Who can see it
- [ ] **Public**: the game is in game.jace.company/store.
- [ ] **Unlisted**: not in the store list, but its link (game.jace.company/store/<id>) opens it.
- [ ] **Private**: the link opens only for you on Gameworks (*See its store page*). It shows "not found" in a private window.
- [ ] **Future date + Make it public on this date**: hidden until that day. The dashboard says "Approved · goes public <date>".
- [ ] After a game's release date has passed, the date's note says it only changes the store page.

## 7. Jace Games site (game.jace.company)
- [ ] The **Search** box in the title bar: try "snake" and "mindustry". Results show the site's games and store games.
- [ ] Store page: **search** and **All genres** filter the games.
- [ ] Mindustry, OpenTTD, SuperTux, Endless Sky and Wesnoth show screenshots and a long description.
- [ ] On a store game made by a person, their name opens their profile.
- [ ] Reviewer names open their profiles.

## 8. Launcher v0.5.0
Close any game first, then update the launcher (it offers the update, or download it from GitHub).
- [ ] **Store**: a search box filters the games as you type.
- [ ] **Download** a game: the page doesn't jump. Speed, size, time left and version show.
- [ ] **Pause**, then **Resume**: it continues where it stopped. **Cancel** removes it.
- [ ] A game you already have shows **▶ Play** in the store.
- [ ] **Library** → a store game shows its screenshots and a **Store page** button.
- [ ] **Game settings** → **Choose a picture from your computer** sets the game's picture.
- [ ] **Delete game files** (store games only) removes the files and the game.
- [ ] Download SuperTuxKart (a .tar.gz): it unpacks and goes into your library by itself.
- [ ] While a game runs, open the overlay → **Close game** (click twice) closes it.
