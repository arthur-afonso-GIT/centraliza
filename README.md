# Centraliza

### Access the deployed application

**[ Open Centraliza VISAT](https://centralizavisat.vercel.app/)**

[▶ Watch the screencast](assets/centraliza-screencast.mp4)

<p align="center">
  <img src="assets/centraliza-logo.png" alt="Centraliza VISAT logo" width="450">
</p>

A shared workspace for Occupational Health Surveillance (VISAT).
Request management, team coordination, and traceability throughout the inspection workflow.

---

## Overview

Centraliza is a web application project for organizing the daily work of VISAT managers and inspectors. Its goal is to bring requests, deadlines, activity records, meetings, and internal communication into one platform.

VISAT receives requests from institutions such as the Public Labor Prosecutor's Office (MPT), the Regional Labor Court (TRT), health councils, and labor unions. Centraliza is intended to help the team follow these requests from assignment through execution and management review.

The repository currently provides authenticated navigation and an operational request workflow backed by a Django API and PostgreSQL, including management review and protected evidence files.

## Core capabilities

Available in the current version:

- **Responsive workspace** — shared layout and navigation across Home, Agenda, Notices, Requests, and Chats.
- **Authenticated roles** — sign in as a manager or inspector using Django sessions protected by CSRF.
- **Request management** — managers can create, edit, assign, reassign, cancel, and filter team requests by assignee, deadline, or overdue state.
- **SEI reference** — every new request requires a process number; normalized duplicates are blocked across teams. Managers can request access to an existing request, and managers of participating teams can approve or reject it.
- **Assisted SEI intake** — managers can paste authorized label-and-value text into a temporary preview, review interpreted fields and possible duplicates, and explicitly confirm request creation; compatibility with the institutional SEI layout remains pending validation.
- **Demonstration browser extension** — on the local or deployed fictitious SEI page, a Chrome or Firefox extension reads the visible process number and requesting institution, then opens a separate Centraliza review tab. It does not connect to the institutional SEI.
- **Team directory and account management** — every member can view their own team; explicitly authorized managers can create, edit, activate, and deactivate accounts without accessing another team or deleting records.
- **Role-based operational home** — managers receive team risk and workload indicators, while inspectors receive a personal summary of deadlines, corrections, appointments, and active notices.
- **Former assignee access (HU22)** — inspectors can consult a read-only snapshot from their latest reassignment, without later request data or attachments.
- **Progress records (HU18)** — assigned inspectors record completed work and pending tasks during execution or correction. Records retain author and timestamp in the request history for authorized inspectors and managers.
- **Request details and history** — inspect complete request data, add timeline comments, submit work for management evaluation, request corrections, approve, or cancel according to role.
- **Protected evidence files** — attach, list, download, and logically remove PDF, JPEG, and PNG evidence through authorized request endpoints, with every change recorded in the timeline.
- **Team agenda** — browse commitments by day, week, or month; managers can create, edit, link requests, select participants, detect schedule conflicts, and cancel entries in Fortaleza time; inspectors can schedule alignment meetings with a title, date, start and end times, and agenda.
- **Team notices** — managers publish, edit, target, schedule, expire, and cancel urgent or informational notices; inspectors receive the active notices authorized for them.
- **Team chats** — active team members create conversations, exchange persisted messages, and filter authorized conversations by keyword, date, and participant. Message updates run every 15 seconds. Conversation search runs on the API, with cursor pagination and paginated history. Unread counters and in-app notifications remain available throughout the workspace, without exposing message text.
- **Session navigation** — redirect to the entry screen without a valid server session, preserve the session across reloads, and sign out.
- **Accessible interaction** — keyboard navigation, visible focus, a skip-to-content link, descriptive page titles, and checked color contrast.
- **Recovery states** — loading, empty, API error and retry feedback, plus a page-not-found screen.

Planned operational capabilities:

- **Inspection execution** — expand inspection-specific workflows beyond progress records and evidence files.
- **Team communication at scale** — expand operational validation and monitoring for larger teams.
- **Monitoring** — summarize pending work, overdue requests, critical activities, and team progress.

## Team workspace

The product is designed around two roles. The API currently restricts managers to their team and inspectors to requests assigned to them; the remaining responsibilities describe the product direction.

| Role | Intended responsibilities |
| --- | --- |
| Manager (Gestor) | Organize the team's requests, set priorities and deadlines, assign inspectors, evaluate completed activities, and coordinate meetings and notices. |
| Inspector (Inspetor) | Follow assigned requests, record progress and evidence, submit activities for review, and consult meetings and team communication. |

The planned workflow is assignment, acceptance, execution, management review, and completion. Requests requiring corrections return to execution before a new review.


## Project documentation

- [Contributing guide](CONTRIBUTING.md) — environment setup, development workflow, tests, pull requests, and pair programming.

The interface and supporting project documents use Brazilian Portuguese:

- [Project website](https://sites.google.com/cesar.school/g3-projetos2/kick-off) — academic context and project presentation.
- [User stories](https://docs.google.com/document/d/16kUCRMTKoWA6baSPuiB9Tu2W-Y0lDQZfsuvdFY4LZjo/edit?usp=sharing) — proposed user needs.
- [User cards + activity diagrams](https://trello.com/b/0qDLqz1F)
- [Pair programming report](https://docs.google.com/document/d/1wDZ5A5P1mDM35wur025545l33LzxW-olVBhIn_phKJM/edit?tab=t.0) — Sprint 1 and Sprint 2 summaries of HU3 (request deadlines, Silvio and Lívia) and HU4 (request priority, Victor and Antônio), including completed work, validation, and next steps.
- [Backlog](https://docs.google.com/document/d/1xlQBoN-2C-LtF59Zb2HhzJUCzOO1bQ3bnZY_P2gJNrY/edit?usp=sharing) — planned features.
- [Development plan](docs/plano-desenvolvimento.md) — tasks, validation process, and Graphify usage.
- [Operational MVP roadmap](docs/plano-mvp-operacional.md) — complete request workflow, protected attachments, managed calendar, notices, and acceptance criteria.
- [Post-MVP evolution plan](docs/plano-evolucao-pos-mvp.md) — SEI-assisted intake, role-specific dashboards, team administration, structured inspections, audit, and rollout.
- [SEI-assisted intake discovery](docs/descoberta-integracao-sei.md) — confirmed decisions, candidate fields, permission questions, anonymization, and Cycle 0 exit criteria.
- [Chat history and API pagination](docs/CHAT-04.md) — search, cursors, deployment migration, and validation.
- [Chats and conversation filters](docs/FILTRO_CONVERSAS.md) — access rules, API routes, filter behavior, and current limits.
- [Sprint 01 delivery record](docs/sprint-01.md) — user stories, delivery references, implementation context, and remaining validation.
- [Sprint 02 delivery record](docs/sprint-02.md) — request deadline and priority rules, implementation references, and remaining validation.
- [Sprint 03 delivery record](docs/sprint-03.md) — completed stories, implementation evidence, and remaining validation.
- [Sprint 04 delivery record](docs/sprint-04.md) — meetings, notices, conversations, ownership, and remaining validation.
- [Sprint 05 development record](docs/sprint-05.md) — chat P0/P1 stories, owners, implementation scope, and acceptance checks.
- [Deployment URL map](docs/urls-deploy.md) — Render and Vercel setup, including the frontend API URL.
- [Notices and Status Report plan](docs/semana-5.md) — notice MVP, final regression, code freeze, and demonstration checklist.
- [Navigation foundation](docs/semana-1.md) — responsive routes, guards, and accessibility decisions.
- [Request-list implementation plan](docs/semana-2.md) — data rules, delivery tasks, and completion criteria.
- [Request API contract](docs/contrato-demandas.md) — filters, pagination, access rules, and response format.
- [Visual palette](docs/paleta-visual.md) — red, graphite, and white identity with accessible supporting tones.
- [Screencast of the tests](https://drive.google.com/drive/folders/12SYSir8B1HeT4OVfL2s_kWwH_NuxjDJD?usp=drive_link) — Screencast of the tests for the implemented tasks.



### Home

The Home summarizes deadlines, critical requests, workload, appointments, and active notices for the selected team.

![Centraliza Home dashboard](docs/evidencias/modulos/home.png)

### Agenda

The Agenda centralizes meetings, activities, and other team commitments.

![Centraliza Agenda](docs/evidencias/modulos/agenda.png)

### Notices

Notices provide a single place for urgent and informational team communications.

![Centraliza Notices](docs/evidencias/modulos/avisos.png)

### Requests

Requests organize the workflow from SEI reference and assignment through execution and review.

![Centraliza Requests](docs/evidencias/modulos/demandas.png)

### Team

The Team area presents the current members, roles, and team-management context.

![Centraliza Team](docs/evidencias/modulos/equipe.png)

### Chats

Chats let team members create private conversations, exchange messages, and filter authorized conversations by keyword, date, or participant. The interface refreshes messages periodically. See the [chat API and filtering guide](docs/FILTRO_CONVERSAS.md).

The image below shows the earlier navigation prototype.

![Centraliza Chats prototype](docs/evidencias/modulos/chats.png)

## Technology stack

| Area | Technologies and status |
| --- | --- |
| Web interface | React, TypeScript, Vinext/Vite |
| Styling and icons | CSS, Tailwind CSS, Lucide; shadcn components supplied by the starter |
| Authentication | Django session cookie and CSRF protection through a same-origin development proxy |
| Validation | Playwright, axe-core, TypeScript, Oxlint |
| Architecture mapping | Graphify local AST extraction |
| Demo build | Sites starter with Cloudflare Workers build output; Node for local development |
| Back-end | Python, Django, and Django REST Framework |
| Database | PostgreSQL with migrations and reproducible demonstration data |

## Architecture

```text
centraliza/
├── frontend/
│   ├── app/               Routes, metadata, global styles, and error pages
│   ├── components/        Entry screen, workspace layout, and module content
│   ├── hooks/             Authenticated session lifecycle
│   ├── lib/               API clients and navigation configuration
│   ├── public/            Browser assets
│   └── tests/             Navigation, session, and accessibility checks
├── backend/               Django API, models, migrations, tests, and demo seed
├── extension-sei/         Chrome and Firefox extension for fictitious SEI pages
├── assets/                Project identity
├── docs/                  Planning, contracts, validation, and visual references
└── graphify-out/           Versioned code graph
```

Workspace coordinates session state and chooses the appropriate screen. The session hook calls the API adapter in frontend/lib/auth.ts; layout and module components handle presentation. Request filters call frontend/lib/demandas.ts, calendar ranges use frontend/lib/agenda.ts, and Chats uses frontend/lib/conversas.ts. The Django API applies role and team authorization before querying PostgreSQL.

The server is a modular Django application backed by PostgreSQL. It currently enforces authentication, request visibility, active statuses, filters, ordering, and pagination.

With 1,000 demonstration records, the local sequential request-list benchmark measured a 14.79 ms p95 and a constant four SQL queries per request. See the [request-list validation](docs/validacao-semana-2.md) for its method and limitations.

## Local development

Requirements: Node.js 22.13 or later, npm, Python 3.12 with uv, and PostgreSQL 16 or later. Copy `backend/.env.example` to `backend/.env` and set a local Django secret key and PostgreSQL credentials. Copy `frontend/.env.example` to `frontend/.env` if the API runs at a different address. These local files are ignored by Git; commit only the examples. Vite reads `CENTRALIZA_API_URL` from the frontend file when it starts.

The prepared Windows workspace uses an isolated PostgreSQL instance on port `55432`. Start it from the repository root:

```powershell
& '.\.local\postgresql\pgsql\bin\pg_ctl.exe' start `
  -D '.\.local\pgdata' `
  -l '.\.local\postgresql.log' `
  -o '-p 55432 -h 127.0.0.1' `
  -w
```

Then prepare and start the API:

```powershell
cd backend
uv sync
uv run python manage.py migrate
$env:CENTRALIZA_DEMO_PASSWORD = "Centraliza@2026"
uv run python manage.py seed_demo --total 30
uv run python manage.py seed_agenda
uv run python manage.py seed_avisos
uv run python manage.py runserver
```

In another terminal, start the interface:

```powershell
cd frontend
npm ci
npm run dev
```

Open the address printed by the terminal, normally http://localhost:3000. The frontend proxies `/api` to http://127.0.0.1:8000. Set `CENTRALIZA_API_URL` before starting the frontend to use another local API address.

### Try the SEI capture demonstration in Chrome or Firefox

For Chrome, open `chrome://extensions`, enable **Developer mode**, choose **Load unpacked**, and select the repository's `extension-sei` folder. For Firefox, open `about:debugging#/runtime/this-firefox`, choose **Load Temporary Add-on**, and select `extension-sei/manifest.json`. Firefox temporary add-ons are removed when the browser closes.

Open [the deployed fictitious process page](https://centralizavisat.vercel.app/mock-sei/processo.html). A small Centraliza notice offers **Revisar no Centraliza**; you can also click the extension icon and select **Enviar para revisão**. A new Centraliza tab opens with the process number and requesting institution ready for review. If you are signed out, log in in that new tab; the captured fields stay there until you save or cancel. Closing the tab discards the unsaved capture. For local testing, the [local fictitious process page](http://localhost:3000/mock-sei/processo.html) is also supported when the frontend is running.

The [local fictitious document page](http://localhost:3000/mock-sei/documento.html) demonstrates the distinction between process and document numbers. The [local ambiguous example](http://localhost:3000/mock-sei/ambiguo.html) asks for manual correction. These pages contain demonstration data only. Reload the extension in the browser's extension page after changing its files. The extension is restricted to the listed Centraliza mock pages; a real SEI page requires an authorized adapter and validation against anonymized examples. Government domains alone are not used to trigger the notice.

### Demonstration accounts

These credentials are only for fictitious local development data. All six accounts currently use `Centraliza@2026`.

| Profile | Usernames |
| --- | --- |
| Manager | `demo.gestor.1`, `demo.gestor.2` |
| Inspector | `demo.inspetor.1`, `demo.inspetor.2`, `demo.inspetor2.1`, `demo.inspetor2.2` |

`seed_demo` sets the password when it creates an account. It preserves the password of an account that already exists, so changing `CENTRALIZA_DEMO_PASSWORD` alone does not reset existing users.

Run the complete validation from the corresponding directories:

```powershell
cd backend
uv run python manage.py test
uv run python manage.py benchmark_demandas --requests 30 --warmup 5

cd ../frontend
npm run lint
npm run typecheck
npm run build
npm test
```

### Integrated smoke test

The ordinary Playwright suite uses an in-browser API simulation so frontend
regression remains fast and deterministic. The integrated smoke test is a
separate acceptance check: it uses the real frontend proxy, Django API and a
disposable PostgreSQL database, without intercepting `/api`.

From the repository root, with ports `3000` and `8000` free, run:

```powershell
.\scripts\smoke-integrado.ps1
```

The script locates PostgreSQL in `.local/postgresql` or in `PATH`, starts the
local instance when necessary, recreates only `centraliza_smoke`, applies the
migrations and fictitious seed, starts both application services, runs the
browser flow and cleans up its processes. The disposable database remains
available for diagnosis and is recreated at the start of the next run. Failures retain the
Playwright trace, screenshot and video under `frontend/test-results-smoke`.

The decision to use local PostgreSQL without Docker or Supabase at this stage
is recorded in [ADR 0001](docs/adr/0001-postgresql-local-sem-docker.md).

Browser tests use an installed Microsoft Edge. Adjust the channel in frontend/playwright.config.ts for another environment. Generated starter components in components/ui and hooks/use-mobile.ts are excluded from the application lint configuration.

For code exploration, run graphify explain Workspace from the repository root. After source changes, run graphify update . --no-cluster to refresh graphify-out/graph.json. This mode analyzes code locally and does not send it to an external model.

## Data and security

- Demonstration records and accounts are fictitious and do not contain institutional data.
- Django enforces permissions by role, team, assignment, participant, recipient, and validity period; browser guards only control navigation feedback.
- Request transitions and their history are written through transactional backend services.
- Real deployment requires secret rotation, HTTPS, a production application server, persistent protected storage, backup and restore, attachment scanning, monitoring, and agreement on operational access rules with VISAT.

## Product direction

The operational MVP now covers the complete request lifecycle, protected evidence, managed scheduling, managed notices, team conversations, account administration, and role-specific dashboards. The next stage is integrated acceptance with VISAT and production hardening. External notifications remain a later product increment.


## Team

| Member | Role | Contact |
| --- | --- | --- |
| Antônio Marcos Soares de Araujo Filho | Developer | [LinkedIn](https://www.linkedin.com/in/antonio-m-29aa4a3b0/) |
| Arthur Florêncio Afonso de Albuquerque | Tech Leader · Product Owner · Developer | [LinkedIn](https://www.linkedin.com/in/arthur-flor%C3%AAncio-afonso/)<br>[arthurafonsodev@gmail.com](mailto:arthurafonsodev@gmail.com) |
| Cecília de Moraes Andrade Oliveira | Quality Assurance | [LinkedIn](https://www.linkedin.com/in/ceciliademoraesa) |
| Lívia Cabral da Mata Buonora | Developer | [LinkedIn](https://www.linkedin.com/in/l%C3%ADvia-buonora-381294365/) |
| Luiza Beltrão Pereira de Melo | Quality Assurance  | [LinkedIn](https://www.linkedin.com/in/luiza-beltr%C3%A3o-pereira-de-melo/) |
| Silvio Ronaldo de Lima Lobo Filho | Developer | [LinkedIn](https://www.linkedin.com/in/silvio-lobo-a836b6393/) |
| Victor Bacelar Palazzin | Developer | [LinkedIn](https://www.linkedin.com/in/victor-bacelar-palazzin-a444a23b0/) |

### Sprint evidence

<img width="1351" height="629" alt="Sprint 01 Trello overview" src="https://github.com/user-attachments/assets/8c78db35-04bd-4933-8413-65613df21e38" />

## Sprint 01 — Delivered work

The [Centraliza Trello board](https://trello.com/b/0qDLqz1F/centraliza) has completed cards for the following 22 distinct user stories as of October 29, 2026. This includes HU 16's completed Sprint 01 delivery card; its separate card in the general user-story list is still open. The development completed during this sprint is detailed below.

### Epic 1 — Request intake and assignment

- [HU 1 — Create requests](https://trello.com/c/PP6Srufr)
- [HU 2 — Assign requests to inspectors](https://trello.com/c/20UtshZM)
- [HU 21 — Reassign a request](https://trello.com/c/ZsAP8Nxy)

### Epic 2 — Planning and workload visibility

- [HU 3 — Set a request deadline](https://trello.com/c/QzEjh9j8)
- [HU 4 — Set a request priority](https://trello.com/c/dwC60dL3)
- [HU 5 — View pending requests](https://trello.com/c/oTczSDYh)
- [HU 6 — View request details](https://trello.com/c/WTH98bR8)
- [HU 15 — View team requests](https://trello.com/c/r8QbrIBr)
- [HU 16 — Track overdue requests](https://trello.com/c/Qy3IoWrx)

### Epic 3 — Execution, evidence, and traceability

- [HU 7 — Accept a request](https://trello.com/c/AHWtBINM)
- [HU 8 — Start request execution](https://trello.com/c/Kb2d6Uo0)
- [HU 9 — Update a request's status](https://trello.com/c/3irjFpoO)
- [HU 10 — Attach files](https://trello.com/c/dZpusIoG)
- [HU 19 — Add request notes](https://trello.com/c/doT7QbZ9)
- [HU 20 — View request history](https://trello.com/c/AOki27tj)

### Epic 4 — Review and quality assurance

- [HU 12 — Submit a request for review](https://trello.com/c/oK3QeUrP)
- [HU 13 — Approve a completed request](https://trello.com/c/IcEuxZLE)
- [HU 14 — Request corrections](https://trello.com/c/yJ50KhDD)

### Epic 5 — Team calendar and scheduling visibility

- [HU 23 — View the team calendar](https://trello.com/c/gEAkYZZx)
- [HU 24 — View field appointments](https://trello.com/c/n9lZUCNn)
- [HU 25 — View meetings](https://trello.com/c/zS9MQeJh)

### Epic 6 — Notice reading status

- [HU 30 — Mark a notice as read](https://trello.com/c/iYo4UpLH)


Sprint 01 also produced API contracts, migrations, automated backend and browser coverage, and [pair-programming notes](https://docs.google.com/document/d/1wDZ5A5P1mDM35wur025545l33LzxW-olVBhIn_phKJM/edit?tab=t.0). The [sprint plan](docs/plano-acao-sr2.md) still calls for an integrated smoke test against the real frontend, API, and PostgreSQL; the individual feature tests do not replace that acceptance check.

The [MVP Sprint 1 milestone](https://trello.com/c/vWy50e6j) is marked complete on Trello. The repository also contains the initial SEI capture demonstration: a Brave extension reads fields from fictitious process and document pages, opens a Centraliza review tab, and requires manager confirmation before creating a request. This is a local prototype, not an integration with the institutional SEI.

## Sprint 02 — Delivered work

Sprint 02 covered the following 2 user stories from the [Centraliza Trello board](https://trello.com/b/0qDLqz1F/centraliza), focusing on request deadlines and priorities. The development completed during this sprint is detailed below.

### Epic 2 — Planning and workload visibility

- [HU 3 — Set a request deadline](https://trello.com/c/QzEjh9j8)
- [HU 4 — Set a request priority](https://trello.com/c/dwC60dL3)

### Pair programming report

[View the Sprint 02 pair programming report](docs/relatorio-pair-programming-sprint-02.png)

<details>
<summary>Preview the Sprint 02 report</summary>

![Sprint 02 pair programming report](docs/relatorio-pair-programming-sprint-02.png)

</details>

## Sprint 03 — Delivered work

Sprint 03 covered the following 6 user stories, focusing on overdue and critical requests, execution updates, and access to previous requests. The [Sprint 03 Trello list](https://trello.com/b/0qDLqz1F/centraliza) records completed delivery cards linked to their source stories. The [delivery record](docs/sprint-03.md) distinguishes implementation from remaining integrated validation.

### Epic 2 — Planning and workload visibility

- [HU 16 — Track overdue requests](https://trello.com/c/fjuD7c9Q)
- [HU 17 — Track critical requests](https://trello.com/c/IUy9FWbR)

### Epic 3 — Execution, evidence, and traceability

- [HU 9 — Update a request's status](https://trello.com/c/D8OCorO8)
- [HU 11 — Complete request execution](https://trello.com/c/HIttNRF5)
- [HU 18 — Record request progress](https://trello.com/c/kiuXlM7u)
- [HU 22 — View previous requests](https://trello.com/c/ryZepfjF)

### Pair programming report — Sprints 02 and 03

[View the combined Sprints 02 and 03 pair programming report](docs/relatorio-pair-programming-sprints-02-03.png)

<details>
<summary>Preview the Sprints 02 and 03 report</summary>

![Sprints 02 and 03 pair programming report](docs/relatorio-pair-programming-sprints-02-03.png)

</details>

## Sprint 04 — Delivered work

Sprint 04 covered the following 6 user stories, focusing on meeting scheduling and participant management, notice creation and publication, and team conversation management. The [Centraliza Trello board](https://trello.com/b/0qDLqz1F/centraliza) contains the corresponding user stories, with responsibilities distributed among six team members. The development addressed below is organized by epic.

### Epic 5 — Team calendar and scheduling visibility

- [HU 26 — Create a meeting](https://trello.com/c/IZXxSSne) — Lívia Cabral
- [HU 27 — Add participants to a meeting](https://trello.com/c/iE1ZDito) — Sílvio Lobo

### Epic 7 — Notice creation and publication

- [HU 28 — Create a notice](https://trello.com/c/ICTuSTBV) — Victor Bacelar
- [HU 29 — Send a notice](https://trello.com/c/TwNIrGFs) — Antônio Marcos

### Epic 8 — Team conversations and communication

- [HU 31 — View conversations](https://trello.com/c/VsdM7Qy5) — Luiza Beltrão
- [HU 32 — Filter conversations](https://trello.com/c/I8PRb5Tj) — Cecília de Moraes

Sprint 04 focused on expanding Centraliza's internal communication and coordination capabilities. The selected stories cover meeting organization, drafting and distributing notices, and accessing and filtering team conversations, supporting a more centralized workflow for VISAT members.

### Pair programming report — Sprint 04

[View the Sprint 04 pair programming report](docs/relatorio-pair-programming-sprint-04.png)

<details>
<summary>Preview the Sprint 04 report</summary>

![Sprint 04 pair programming report](docs/relatorio-pair-programming-sprint-04.png)

</details>

## Sprint 05 — Chat improvements and operational reliability

Sprint 05 covers the following 6 user stories, focusing on making Centraliza's internal chat reliable for daily team communication. The sprint prioritizes real-time message updates, unread message tracking, persistent conversation history, participant management, and notifications.

The development is organized into two priority levels: **P0 (Operational delivery)**, which establishes a functional and reliable chat experience, and **P1 (Continuous-use reliability)**, which expands the system's capabilities for larger teams and ongoing communication.

### Epic 8 — Team conversations and communication

#### P0 — Operational delivery

- **CHAT-01 — Demonstrate a conversation between two users** — Antônio Marcos
  - Validate message exchange between two active team members, ensuring conversation persistence, authorized access, and successful communication through the deployed application.
- **CHAT-02 — Receive new messages with clear status** — Cecília de Moraes
  - Implement automatic message updates, recoverable error feedback, retry functionality, and proper scrolling behavior without losing or duplicating messages.
- **CHAT-03 — Identify conversations with unread messages** — Luiza Beltrão
  - Track unread messages per user and conversation, display unread indicators, and update reading status when conversations are accessed.

#### P1 — Continuous-use reliability

- **CHAT-04 — Browse conversation history and search efficiently** — Victor Bacelar
  - Implement pagination for conversations and messages, server-side search filters, and efficient retrieval of historical messages while preserving access permissions.
- **CHAT-05 — Manage conversation participants** — Sílvio Lobo
  - Enable authorized participant management, including adding and removing members, controlling conversation access, and recording changes for auditability.
- **CHAT-06 — Receive new message notifications** — Lívia Cabral
  - Implement unread message indicators and in-app notifications, allowing users to identify new messages while navigating other areas of Centraliza.

Sprint 05 aims to strengthen the chat module by improving message delivery, usability, security, and scalability. The P0 stories establish the essential operational workflow, while the P1 stories improve conversation management, historical data access, and notification behavior.

The sprint also includes validation of role-based authorization, backend and browser tests, PostgreSQL integration, responsive layouts, accessibility, and error recovery.
