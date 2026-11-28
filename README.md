# CPGRAMS+

A citizen-first grievance redressal platform for submitting, routing, tracking, and managing public grievances. Built for the **Build What Moves India (BWMI) 2026** hackathon.

## Features

- Guided grievance submission with location and grievance details
- Server-side authority and category routing
- Unique public grievance IDs
- Citizen authentication and grievance ownership checks
- Status timelines, notifications, feedback, appeals, and evidence
- Search and filtering for submitted grievances
- Authority dashboards for assignment and resolution workflows

## Tech Stack

- Next.js 16 and React 19
- TypeScript
- Tailwind CSS
- Supabase Auth and PostgreSQL
- Supabase REST APIs

## Getting Started

### Prerequisites

- Node.js 20 or newer
- npm
- A Supabase project

### Installation

```bash
git clone https://github.com/manavkalra07/cpgrams-plus-bwmi-2026.git
cd cpgrams-plus-bwmi-2026
npm install
cp .env.example .env.local
```

Set the values in `.env.local`:

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL, exposed to browser code |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable/anonymous key |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service-role key; keep this server-side only |

Apply the SQL migrations in `supabase/migrations/` to your Supabase database in numeric order.

Start the development server:

```bash
npm run dev
```

Open `http://localhost:3000`.

## Scripts

```bash
npm run dev    # Start development server
npm run lint   # Run ESLint
npm run build  # Create a production build
npm start      # Serve a production build
```

## Project Structure

```text
src/app/       Next.js pages and API routes
src/components Reusable UI components
src/lib/       Supabase and grievance business logic
public/        Static assets
supabase/      Database migrations
```

## Security

- Never commit `.env`, API keys, service-role keys, or private credentials.
- Use the Supabase service-role key only in server-side environment variables.
- Review `supabase/migrations/` before changing database policies.

## Contributing

Issues and pull requests are welcome. Please keep credentials, personal information, and unrelated test data out of contributions.

## License

No license has been specified for this repository.
