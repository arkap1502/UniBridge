# Placement Workspace

| | |
|---|---|
| Status | Implemented for the college placement screens |
| Screens | `/college/placements`, placement cards on `/college` |
| APIs | `/api/v1/college/placements`, `/api/v1/college/placements/[id]`, `/api/v1/college/placements/[id]/applicants`, `/api/v1/college/applications/[id]` |
| Related docs | `PRD.md` (section 6.4.1), `Techspec.md`, `Schema.md`, `Tracker.md` |

The placement cell publishes drives, reviews applicants and records outcomes without leaving the
college dashboard. This document records what the screens do, which records they read and write,
and the rules the server enforces.
