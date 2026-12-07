# ABCD Daily

Write one word for every letter from A to Z, then send the list on WhatsApp. Progress stays in this browser. Nothing is saved on the server.

## GitHub Pages

The site is static: `index.html`, `styles.css`, `app.js`, and `favicon.svg`. It does not need a build step or a backend.

Paths are relative, so the same files work for a user site (`https://<user>.github.io/`) and a project site (`https://<user>.github.io/<repo>/`).

1. Push this folder to the branch you want to publish.
2. In the repository, open **Settings → Pages**.
3. Under **Build and deployment**, choose **Deploy from a branch**.
4. Select that branch and the folder **`/ (root)`**, then save.

`.nojekyll` is included so GitHub Pages serves every file as-is.
