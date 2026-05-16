# attio-notion-worker

A [Notion Worker](https://ntn.dev) that mirrors Attio **People** and **Companies** into Notion managed databases and links People to their Company via a Notion relation.

## What it does

Two scheduled syncs run every 30 minutes:

1. **`attioCompaniesToNotionSync`** — pages through Attio `companies` and upserts them into the `Attio Companies` Notion database (keyed by Attio record ID).
2. **`attioPeopleToNotionSync`** — pages through Attio `people` and upserts them into `Attio People`. The `Company` property is a **relation** to `Attio Companies`, populated from the person's `company.target_record_id` in Attio.

Because both databases use `Attio Record ID` as the primary key and People's `Company` relation key is the company's Attio record ID, the relation resolves without a per-record lookup.

## Setup

1. Install the Notion CLI: `curl -fsSL https://ntn.dev | bash`
2. `ntn login`
3. Set your Attio API token as a secret: `ntn secret set ATTIOAPITOKEN`
4. Install deps: `npm install`
5. Deploy: `npm run deploy`

## Schema

**Attio Companies**
- `Name` (title) — from `values.name[0].value`
- `Attio Record ID` (rich text)
- `Domain` (rich text) — from `values.domains[0].domain`

**Attio People**
- `Name` (title)
- `Attio Record ID` (rich text)
- `Email` (rich text) — from `values.email_addresses[0].value`
- `Company` (relation → Attio Companies)

## Notes

- The companies sync must populate a company before a person referencing it produces a usable relation. On first run, schedule companies to complete before people, or run companies manually first.
- Pagination state (`offset`) resets to `0` once a full pass completes so subsequent runs re-sync from the top.
