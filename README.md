# DevKorea API

**A GraphQL job board and community for international developers in Korea.**

Most Korean job sites (Saramin, JobKorea, Wanted) are built for Korean speakers. Foreign developers keep asking the same questions:
*Does this company sponsor an E-7 visa? Do I need to speak Korean? Is the team English-friendly?*
DevKorea makes those answers first-class search filters, and adds a community for career and life-in-Korea questions.

Built with **NestJS 10 · GraphQL (Apollo, code-first) · MongoDB / Mongoose 8 · TypeScript · Jest** on the server and **React 18 · Vite · Material UI · React Router** on the website.

---

## Features

| Area | What it does |
|---|---|
| **Accounts** | Developers and companies sign up; JWT auth; role guards (`DEVELOPER`, `COMPANY`, `ADMIN`); blocked users are locked out immediately, even with a valid token |
| **Developer profiles** | Title, tech stack with a level (1-100%) per skill, years of experience, Korean level (TOPIK-style), visa needs, GitHub and portfolio links, "open to work" |
| **Company profiles** | Name, size, industry, website, location; public company directory |
| **Jobs** | Category, level, type, city (Seoul, Pangyo, Busan…), work mode (on-site / hybrid / remote), tech stack, salary range, deadline |
| **Smart search** | Filter by skills, salary-range overlap, **E-7 visa sponsorship**, **"my Korean level"** (hides jobs that need more), **"my experience"**, city, work mode, level, text |
| **Applications** | Apply once per job · company pipeline `SUBMITTED → REVIEWING → INTERVIEW → OFFER → HIRED` (or `REJECTED`) with a state machine · developer can withdraw · private company notes · per-status dashboard |
| **My chance** | On a job page a developer sees the number of applicants, a match score (skills 55, experience 25, Korean 20), their rank among the applicants and an estimated chance. Other applicants stay anonymous |
| **Applicant statistics** | The company sees for every applicant how much of the job post they fit (0-100%), sorts by best match, and sees how many applicants have each required skill |
| **Saved & recent** | Save jobs (likes), "recently viewed" jobs, view counting (once per member) |
| **Community** | Board with categories `FREE`, `QNA`, `CAREER`, `LIFE_IN_KOREA`, `NEWS`; comments; likes |
| **Social** | Follow companies and developers, followers / followings lists |
| **Notifications** | Likes, comments, follows, new applications, application status changes; unread count; mark as read |
| **Notices** | FAQ, terms and announcements managed by admins |
| **Admin** | Manage members, jobs, articles, comments; run background jobs on demand |
| **Background jobs** | Every 10 min: close jobs past their deadline, end freezes that are over · Every night 03:00 KST: recalculate job and member rankings |
| **Uploads** | Profile, job and article images (`graphql-upload`, jpg / png / webp, 5 MB) |

## Website

| Page | What you can do |
|---|---|
| Home | Search by title and city, quick links (visa sponsors, English-only, remote), latest jobs, top companies, community posts |
| Jobs | Filters: E-7 visa, "my Korean level", role, tech stack, city, work mode, level, salary slider; sort; save jobs |
| Job page | Salary, visa, Korean level, stack, benefits; apply with a cover letter; comments; company card |
| Companies / Developers | Company directory and talent search with filters; public profiles with follow and comments |
| Community | Categories, search, write posts, likes, comments |
| My applications | Progress bar per application, withdraw, saved jobs, recently viewed |
| Company dashboard | Stats, manage jobs (edit, close, reopen, delete), review applicants and move them through the pipeline with private notes |
| Admin | Edit, freeze (1 week, 1 month, 3 months), block or delete members; edit, close or delete jobs; delete posts; delete comments; publish notices; run background jobs |
| Profile, notifications | Edit profile and photo; notifications with unread badge |

```
client/src/
├── api/          GraphQL client (fetch + JWT) and all queries
├── auth/         login state (AuthContext)
├── components/   header, job card, filters, comments, login dialog
├── pages/        one file per page (lazy-loaded)
└── lib/          types, labels, hooks
```

## Architecture

```mermaid
flowchart LR
    Client[Web / mobile client] -->|GraphQL + Bearer JWT| API
    subgraph API[NestJS API]
        direction TB
        Guards[Guards: Auth / Roles / Without] --> Resolvers
        Resolvers --> Services
        Services --> Models[Mongoose models]
        Batch[Scheduler] --> Services
    end
    Models --> DB[(MongoDB)]
    API --> Uploads[/uploads folder/]
```

Each feature is a NestJS module with the same shape: **schema → DTOs → service (business rules) → resolver (GraphQL + guards)**.

```
src/
├── components/            one folder per feature
│   ├── auth/              JWT, guards, @AuthMember() and @Roles() decorators
│   ├── member/            signup, login, profiles, developer & company search
│   ├── job/               jobs, search filters (job.filters.ts), saved / recent jobs
│   ├── application/       applying, hiring pipeline (application.rules.ts), stats
│   ├── board-article/     community posts
│   ├── comment/           comments on jobs, posts and profiles
│   ├── like/ view/ follow/ notification/ notice/ upload/
│   └── batch/             scheduled jobs + admin trigger
├── schemas/               Mongoose schemas and indexes
├── libs/
│   ├── dto/               GraphQL input and output types with class-validator rules
│   ├── enums/             all enums (registered for GraphQL)
│   ├── config.ts          shared aggregation stages and helpers
│   └── interceptor/       request logging
├── app.module.ts          GraphQL, scheduler, database
└── main.ts
```

## Data model

```mermaid
erDiagram
    MEMBER ||--o{ JOB : "posts (company)"
    MEMBER ||--o{ APPLICATION : "applies (developer)"
    JOB ||--o{ APPLICATION : receives
    MEMBER ||--o{ BOARD_ARTICLE : writes
    MEMBER ||--o{ COMMENT : writes
    JOB ||--o{ COMMENT : "has"
    BOARD_ARTICLE ||--o{ COMMENT : "has"
    MEMBER ||--o{ LIKE : gives
    MEMBER ||--o{ VIEW : makes
    MEMBER ||--o{ FOLLOW : "follows / is followed"
    MEMBER ||--o{ NOTIFICATION : receives
    MEMBER ||--o{ NOTICE : "writes (admin)"
```

| Collection | Key fields | Indexes |
|---|---|---|
| `members` | type, status, nick, phone, skills, Korean level, visa needs, company info, counters | unique `memberNick`, unique `memberPhone`, `{type, status, rank}` |
| `jobs` | category, level, location, work mode, skills, salary min/max, Korean level, visa sponsor, deadline, counters | `{status, category, location, createdAt}`, `{status, skills}`, `{memberId, status}`, `{status, deadline}` |
| `applications` | status, cover letter, resume URL, private company note, jobId, memberId, companyId | **unique `{jobId, memberId}`**, `{companyId, status, createdAt}` |
| `boardArticles`, `comments` | category / group, content, status, counters | by status, category / reference, date |
| `likes`, `views`, `follows` | member + target | **unique** pairs, so double clicks can never double-count |
| `notifications`, `notices` | type, status, author, receiver, links | `{receiverId, status, createdAt}` |

## Design decisions

- **Unique indexes instead of "check, then insert".** Likes, views, follows and applications rely on MongoDB unique indexes (duplicate key `11000` is handled), so two requests at the same moment cannot create duplicates.
- **Atomic counters.** Views, likes, comments, applications and followers are updated with `$inc` inside MongoDB.
- **State machine for applications.** Allowed moves live in one table (`COMPANY_STATUS_FLOW`); the old status is part of the update filter, so two parallel status changes cannot both win.
- **Fresh roles on every request.** The JWT only holds `_id`, nick and type; the guard re-reads the member, so blocking someone or changing their role works at once.
- **Privacy by default.** Passwords are `select: false`; phone numbers are removed from every public aggregation; a company's notes on an application are never sent to the applicant.
- **Safe search.** Every sort field is whitelisted, user text is regex-escaped, ids are validated (`Invalid id format!` instead of a crash), and nested filters are validated with `@ValidateNested()`.
- **Soft delete first.** Jobs, posts and comments are soft-deleted by their owners; admins can hard-delete only what was soft-deleted.
- **Ranking inside the database.** Nightly ranks use one `updateMany` with an aggregation pipeline, no documents travel to Node.

## Getting started

Requirements: Node.js 20+, a MongoDB database (MongoDB Atlas free tier works).

```bash
npm install                 # installs the API and the website (npm workspaces)
cp .env.example .env        # then fill in MONGO_DEV and SECRET_TOKEN
npm run seed                # optional: demo companies, developers, jobs and posts
npm run dev                 # starts the API (3010) and the website (5174) together
```

Open **http://localhost:5174** for the website. The GraphQL Playground for developers is at http://localhost:3010/graphql.

Demo accounts after `npm run seed` (password `devkorea123`): developers `john_dev`, `sarah_fe`, `minh_mobile`, `lena_data`, `jun_devops`; companies `hanriver_tech`, `pangyo_games`, `busan_logistics`, `kimchi_ai`.

To make an admin, sign up normally, then run `npm run make-admin -- <nickname>`. The site has one admin; add `--replace` to hand the role over. The admin gets an **Admin** page (`/admin`) and admin tools on every profile, job and post.

### Environment variables

| Name | Example | Meaning |
|---|---|---|
| `PORT_API` | `3010` | HTTP port |
| `MONGO_DEV` / `MONGO_PROD` | `mongodb+srv://…/devkorea` | Database for development / production (`NODE_ENV=production`) |
| `SECRET_TOKEN` | long random string | JWT signing key |
| `TOKEN_EXPIRES_IN` | `30d` | Token lifetime |
| `BATCH_ENABLED` | `true` | Turn the scheduler on or off |

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the API and the website together |
| `npm run dev:api` / `npm run dev:web` | Start only one of them |
| `npm run start:dev` | Start the API with hot reload |
| `npm run build` / `npm run start:prod` | Production build and start |
| `npm run seed` | Insert demo data (runs once) |
| `npm run make-admin -- <nickname>` | Choose the site's one admin (`--replace` to change it) |
| `npm run unhire -- <nickname>` | Undo a hire made by mistake: back to `SUBMITTED`, "You were hired" notification deleted |
| `npm run schema` | Write the GraphQL schema to `schema.gql` (no database needed) |
| `npm run typecheck` | TypeScript check |
| `npm test` | Unit tests |
| `npm run test:e2e` | API tests (offline tests always; the full journey when `MONGO_TEST` is set) |

## Tests

- **Unit tests** (`src/**/*.spec.ts`): job search filters, the application state machine, like toggling, the application service with mocked models, helpers.
- **Offline API tests** (`test/app.e2e-spec.ts`): boot the real app without a database and check health, validation, authentication and id errors.
- **Full journey** (`test/flow.e2e-spec.ts`): 25 steps against a real database, from signup to hiring, including duplicates, permissions, counters, notifications, ranking and blocking.

```bash
npm test
MONGO_TEST="mongodb+srv://<user>:<pass>@<cluster>/devkorea-test" npm run test:e2e
```

The journey test refuses to run unless the database name contains `test`, and drops that database when it finishes.

## API overview

28 queries and 31 mutations. The full schema is in [`schema.gql`](./schema.gql); ready-to-paste examples are in [`docs/examples.graphql`](./docs/examples.graphql).

| Module | Queries | Mutations |
|---|---|---|
| Member | `getMyProfile`, `getMember`, `getDevelopers`, `getCompanies`, `getAllMembersByAdmin` | `signup`, `login`, `updateMember`, `likeTargetMember`, `updateMemberByAdmin` |
| Job | `getJob`, `getJobs`, `getCompanyJobs`, `getSavedJobs`, `getVisitedJobs`, `getAllJobsByAdmin` | `createJob`, `updateJob`, `likeTargetJob`, `updateJobByAdmin`, `removeJobByAdmin` |
| Application | `getApplication`, `getMyApplications`, `getCompanyApplications`, `getApplicationStats`, `getJobMatch`, `getJobApplicantStats` | `applyToJob`, `withdrawApplication`, `updateApplicationStatus` |
| Community | `getBoardArticle`, `getBoardArticles`, `getAllBoardArticlesByAdmin`, `getComments` | `createBoardArticle`, `updateBoardArticle`, `likeTargetBoardArticle`, `updateBoardArticleByAdmin`, `removeBoardArticleByAdmin`, `createComment`, `updateComment`, `removeCommentByAdmin` |
| Social | `getMemberFollowings`, `getMemberFollowers`, `getNotifications` | `subscribe`, `unsubscribe`, `markNotificationRead`, `markAllNotificationsRead` |
| Other | `health`, `getNotices`, `getNotice`, `getAllNoticesByAdmin` | `createNotice`, `updateNotice`, `removeNotice`, `imageUploader`, `imagesUploader`, `runBatchByAdmin` |

### Example: find visa-sponsoring NestJS jobs I can do with basic Korean

```graphql
query {
  getJobs(input: {
    page: 1, limit: 10, sort: "jobSalaryMax", direction: DESC
    search: {
      skillList: [NESTJS, NODEJS]
      visaSponsor: true
      myKoreanLevel: BASIC
      myExperience: 2
      salaryRange: { start: 45, end: 80 }
      locationList: [SEOUL, PANGYO]
    }
  }) {
    list { _id jobTitle jobSalaryMin jobSalaryMax jobWorkMode memberData { companyName } meLiked { myFavorite } meApplied }
    metaCounter { total }
  }
}
```

Salaries are annual, in **million KRW** (`45` = ₩45,000,000).

## Roadmap

- Next.js frontend (job search, company dashboard, community)
- Real-time notifications with GraphQL subscriptions
- Email verification and password reset
- Resume file uploads (PDF) and S3 storage
- Korean / English interface text

## License

MIT
# DevKorea
