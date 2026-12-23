# FF Invoice Generator

Invoicing for solo developers who bill companies. Make, track and download invoices. People log in with Google, and their invoices are saved to their own account in Firebase. The site itself is static, so GitHub Pages can host it.

Until `firebase-config.js` is filled in there is no login, and invoices are saved only in the browser.

## Turn on Google login

1. Go to https://console.firebase.google.com and create a project.
2. **Authentication**, **Sign-in method**: turn on **Google**.
3. **Firestore Database**: create a database in **production mode**. Open its **Rules** tab, replace everything with the contents of `firestore.rules`, and click **Publish**. These rules keep each person's invoices private, so don't skip this.
4. **Project settings**, **Your apps**: add a **Web** app and copy the config values into `firebase-config.js`. They are safe to have in a public repository.
5. **Authentication**, **Settings**, **Authorized domains**: add `ab-musa.github.io`. Add `localhost` too if you want to log in while developing.

Anyone with a Google account can log in and gets their own empty account.

## Put it on GitHub Pages

1. Create a GitHub repository. On GitHub's free plan it has to be public for Pages.
2. In the repository's **Settings**, **Pages**, set **Source** to **GitHub Actions**.
3. Push this folder to the `main` branch. Every push tests, builds and publishes the site.

The site appears at `https://ab-musa.github.io/ff-invoice-generator/`.

## Work on it

- `npm install`, then `npm run dev`
- `npm test` checks totals, dates, numbering, backups and account sync

`src/calc.js` holds the money and date rules, `src/sync.js` the account sync, `src/firebase.js` everything that talks to Firebase, and `src/pdf.jsx` the PDF.
