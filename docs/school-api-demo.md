# School Web and Server API alignment

The local Demo mode remains available with in-memory sample data. Production is built with `VITE_APP_MODE=live` and uses the existing same-origin PHP endpoints under `/api/auth/school/` and `/api/school/`. Endpoint fields and actions follow `Server/docs/openapi-school.json` and the implementation under `Server/includes/school/`; no API secret is sent to the browser. See [deployment.md](deployment.md) for the current server and future domain setup.

## API coverage

| Web area | Existing Server operations |
| --- | --- |
| Sign-in and account | login, session, logout, password |
| School settings | profile, logo upload |
| Recipients | directory, paged student search |
| School setup | organization actions, student and account actions, CSV import, server status |
| Notices | paged list, create, edit, revoke, history |
| Terms | create, edit, list |
| Timetable | paged class lists, detail, base upload, temporary whole-week replace/cancel, history, restore |
| Calendar | history, full version upload, restore, original file download |
| Ad review | paged list, decision, withdraw, resubmit, history |
| Dashboard | authoritative API metrics and sparse seven-day review trend |

API calls are same-origin, omit browser ambient credentials, use a short-lived Bearer token, and follow all result pages. A 409 refreshes current state before retry. Session tokens are stored in session storage unless “remember me” selects local storage; plaintext passwords are never persisted. Changing a password revokes all administrator sessions.

Notice editing preserves the entire structured recipient selector until the operator changes scope. Temporary timetable files replace whole selected weeks. A temporary calendar arrangement is merged into the current original ICS and uploaded as a complete new version because Server has no separate arrangement endpoint. Account and logo updates use the existing profile endpoints.

## School setup

`GET /api/school/directory.php` returns `campuses`, `compounds`, `departments`, and `classes`. `POST` uses `action` with these field sets:

- `create_campus`: `areaName`, optional `areaAddress`
- `update_campus`: `areaID`, `areaName`, `areaAddress`
- `create_compound`: `compoundName`
- `update_compound`: `compoundID`, `compoundName`
- `create_department`: `compoundID`, `departmentName`
- `update_department`: `departmentID`, `departmentName`
- `create_class` and `delete_class`: `compoundID`, `departmentID`, `classID`

`GET /api/school/students.php` returns paged items with `accountEnabled`, `accountUserName`, and `accountUserID`. It accepts exact `studentNumber`, partial `name`, and the three scope IDs. `POST` uses `action` with these field sets:

- `create_student`: `studentNumber`, `studentName`, optional `gender`, `compoundID`, `departmentID`, `classID`, optional paired `userName` and `password`
- `update_student`: `studentID`, `studentNumber`, `studentName`, optional `gender`, `compoundID`, `departmentID`, `classID`
- `activate_account`: `studentID`, `userName`, `password`
- `reset_password`: `studentID`, `password`
- `disable_account` and `enable_account`: `studentID`

Create and account actions return `{student, account}`. `account` is `null` or `{userID,userName,enabled}`. Update returns `{student}`. Passwords are request-only and are never displayed, returned, or persisted by the page. The client limits are 64 characters for `studentNumber`, 100 for `studentName`, 20 for `gender`, and 100 for `userName`. Passwords are limited to 72 UTF-8 bytes and cannot contain NUL.

CSV upload uses multipart fields `action=import_csv` and `file`. Its exact header is `studentNumber,studentName,gender,compoundID,departmentID,classID,userName,password`. `studentNumber` remains a string so leading zeros survive. `userName` and `password` must appear together. The browser validates the complete file before submission; Server validates the complete batch again and writes nothing when any error exists. Errors are `{line,message}`. The import limit is 10 MiB and 10000 student rows. Successful responses contain counts only and never passwords.

`GET /api/school/system.php` returns `status`, `version`, `schoolID`, `timezone`, `currency`, `publicBaseURL`, `database`, `uploads`, `migration`, `license`, and `checks`. `schoolClient.loadSystem()` consumes it before business data is normalized. `DemoContext` creates the runtime from the same response, and Dashboard, notices, schedules, ad review, and School setup use its timezone and currency. The School setup status section displays the complete response.

## File import

Import is shared across notices, timetable/calendar ICS, and school logos. It validates file size, extension, content signatures and parseable structure before displaying a preview. The user must explicitly apply or submit the imported content.

DOCX conversion runs in the browser with external file access disabled. Paragraphs, lists, links and tables convert to Markdown; HTML is rendered through a sanitized Markdown renderer. Embedded images are not uploaded or rendered and are reported in the preview. `.docx`, Markdown and UTF-8 text are supported. Legacy binary `.doc` must be opened in Word/LibreOffice and saved as `.docx`; renaming `.doc` does not convert it. ICS structure is checked before Server performs authoritative recurrence, timezone and week validation. Logo content is checked by image signature and dimensions.

## Remaining boundaries

- The IP-only deployment is HTTP pending a domain and trusted TLS certificate; do not use routine administration over an untrusted network until HTTPS is enabled.
- Advertising history is fetched explicitly to avoid unnecessary paged requests. Unavailable exposure, click, live-user and revenue metrics remain unavailable rather than simulated.
- Old student credentials remain separate from `school_admin_accounts`.
- `npm run build`, `npm run lint`, and the Node test suite validate the Web client. PHP deployment validation and limitations are recorded in the Server handoff and validation documents.
