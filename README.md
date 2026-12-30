# Tusk

A simple helpdesk / ticket tracker. Customers file tickets in projects, agents work on them, admins manage projects and users.

Built with ASP.NET Core 10, EF Core and PostgreSQL, with a React and TypeScript frontend.

## Quick start (Docker)

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/).

```sh
cp .env.example .env    # then fill in the values
docker compose up -d --build
```

Open `http://localhost:3000` and register (the confirmation email shows up at `http://localhost:8025`), or [create an admin](#creating-the-first-admin) first. Database migrations are applied automatically on startup. The API is also available directly at `http://localhost:8080`.

The virus scanner needs about 1 GB of memory and up to a minute to start; until then, files can't be uploaded, but everything else works.

To stop it: `docker compose down` (add `-v` to also delete the database and all uploaded files).

## Running locally for development

For day-to-day development you can run the API and the frontend yourself and keep only the database and the test mailbox in Docker.

You need the [.NET 10 SDK](https://dotnet.microsoft.com/download), [Node.js 24](https://nodejs.org/) and a `.env` file (see above).

1. Start the database, apply migrations and start the [test mailbox](#email):

   ```sh
   docker compose up -d migrate mailpit
   ```

   Uploaded files aren't checked for viruses in this setup. The full Docker setup does check them.

2. Set the API's secrets (once). Use the same password as in `.env`:

   ```sh
   dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=tuskdb;Username=postgres;Password=<your password>" --project Tusk.Api
   dotnet user-secrets set "Jwt:Key" "<random string, at least 32 characters>" --project Tusk.Api
   ```

3. Run the API:

   ```sh
   dotnet run --project Tusk.Api
   ```

   It runs at `http://localhost:5054`, with Swagger UI at `http://localhost:5054/swagger`.

4. Run the frontend in a second terminal:

   ```sh
   cd Tusk.Web
   npm ci
   npm run dev
   ```

   Open `http://localhost:5173` (not `127.0.0.1`, or the login cookie won't work). To use the API from Docker instead, put `VITE_API_URL=http://localhost:8080` in `Tusk.Web/.env.development.local`.

## Configuration

`.env` (used by Docker Compose, never committed):

| Variable | Description |
|---|---|
| `POSTGRES_USER` | Database user |
| `POSTGRES_PASSWORD` | Database password |
| `JWT_KEY` | Secret used to sign login tokens, at least 32 characters |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Optional. Creates the first admin on startup (see below) |
| `APP_URL` | Optional. The address people open Tusk at, used for links in emails. Default: `http://localhost:3000` |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_SECURITY`, `EMAIL_USERNAME`, `EMAIL_PASSWORD`, `EMAIL_FROM` | Optional. Your mail provider, for sending real email (see below) |

### Email

By default no email leaves your computer. [Mailpit](https://mailpit.axllent.org/) catches every message and shows it at `http://localhost:8025`.

To send real email, set the `EMAIL_*` variables to your provider's SMTP details; `.env.example` has an example. `EMAIL_SECURITY` is `StartTls` (usually port 587) or `SslOnConnect` (usually port 465). If a setting is wrong, the API refuses to start and says why.

## Roles

| Role | Can |
|---|---|
| Customer | File tickets, see, comment on, close and reopen their own tickets |
| Agent | Work on any ticket: take, assign, label, change status and priority |
| Admin | Everything an agent can, plus take over a colleague's ticket, manage projects, labels and user roles |

New users always register as **Customer** and can log in once they have confirmed their email. An admin can change a user's role under **Admin > Users** (each user has exactly one role; the last admin can't be demoted). A role change applies at once. Logins last 60 minutes; setting a new password ends them on all devices.

### Creating the first admin

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env` and (re)start with `docker compose up -d`. When running with `dotnet`, use user-secrets instead:

```sh
dotnet user-secrets set "Admin:Email" "admin@example.com" --project Tusk.Api
dotnet user-secrets set "Admin:Password" "<password>" --project Tusk.Api
```

If there is no admin yet, the API creates that account with the Admin role on startup; it then logs in like any other user. Good to know:

- It only creates the account if the email isn't taken. An existing user with that email is **not** promoted (a warning is logged), so pick an email nobody has registered with.
- Once there is an admin, these settings do nothing. Admins change their own email and password on their profile page.
- If the password doesn't meet the rules, or only one of the two is set, the API refuses to start and says why.

## API overview

Login returns a token and also sets it as an `httpOnly` cookie. All endpoints except register, confirming the email, resetting the password, confirming a new email, login and logout need that cookie or a `Authorization: Bearer <token>` header. If a request has both, the header is used.

Outside local development the cookie is marked `Secure`, so it needs HTTPS. Set `Jwt__SecureCookie=false` to run over plain HTTP.

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/register`, `POST /api/auth/confirm-email`, `POST /api/auth/resend-confirmation`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `POST /api/auth/confirm-new-email`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Your profile | `GET /api/profile`, `PUT /api/profile/name`, `PUT /api/profile/password`, `POST /api/profile/email` |
| Projects | `/api/projects` |
| Tickets | `/api/projects/{projectId}/tickets` |
| Ticket history | `GET /api/projects/{projectId}/tickets/{id}/history` (who changed what and when, staff only) |
| My tickets | `GET /api/tickets/mine`, `GET /api/tickets/assigned` |
| Staff queue | `GET /api/tickets` (all projects, oldest first; `?unassigned=true` for tickets nobody has taken, `?excludeClosed=true` to leave out closed ones) |
| Sorting, all ticket lists | `?sortBy=priority&descending=true`; columns: `title`, `status`, `priority`, `project`, `customer`, `assignedTo`, `created` |
| Labels (staff only) | `/api/labels` (only admins can change the list), `PUT` and `DELETE /api/projects/{projectId}/tickets/{id}/labels/{labelId}`; filter any ticket list with `?labelId=` |
| Comments | `/api/tickets/{ticketId}/comments` |
| Assignable users | `GET /api/users/assignable` (agents and admins, staff only) |
| Attachments | `POST /api/attachments` (form field `file`), `GET /api/attachments/{id}`, `DELETE /api/attachments/{id}` (only before it's used) |
| Admin | `GET /api/admin/users-with-roles`, `PUT /api/admin/users/{userId}/role`, `GET /api/admin/upload-usage`, `PUT /api/admin/users/{userId}/double-upload-limit` |
| Health | `GET /health` (no token needed) |

Tickets and projects carry a `version` number that goes up on every change. When editing a ticket's content or a project, send back the `version` you last read. If someone changed it in the meantime, you get `409 Conflict` with the current data, so nothing is silently overwritten.

To attach files, upload each one first, then list the returned ids as `attachmentIds` when creating a comment or a ticket, or editing a ticket. Limits: 10 MB per file, 5 files per comment or ticket, 200 MB per person in 24 hours; images, PDF, text, Office and zip files. People who reach the 200 MB show up under **Admin > Uploads**, where an admin can double their limit for 24 hours. Every file is checked for viruses first; an infected one is refused with `400`, and if the scanner isn't running, uploads get `503`. Uploads that are never used are deleted after a day. With Docker, files are kept in the `attachments-data` volume; with `dotnet run`, in `Tusk.Api/App_Data/attachments` (change it with `Attachments:Path`).

Only one person works on a ticket at a time. `PUT .../tickets/{id}/take` assigns a free ticket to you and sets it to in progress; if someone already has it, you get `409 Conflict`. Only the person who has a ticket, or an admin, can reassign or unassign it. Admins can take it over with `take?takeOver=true`. When an agent or admin comments on a free ticket, they get it automatically, unless they reported it themselves.

See Swagger UI for the full list, request bodies and responses.

## Tests

```sh
dotnet test Tusk.slnx
```

Docker must be running: some tests start a temporary PostgreSQL or Mailpit container.

For the frontend, run `npm test` in `Tusk.Web`.
