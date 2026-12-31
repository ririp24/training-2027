# GitHub Pages and synchronized training data

The tracker runs as a static website on GitHub Pages. A separate **private** GitHub repository holds its synchronized version 1 JSON dataset. No laptop server or separate database service is required.

## 1. Create two repositories

| Repository | Visibility | Contents |
| --- | --- | --- |
| `training-2027` | Public | `index.html`, `sync.js`, `.nojekyll`, optional source code and nonpersonal docs |
| `training-2027-data` | Private | `training-data.json`, created by the app on its first successful sync |

Initialize the private data repository with a README so it has a default branch. Never enable Pages for the data repository. Review the public source before publishing: it includes the default training plan and benchmark values. Do not put training backups, review exports, private notes, tokens, or the data file in the public repository.

### Automated deployment from Windows

In a regular PowerShell with an authenticated GitHub CLI, run:

```powershell
gh auth login -h github.com
./deploy-github.ps1
```

The script asks for confirmation, creates the public and private repositories, verifies their visibility, uploads only an explicit list of source files to the public repository, and enables Pages. It does not upload the private training dataset. If it stops after creating a repository, inspect both repositories and use `./deploy-github.ps1 -Resume` for the same deployment. Otherwise follow the manual steps below.

With GitHub Free, GitHub Pages requires a public source repository. Qualifying paid plans allow Pages from private repositories, but the site is ordinarily still public.

## 2. Publish the app

In `training-2027` repository **Settings → Pages**, choose **Deploy from a branch**, select the branch containing the app files and `/ (root)`, and save. The URL will normally be `https://YOUR-USERNAME.github.io/training-2027/`.

The laptop and phone must open that same URL. Add a shortcut to the phone's home screen if desired. The laptop does not need to be on.

## 3. Authorize the data repository

Create a **fine-grained personal access token** at https://github.com/settings/personal-access-tokens/new.

- Choose your own account as resource owner.
- Select **Only select repositories**, then select only `training-2027-data`.
- Grant repository **Contents: Read and write** (Metadata read access is automatic).
- Choose an expiration date. Renew the token when it expires and revoke it if the device is lost.
- Do not use a classic broad-scope token, grant administrative permissions, commit the token, paste it in chat, or include it in a URL.

On each device, open the tracker, navigate to **Settings**, and configure GitHub synchronization with the private repository name and fine-grained token. Only use the Pages app and source you trust. A website with malicious JavaScript can steal tokens entered into it; a remembered token in browser storage is not encrypted. Session-only storage is preferable when sharing devices. Set up a separate limited token for each device if practical.

## 4. First connection and device switching

Before connecting, export a JSON backup from the device with your existing history. If moving from the original local HTML, import this backup in the hosted app **before** first syncing it. Connect the primary device first and verify the initial cloud copy.

On the second device, connect to the same private repository, read the existing cloud record, and choose it as the shared dataset if prompted. Never overwrite a nonempty cloud or local record without checking it and backing it up.

After connection, the app uploads changes automatically and checks the cloud for updates. Keep local storage as the offline working copy. Stop and resolve conflicting edits if the same record changed in two places. Export a backup periodically and before changing credentials, importing data or replacing the app.

## 5. Data safety

- The public repository contains application code, not the actual training dataset.
- The private repository stores the actual dataset in Git commit history; deleting or changing the current file does not necessarily erase its earlier versions. Do not record details you would not want retained by GitHub. Keep the repository private.
- GitHub access is authenticated by the device's token, which must never be embedded in the application or exported with the workout data.
- The REST Contents API uses the file's blob SHA to protect against conflicting writes. Unsynced local changes should never be treated as uploaded until the app reports a successful sync.
- Sync uses one compact JSON file with a 950 KB size limit. Export a backup before approaching that limit; the app reports an error instead of discarding records.
- This is a lightweight single-user design, not a general-purpose transactional database. A native database and authentication system would be more appropriate for multiple users or high-volume writes.

Official references: [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/creating-a-github-pages-site), [fine-grained tokens](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens), [Contents API](https://docs.github.com/en/rest/repos/contents).
