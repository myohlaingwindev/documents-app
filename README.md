# Client Documents (Android app, data stays on the phone)

## Build the APK online with GitHub (free)
1. Create a free account at https://github.com and click New repository. Name it client-documents, choose Private, click Create.
2. On the new repository page click "uploading an existing file". Drag in ALL files and the `src` folder from this project (not the zip itself). Click Commit changes.
3. Click Add file > Create new file. In the name box type exactly:  .github/workflows/build-apk.yml
   Open BUILD-APK-WORKFLOW.yml from this project, copy everything into the big box, click Commit changes.
4. Click the Actions tab. A run named "Build Android APK" starts (about 5 to 8 minutes). Wait for the green tick.
   If nothing starts, open "Build Android APK" on the left and click Run workflow.
5. Open the finished run, scroll to Artifacts, download client-documents-apk (a zip). Unzip it to get app-debug.apk.

## Install on a phone
Send app-debug.apk to the phone (WhatsApp, Telegram, email, Drive). Open it and allow "Install unknown apps" when asked.
Each phone starts with its own empty data.

## Notes
- Back up often: Settings > Export backup.
- Changing the code later? Edit files on GitHub, commit, and the APK is rebuilt automatically.

## iPhone (and Android) without a file: install from a link
Your data still stays on each phone. GitHub only hosts the app's code.
1. GitHub's free plan publishes web pages only from PUBLIC repositories. Make this repository public
   (Settings > scroll to Danger Zone > Change visibility). The repository contains only code, no client data.
2. Add file > Create new file. Name it exactly:  .github/workflows/pages.yml
   Paste everything from PAGES-WORKFLOW.yml. Commit.
3. Settings > Pages > Build and deployment > Source: choose "GitHub Actions".
4. Actions tab: wait for "Publish web app" to turn green (about 2 minutes). If it failed before step 3 was done, click Re-run.
5. Your link is  https://YOUR-GITHUB-NAME.github.io/client-documents/
   iPhone: open it in Safari > Share button > Add to Home Screen. (Must be Safari.)
   Android: open in Chrome > menu > Install app.
6. Open the app once while online so it saves itself for offline use.

On iPhone, use Settings > Export backup regularly. Browser storage is less protected than a real app.
