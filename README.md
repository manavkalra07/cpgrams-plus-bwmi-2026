CPGRAMS+ — Build What Moves India 2026

> A modern citizen grievance management platform designed to make grievance submission, routing, tracking, and follow-up simpler and more transparent.

**Hackathon:** Build What Moves India (BWMI) 2026  
**Project:** CPGRAMS+  
**Repository:** https://github.com/manavkalra07/cpgrams-plus-bwmi-2026

---

## Overview

CPGRAMS+ is a modernized grievance-management platform inspired by the needs of India's public grievance ecosystem.

The goal is simple:

**Make it easier for citizens to submit grievances, reach the appropriate authority, track progress, and stay informed throughout the process.**

Instead of treating grievance submission as a single form submission, CPGRAMS+ focuses on the complete citizen journey — from filing a grievance to tracking its status and managing previously submitted complaints.

---

## Problem

Citizens often face several difficulties when submitting and following up on public grievances:

- Uncertainty about which authority should receive a grievance
- Complicated grievance-submission workflows
- Limited visibility into grievance progress
- Difficulty finding previously submitted grievances
- Lack of timely updates and notifications
- Poor user experience on traditional government-service interfaces

CPGRAMS+ addresses these problems through a simpler and more structured digital experience.

---

## Solution

CPGRAMS+ provides a centralized interface where citizens can:

1. Create a grievance
2. Describe the issue in natural language
3. Provide the relevant location
4. Get the grievance routed toward an appropriate authority
5. Submit and receive a unique grievance ID
6. Track submitted grievances
7. Search and filter grievances
8. Receive submission notifications
9. View grievance status updates
10. Delete grievances they own when required

---

## Key Features

### 1. Grievance Submission

Citizens can submit grievances through a structured interface containing:

- Grievance description
- Location
- Additional draft/context information
- Recommended authority

Every grievance receives a unique public-facing grievance ID.

Example:

text
CPG-2026-12345

2. Smart Authority Routing
CPGRAMS+ contains a server-side routing system that maps grievance information to an appropriate authority and category.
The system supports:
- Automatic rule-based routing
- Authority selection from a controlled list
- Category assignment
- Authority validation on the server
This prevents arbitrary client-side authority values from being directly stored.
3. Grievance Tracking
Citizens can view their previously submitted grievances and monitor their current status.
Each grievance maintains information such as:
- Grievance ID
- Description
- Category
- Authority
- Location
- Status
- Creation date
- Updates
4. Search & Filtering
Users can quickly find grievances using:
- Grievance ID
- Description
- Category
- Authority
- Status
This becomes especially useful when a citizen has multiple active or historical grievances.
5. Notifications
After successful grievance submission, CPGRAMS+ creates a notification informing the citizen that their grievance has been submitted.
The system is designed around event-based grievance updates so that additional notification types can be added later.
6. Grievance Updates
A grievance can maintain a timeline of status updates.
For example:
Submitted
    ↓
Under Review
    ↓
Assigned
    ↓
In Progress
    ↓
Resolved
This creates a clearer record of the grievance lifecycle.
7. Secure User Ownership
Authenticated users can access their own grievances.
The API verifies the logged-in user before:
- Creating grievances
- Fetching grievances
- Deleting grievances
Deletion also verifies ownership on the server before removing the grievance.
8. Delete Grievance
Users can delete their own grievances.
Associated dependent records such as:
- Evidence
- Updates
- Appeals
- Assignments
- Notifications
are handled before deleting the main grievance record.
Architecture
                    ┌─────────────────────┐
                    │      Citizen        │
                    └──────────┬──────────┘
                               │
                               ▼
                    ┌─────────────────────┐
                    │    Next.js Web App  │
                    │                     │
                    │  UI + API Routes   │
                    └──────────┬──────────┘
                               │
                 ┌─────────────┴─────────────┐
                 │                           │
                 ▼                           ▼
       ┌─────────────────┐         ┌──────────────────┐
       │ Authentication  │         │ Grievance Router │
       │                 │         │                  │
       │    Supabase     │         │ Category +       │
       │      Auth       │         │ Authority        │
       └────────┬────────┘         └────────┬─────────┘
                │                           │
                └─────────────┬─────────────┘
                              ▼
                    ┌─────────────────────┐
                    │      Supabase       │
                    │                     │
                    │    PostgreSQL DB    │
                    │                     │
                    │  Grievances         │
                    │  Updates            │
                    │  Notifications      │
                    │  Evidence           │
                    │  Appeals            │
                    │  Assignments        │
                    └─────────────────────┘
Tech Stack
Layer	Technology
Frontend	Next.js
Language	TypeScript
UI	React
Styling	Tailwind CSS
Backend	Next.js API Routes
Authentication	Supabase Auth
Database	Supabase PostgreSQL
API Communication	REST / Supabase API
Deployment	Vercel
Version Control	Git + GitHub


Project Structure
cpgrams-plus-bwmi-2026/
│
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── grievances/
│   │   │       └── route.ts
│   │   │
│   │   └── ...
│   │
│   ├── lib/
│   │   ├── grievances/
│   │   │   └── routing.ts
│   │   │
│   │   └── supabase/
│   │       └── server.ts
│   │
│   └── ...
│
├── public/
│
├── .gitignore
├── package.json
├── tsconfig.json
├── next.config.*
└── README.md



Future Improvements
Potential next-stage improvements include:
- AI-assisted grievance classification
- Multilingual grievance submission
- Voice-based grievance filing
- Document and image evidence upload
- Automated duplicate-grievance detection
- Authority performance analytics
- SLA/deadline monitoring
- Escalation workflows
- Citizen satisfaction feedback
- Real-time grievance updates
- Administrative dashboards
- Advanced grievance analytics
- Accessibility improvements
- Mobile-first / PWA support
Hackathon
This project was developed for:
Build What Moves India — BWMI 2026
Project: CPGRAMS+
The project focuses on improving the citizen experience around public grievance management through a modern, secure, and user-friendly digital platform.
