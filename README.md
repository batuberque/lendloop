# LendLoop

LendLoop is a tool-lending board for a neighborhood. Members list tools, ask to borrow them for a date range, approve or decline requests and confirm returns. Visitors who are not signed in see only the name and category of available tools. An admin can remove listings, see all loans, mark Trusted Lenders and see automation failures. The stack is Next.js 16 (App Router), Clerk 7, Convex, n8n and TypeScript. I wrote the code in this repository with the help of an LLM.

Notifications are mocked. No email, chat or SMS leaves the system.

![Public page in the light theme: tagline, sign-in button and the available tools with name and category](screenshots/public.png)

![Tools page in the dark theme: category filter, availability, lender names and a Trusted Lender mark](screenshots/tools.png)

![Incoming requests: one request to answer, and an overdue loan with "Overdue reminder: sent" in its activity](screenshots/incoming.png)

## Setup

You need Node.js 22.13 or newer in the 22 line, or 24 and later, pnpm 10, Docker with Compose, `openssl`, `curl` and a free Clerk account. Keep the order below.

1. Install the packages.

   ```bash
   pnpm install
   ```

2. Create a Clerk application and configure it.

   - Under **User & authentication**, **User model**, turn on first and last name and make the first name required. Last name stays optional.
   - Activate the Convex integration at <https://dashboard.clerk.com/apps/setup/convex> and copy the Frontend API URL (`https://<your-app>.clerk.accounts.dev`).
   - Under Sessions, set the session token claims to:

     ```json
     { "aud": "convex", "name": "{{user.full_name}}", "email": "{{user.primary_email_address}}" }
     ```

   The app refuses an account whose token has no email.

3. Create `.env.local`, then fill in the two Clerk keys from the **API keys** page of the Clerk dashboard. Leave the three Convex lines empty.

   ```bash
   cp .env.example .env.local
   ```

4. Start a local Convex backend. No Convex account is needed. Keep this terminal open: n8n writes results back to it.

   ```bash
   CONVEX_AGENT_MODE=anonymous npx convex dev
   ```

   The backend listens on port 3210 and the HTTP actions on port 3211. The command fills the Convex lines in `.env.local`. **On the first run the push fails** and says that `CLERK_JWT_ISSUER_DOMAIN` is not set, because `convex/auth.config.ts` reads it. This is expected. Leave the command running and do step 5. It then pushes again by itself.

5. In a second terminal, set the Clerk issuer.

   ```bash
   npx convex env set CLERK_JWT_ISSUER_DOMAIN https://<your-app>.clerk.accounts.dev
   ```

6. Create the two HMAC secrets and give the same values to n8n and Convex. There is one secret for each direction.

   ```bash
   (umask 077; printf 'CONVEX_TO_N8N_SECRET=%s\nN8N_TO_CONVEX_SECRET=%s\n' "$(openssl rand -hex 32)" "$(openssl rand -hex 32)" > .env.n8n.local)
   npx convex env set --from-file .env.n8n.local
   ```

   The values in `.env.n8n.local` and in Convex must be equal. If they differ, every signature check fails.

7. Tell Convex where n8n receives events.

   ```bash
   npx convex env set N8N_WEBHOOK_URL http://127.0.0.1:5678/webhook/loan-events
   ```

8. Start n8n, store the secrets as n8n credentials, and import and publish the four workflows.

   ```bash
   ./scripts/setup-n8n.sh
   ```

   n8n runs on <http://localhost:5678>. On your first visit it asks you to create a local owner account.

9. Start the app and open <http://localhost:3000>.

   ```bash
   pnpm dev
   ```

10. Make the first admin. Sign in to the app once, so that your user row exists, then run:

    ```bash
    npx convex run users:setRole '{"email":"you@example.com","role":"admin"}'
    ```

    The command prints nothing on success. The **Admin** link appears in the app.

If a `convex` command prints its success line but does not return, press Ctrl+C. The value is saved.

If you switch to another Clerk application, clear the local `users` table. The same person gets a new identity there.

## Environment variables

| Name | Where it lives | Purpose |
|---|---|---|
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | `.env.local` | Clerk in the browser. `next.config.ts` also derives the Clerk origin for the CSP from it |
| `CLERK_SECRET_KEY` | `.env.local` | Clerk on the Next.js server |
| `NEXT_PUBLIC_CONVEX_URL` | `.env.local`, written by `convex dev` | Convex client address, also in the CSP |
| `NEXT_PUBLIC_CONVEX_SITE_URL` | `.env.local`, written by `convex dev` | Convex HTTP actions address. The app code does not read it |
| `CONVEX_DEPLOYMENT` | `.env.local`, written by `convex dev` | Which deployment the Convex CLI uses |
| `CLERK_JWT_ISSUER_DOMAIN` | Convex | Issuer of the tokens that Convex accepts |
| `N8N_WEBHOOK_URL` | Convex | n8n webhook for loan events |
| `CONVEX_TO_N8N_SECRET` | Convex and `.env.n8n.local` | Signs calls from Convex to n8n |
| `N8N_TO_CONVEX_SECRET` | Convex and `.env.n8n.local` | Signs calls from n8n to Convex |
| `CONVEX_SITE_URL` | n8n container, optional in `.env.n8n.local` | Where n8n reaches Convex. Default `http://host.docker.internal:3211` |
| `TIMEZONE` | optional in `.env.n8n.local` | Time zone of the 08:00 reminder schedule. Default UTC |

## Try it

Use two accounts, A and B. Open B in a private window.

1. A: **My listings**, **List a tool**.
2. B: **Tools**, **Request to borrow**, pick the dates, **Send request**.
3. A: **Incoming requests**, **Approve**.
4. B: **My requests**, open **Activity** on the loan. A notice goes `queued`, then `sending`, then `sent`.
5. In n8n, open the executions of **LendLoop: loan notifications**, pick the latest run and open the node **Send mock notification**. Its output has the recipient and the message text.
6. A: **Mark as returned**.

`sent` means that n8n built the message and reported success to Convex. Nobody receives anything. The message exists only in the n8n execution log.

**Overdue reminder.** A loan cannot be created in the past. Either approve a loan that ends today and wait until the next UTC day, or open `npx convex dashboard` while `convex dev` runs and set `startDate` and `endDate` of an approved row in `loans` to past dates (`YYYY-MM-DD`, the start not after the end). Then open **LendLoop: overdue reminders** in n8n and run it with the **Execute** button at the bottom of the editor. It also runs daily at 08:00. There is one reminder for each loan and day, so a second run on the same day sends nothing new for a loan that was already reminded. n8n does not call the error workflow for runs that you start by hand.

**Failure.** Run `docker compose stop n8n`, create a request, and wait about 15 minutes. The admin then sees the notice under **Admin**, **Automation**. Start n8n again with `docker compose start n8n`.

## Architecture

```mermaid
flowchart LR
  B[Browser] --> N[Next.js]
  B <-->|sign in| C[Clerk]
  B <-->|queries and mutations, with Clerk token| X[Convex]
  N -->|public tool list| X
  N --> C
  X -->|signed webhook| W[n8n]
  W -->|signed claim and result| X
```

`proxy.ts` only redirects signed-out visitors early. All access rules are in the Convex functions.

### The path of one notification

1. **Outbox row.** The mutation that creates a request or changes a loan status writes a row to `automationEvents` in the same transaction (`enqueue` in `convex/automation.ts`). The row has a unique key, `<loanId>:<kind>:<status>`. The state is `queued`.
2. **Signed webhook.** A scheduled action (`deliver`) posts the message to n8n. It signs `<timestamp>.loan-events.<body>` with HMAC-SHA256. n8n checks the signature over the raw body and rejects a timestamp more than 300 seconds off with a 401. A valid call gets a 202.
3. **Claim.** n8n calls `/n8n/events/claim` with the key and its execution id. Convex sets the row to `sending` and allows only that run to send. A second delivery of the same event gets `claimed: false` and stops.
4. **Send.** The mock node builds the text.
5. **Write-back.** n8n calls `/n8n/events/complete`. Convex accepts it only from the run that holds the claim, so repeating it changes nothing.

The overdue workflow is pulled instead of pushed. n8n calls `/n8n/overdue`, and Convex creates and claims the reminder rows in one step. One run handles the 200 oldest overdue loans. Newer ones get no reminder until some of those are returned.

### Retries and failures

- Convex tries a delivery 5 times, with waits of 10, 40, 160 and 640 seconds. A try fails when n8n is unreachable (10 second timeout), answers with an error, or does not claim the event within 60 seconds after the try started. The mutation that schedules a try also schedules this check, so a try that is lost in a Convex restart is repeated too. After the fifth failure the row is `failed`.
- The n8n call into Convex is tried 3 times, 2 seconds apart.
- A claim lasts 15 minutes. If a run reports nothing in that time, the row becomes `failed`.
- A failed n8n run triggers **LendLoop: automation errors**, which calls `/n8n/failures`. Convex stores the failure and marks the rows of that run as `failed`. If Convex is the part that is down, this report is lost and the 15 minute limit covers the claimed rows.
- The admin sees two lists under **Admin**, **Automation**: **Failed n8n runs** (time, workflow, node, error) and **Failed notifications** (time, notice, tool, error). Each shows the latest 20. Members see **not delivered** in the activity of the loan.
- There is no resend button. A loan notice that failed after it was claimed is not sent again. An overdue loan gets a new reminder the next day.

## Security and data minimization

| Decision | Reason |
|---|---|
| Every rule is checked in the Convex function | A client can call any public function directly. Hiding a button protects nothing |
| The user row comes from the verified token, never from client input | Nobody can write another person's row or set their own role. Members choose their own display name in Clerk |
| Admin is granted only through `users:setRole`, an internal mutation | No client call can promote anyone |
| `loans.decide`, `cancel` and `markReturned` check who asks before they check the status | A stranger with a loan id cannot learn its status |
| The public query returns tool name and category, and only for tools that are not booked | A visitor learns nothing about members |
| The public page is rendered on the server, and the Convex client is only in signed-in routes | Visitors open no live connection |
| Member emails are returned only to admins. Members see each other's names | Lenders and borrowers need names. Nobody else needs emails |
| n8n gets the event key, kind, status, tool name, dates, the recipient's first name and email, and for reminders the days overdue | This is what the message needs. No user ids, last names or descriptions. The key contains the loan id |
| One HMAC secret per direction, and the path is part of the signed text | A leak of one secret does not open the other direction. A signature for one endpoint fails on another |
| Secrets are stored as n8n credentials and the setup script passes them from `.env.n8n.local` to the container through stdin | They are not in the workflow files or in the container environment |
| n8n listens on `127.0.0.1` only | The editor is not reachable from the network |
| Removed tools are hidden, not deleted | Past loans can still show the tool name |
| Security headers and an enforced Content Security Policy (`next.config.ts`) | They limit which origins can be loaded and block framing |

Known limits:

- Anyone who can sign up in the Clerk application is a member. There is no invitation and no check that a person lives in the neighborhood.
- Names are not verified. A member can use a neighbor's name in Clerk, and a lender sees only the name on a request, not the email.
- Tool names are free text and public. Someone can type personal data into one.
- The CSP allows inline scripts (`'unsafe-inline'`). Nonces would remove the static pages. React escaping is the protection against injected markup.
- A signature is valid for 300 seconds and there is no nonce. A captured call can be replayed in that window. The claim stops a second send of an event that is `sending` or `sent`. Local traffic is plain HTTP.
- A run that sends and then fails to report it is shown as `failed` although the message went out. A later delivery or run for the same key could send it twice. Delivery is not exactly once.
- n8n keeps the message, with first name and email, in its execution log. I did not configure a retention period. Its encryption key is in the same Docker volume as the credentials.
- There is no rate limit on requests or the HTTP endpoints. A member can have 50 listings at a time, so one account cannot fill the board. Several accounts still can.
- A loan stores no copy of the tool name. If the lender renames a tool, its current and past loans show the new name.
- Lists stop at 200 rows. **Incoming requests** and the admin loan list give those rows to open loans first.
- Events and failures are never deleted. Deleting a Clerk account does not delete the data in Convex.
- The app shows no contact details after approval. Neighbors arrange the handover outside the app.
- An approved loan cannot be cancelled. The lender ends it with **Mark as returned**.
- Approval books the tool until it is returned, also when the loan starts later. There is no limit on how far ahead a loan can start.
- Days change at midnight UTC, so badges can change a few hours away from local midnight.

## Tests and checks

```bash
pnpm test        # Vitest: Convex functions (access rules, loan rules, automation), n8n signatures, date formatting, color contrast, the drawing on the public page
pnpm typecheck   # TypeScript
pnpm lint        # ESLint
pnpm build       # production build, needs .env.local
```

The tests run the Convex functions in memory with `convex-test`. They need no running backend, Clerk or n8n. For n8n they run only the code nodes that build and check signatures. They do not run whole workflows or a browser.

The n8n workflows were also tried against the running stack: wrong and old signatures, repeated events, n8n stopped, Convex unreachable and a failing run. With the schedule set to every minute, it fired by itself and left one reminder for the overdue loan. On a local production build, Lighthouse (mobile, public page, median of 3 runs) gave 95 for performance and 100 for accessibility. A scripted browser run with three signed-in users covered one loan from listing to return, and an axe scan of every page in both themes found nothing. Not tested: a screen reader, Safari, Firefox or a real phone.

## What I would change for production

- **Hosting:** Next.js on a managed host, Convex cloud, and n8n with a persistent database, HTTPS, a fixed `N8N_ENCRYPTION_KEY` and backups. The editor would not be public.
- **Environments:** separate Clerk and Convex instances for production, with their own keys and secrets.
- **Secret rotation:** accept the old and the new HMAC secret for a short overlap, and rotate on a schedule. Add a nonce if replays matter.
- **Membership:** invitations or an approval step before a new account can see members' listings.
- **Rate limits:** on requests, listings and the signed HTTP endpoints.
- **Pagination:** `usePaginatedQuery` instead of the 200-row caps, and a cursor loop in the overdue job.
- **Notifications:** a real email provider in place of the mock node, with its message id as an idempotency key, bounce handling, an opt-out and a resend button for admins.
- **Monitoring:** alerts on failed events and on a missing daily run, plus error tracking for the app.
- **Retention:** delete old `automationEvents` and `automationFailures` on a schedule, and prune n8n execution data.
- **Account deletion:** a Clerk webhook that removes or anonymizes the user's row and listings.
- **CSP:** nonces instead of `'unsafe-inline'`, and accept dynamic rendering for that.
