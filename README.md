# ASTERKARMA website

Static HTML/CSS/JavaScript website for Cloudflare Pages.

## Deploy
Upload the contents of this folder to the `main` branch of the `zio-willy/asterkarma` GitHub repository, keeping `index.html`, `styles.css`, `script.js`, and `assets/` at the repository root.

Then connect the repository to Cloudflare Pages. Build command: leave empty. Build output directory: `/` (or `.` if requested).

## Contact form
The current form validates the fields and opens the visitor's default email app with a prepared message addressed to info@asterkarma.com. It does not send messages directly from the website. For server-side delivery without requiring the visitor to open an email app, connect a form backend or Cloudflare Pages Function later.
