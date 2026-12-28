# AcessIQ
Java 21, Jakarta Servlet and MySQL course project for auditing individual web pages. The Java application handles authentication, JDBC, scoring, reports and AI requests. A Node.js worker uses Playwright and axe-core for browser measurements. The web interface uses HTML, CSS and JavaScript.
## Open the project

Extract the ZIP and open the inner AcessIQ folder in VS Code. The folder must contain start.sh and pom.xml. Install the prerequisites below and press Ctrl+Shift+B or run `bash start.sh`. The launcher runs setup on first use. For subsequent launches it reuses your database. If you already have an acessiq database, use the existing database instructions below before starting. Keep .env private.

## Audit Studio

After registration choose Try demo to run an actual accessibility audit of the intentionally inaccessible campus bookshop. Or submit an authorized public page with its full https:// URL. Each report stores a JPEG of the first viewport in MySQL alongside the findings. Do not submit sensitive pages. Markers identify the first located visible example for each rule. Markers can overlap. Use the findings list for all rules, including off-screen elements. The simulator changes only the screenshot. Grayscale, blur, low contrast and dimming approximate visual barriers. They do not reproduce individual disabilities.

Select a marker to jump to Fix Studio. Compare the original markup with an illustrative repair. Edit your own site's source and rescan to verify the result. Mark fixed is a manual tracking action. The AI option requires the local model described below. Choose Print / PDF and then Save as PDF for a PDF copy.


## Start on Ubuntu 24.04

Extract the ZIP. Open a terminal in AcessIQ, the folder containing setup.sh. Use a regular user account with sudo access. Install the prerequisites you need.

```bash
sudo apt update
sudo apt install openjdk-21-jdk mysql-server curl openssl
sudo systemctl enable --now mysql
node --version
npm --version
```

If Node or npm is missing, run `sudo apt install nodejs npm`. Use Node 18 or newer. Then run

```bash
bash setup.sh
bash run.sh
```

Embedded Tomcat 10.1 runs the HttpServlet in App.java. You do not need a separate Tomcat installation. Setup downloads the JDBC driver, Gson, browser tools and Chromium. It uses sudo mysql to create a new local database and user named acessiq. If Chromium reports missing system libraries, run `sudo ./node_modules/.bin/playwright-core install-deps chromium` and retry. Setup requires internet. The demo works offline after installation.

Open http://127.0.0.1:8080 and choose **Create a developer account**. Use 10–128 characters for your password. The separate administrator login is in the hidden .env file created during setup. Keep it private. The first launch creates the administrator. Later changes to .env do not reset an existing account. Press Ctrl+C to stop. Use `bash run.sh` for subsequent starts.

### Existing database or password-based MySQL root login

Before setup, create an empty database and a dedicated account with SELECT, INSERT, UPDATE, DELETE, REFERENCES and CREATE on that database. Create a local .env file with your values in Bash syntax, then run `chmod 600 .env` and the two scripts above. Setup skips database provisioning when .env exists.

```
DB_URL='jdbc:mysql://localhost:3306/acessiq'
DB_USER='acessiq'
DB_PASSWORD='replace-with-database-password'
ADMIN_EMAIL='admin@acessiq.local'
ADMIN_PASSWORD='replace-with-a-long-unique-password'
```

The Java program creates the tables automatically. If setup stops because the database already exists, check the existing database and permissions before using this method. Do not delete existing data. For IDE use, import pom.xml, select JDK 21, set the project root as working directory, and supply the same environment variables to iq.App. The shell launcher does not require Maven.

## Enable AI recommendations

Install [Ollama](https://ollama.com/download) and start its local service. If it is not already running, run `ollama serve` in a separate terminal. Download a model and start AcessIQ with its name.

```bash
ollama pull qwen2.5-coder:1.5b
OLLAMA_MODEL=qwen2.5-coder:1.5b bash run.sh
```

Open a finding and choose **Ask AI**. The Java client sends the rule title and the first affected example to the local model on port 11434. Generated advice is stored with that report. Review code before applying it. Without Ollama, axe explanations and built-in examples remain available. The app never edits the scanned site.

## Five-minute course demonstration

1. Register a developer. Choose **Try demo**. The worker reads demo.html and runs real browser checks.
2. Show the six failed rules. Discuss missing image text, low contrast, an unnamed button, an unlabeled field, positive tabindex and a focusable element hidden from assistive technology.
3. Expand a selector, compare the original markup with the example and use Ask AI if enabled. Mark one rule fixed and filter for open rules. Reopen the report from the dashboard to show persistence.
4. The comparison panel shows score changes and newly detected or cleared rules for the same URL. Use Copy example to copy a suggested repair. Demonstrate a verified improvement. Back up demo.html, then change the empty button to `<button aria-label="Search books"></button>`. Rescan and compare the two reports. Restore the original file before running tests.
5. Download a text report or choose Print / PDF and select Save as PDF. Sign in as administrator in another browser profile to show audit counts and disable or re-enable a developer.

## Design and scope

- App.java serves the interface and JSON endpoints on loopback only. Sessions expire after eight hours or a restart. Passwords use salted PBKDF2-HMAC-SHA256. JDBC queries bind parameters. The server checks report ownership on reads and writes.
- schema.sql defines accounts (email primary key) and audits (UUID primary key, owner_email foreign key). Each account owns zero or more audits. A report JSON snapshot stores issues, selectors, markup, manual checks, status and optional AI guidance. Rescans create new snapshots.
- Auditor.java limits concurrent scans to two and stops a worker after 45 seconds. The score is the rounded percentage of conclusive axe rules that pass. Incomplete checks, inapplicable rules and manual status changes do not affect it. Each failed rule counts once regardless of affected element count. This is a project metric, not a WCAG certification.
- worker.cjs checks WCAG 2.0/2.1 A and AA tags plus best practices at 1280 × 900. It accepts public IPv4 HTTP(S) pages on standard ports, up to four redirects, 12 external stylesheets and 2.5 MB per fetched file. It keeps 20 examples per failed rule.
- Page scripts, image loads, fonts and frames are blocked. JS-rendered websites, login pages, interaction states and complex backgrounds may produce incomplete or misleading results. Keyboard rules flag some structural problems. Test actual tab order, focus traps, menus, dialogs and screen readers manually.
- Intended for local coursework. Audit only authorized, non-sensitive pages. URLs and markup are stored in MySQL. Avoid URLs with credentials or private tokens. Do not expose the service publicly. Production deployment requires separate scanner isolation, network controls, resource limits and security review.

## Tests

With the app running against a disposable test database, run `node test.cjs`. This creates test accounts and a report. To include admin tests, run `set -a; source .env; set +a; node test.cjs` in the project directory. An initial HTTP 401 before sign-in is expected.

For the optional simulated AI test, stop Ollama on a test machine and run `node mock-ai.cjs` in one terminal. Start the app with `OLLAMA_MODEL=mock bash run.sh` in another and run `TEST_MOCK_AI=1 node test.cjs` in a third. Stop the mock before using Ollama.

The servlet build was compiled using Java 21 and tested on embedded Tomcat using H2 in MySQL mode and a mock model. Browser tests covered signup, the six demo findings, repeat scan comparison, status persistence, export, mobile report width, account isolation and admin controls. MySQL installation, external URL scans, real Ollama output and PDF printing still need local verification.

## Audit local HTML

Choose Upload files for one or more pages, or Paste code for HTML in the editor. The limit is 1 MiB of UTF-8. Include CSS inside <style>. The scanner blocks scripts and remote resources. Submit rendered HTML for frameworks, JSP or other templates. Snippets may produce document-level warnings for omitted titles, language and landmarks.

Run examples/test.html and choose Edit & rescan. Add text to the empty button and run again. Look for button-name under the cleared rules. Keep the same mode and report name for comparisons. examples/fixed.html shows all three repairs.

The browser keeps drafts in memory until logout or refresh. Reopen a saved report after refresh and select the file again or paste your updated source. Reports in MySQL contain a screenshot and affected markup. Avoid sensitive inputs.

## Update an existing installation
Stop the old server. Extract this archive over the existing AcessIQ folder, preserving .env, lib, and node_modules. No database migrations are required. From that folder run bash run.sh. For a fresh installation follow the setup instructions above.

## Upload folder or files
Choose Upload folder and select examples/shop in Chrome or Edge. The browser asks for access to the directory. Review its contents first. Select a page to edit and run an individual audit, or choose Audit all pages. The summary links to separate saved reports. The two sample pages demonstrate an unnamed button and a contrast error from a nested JSP page's linked stylesheet.

Upload files works for one file or a multi-selection. Select sibling CSS files alongside the page. Use folder mode for nested paths. Use the web root for root-relative CSS. Local stylesheets are passed to the local scanner with each page. Hidden directories, node_modules, vendor, target, coverage, unsupported files and oversized files are skipped. Check the displayed count before scanning. Select a smaller subfolder if the project exceeds 30 pages, 1 MiB per file, 1 MiB total CSS or 8 MiB combined. Single-file mode also accepts .txt markup. ZIP files must be extracted.

Supported page extensions include HTML, HTM, XHTML, JSP, JSPX, PHP, ASPX, Vue, Svelte, Astro, EJS, HBS, Twig and NJK. The scanner checks static markup only. It does not compile components, execute server code or audit arbitrary programs. Template results are approximate. For dynamic applications supply the final rendered HTML. Local images, fonts and scripts are blocked. Avoid submitting secrets, private code or personal information.
