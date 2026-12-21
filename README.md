# Mailsy

<p align="center">
  <img src="build/icon.png" alt="Logo" width="128">
  <br>Mailsy is a fast, beautiful, keyboard-first email client.<br>Open source. Read, search, snooze, and send mail.
  <br>
  <a href="#about">About</a> · <a href="#download">Download</a> · <a href="#screenshots">Screenshots</a> · <a href="#developing">Developing</a> · <a href="#roadmap">Roadmap</a>
</p>

## About

Mailsy is a native, keyboard-first email client built for speed. Webmail has a lot of features, but they come at the cost of cluttered tabs and toolbars, sluggish performance, and limited customization. Mailsy gives you the mail features you actually use, without the bloat.

It's built with Electron, React, and TypeScript, and talks to the Gmail and Google People APIs over OAuth. It uses `gmail.modify` for mail, `contacts.readonly` for saved-contact autocomplete, and `contacts.other.readonly` for previous-correspondent autocomplete. Your refresh token is stored encrypted with your OS keychain, and you can revoke access any time from your [Google account security settings](https://myaccount.google.com/permissions).

## Download

Installers are available for macOS (Apple Silicon and Intel), Windows, and Linux (AppImage and deb) from the [latest release](https://github.com/mailsyapp/mailsy/releases/latest). Download, install, sign in with Google, and you're ready to go.

<details>
<summary>macOS Gatekeeper</summary>

Mailsy isn't notarized with an Apple Developer certificate, so macOS may block the first launch with *"mailsy can't be opened because it is from an unidentified developer."* Right-click **mailsy** in Applications, select **Open**, then click **Open** in the dialog. You only need to do this once. If it still doesn't open, run:

```bash
xattr -d com.apple.quarantine /Applications/mailsy.app
```

</details>

## Screenshots

![inbox screenshot](.github/assets/inbox.png)

![compose screenshot](.github/assets/compose.png)

## Developing

mailsy is a standard Electron app. To build it yourself:

```bash
git clone https://github.com/mailsyapp/mailsy.git
cd mailsy
npm install
npm run dev
```

Google OAuth credentials are baked in at build time. For development, create a `.env` in the repo root:

```
MAIN_VITE_GOOGLE_CLIENT_ID=<your client id>
MAIN_VITE_GOOGLE_CLIENT_SECRET=<your client secret>
```

To make your own credentials, enable the Gmail API and People API in the [Google Cloud Console](https://console.cloud.google.com/), create an OAuth client of type *Web application* with the authorized redirect URI `http://127.0.0.1:<port>`, and use the client ID and secret from there.

```bash
npm run typecheck
npm run build
npm run build:mac
npm run build:win
npm run build:linux
```

GitHub Actions builds releases automatically on every `v*` tag and attaches them to the GitHub Release.

## License

mailsy is licensed under [AGPL-3.0-only](LICENSE).
