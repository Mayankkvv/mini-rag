# Atlas Platform On-Call Runbook

This runbook describes how the Atlas Platform team at Northwind Labs handles production incidents. Atlas is the internal service that powers customer authentication, billing events, and the public API. The Site Reliability team owns this document and reviews it every quarter. Every engineer who joins the on-call rotation must read it before their first shift.

## Severity Levels

Incidents are classified into four severity levels.

SEV1 means a full outage of customer authentication or the public API, or confirmed data loss. SEV1 incidents require an immediate page, a dedicated incident channel, and an update to the public status page every 30 minutes until resolved.

SEV2 means a major feature is degraded for more than 10 percent of customers, or the error rate on the public API stays above 5 percent for 10 minutes. SEV2 incidents are paged immediately, and status page updates are posted every 60 minutes.

SEV3 means a minor feature is degraded or a workaround exists. SEV3 incidents are handled during business hours and tracked in the incident tracker.

SEV4 means a cosmetic issue or a request that does not affect customers. SEV4 items go to the normal backlog.

The incident commander may raise or lower a severity at any time, and must record the reason in the incident channel.

## On-Call Rotation

The primary on-call engineer carries the pager for one week, from Monday 10:00 to the following Monday 10:00 India Standard Time. A secondary engineer backs up the primary. The rotation includes 8 engineers, so each person is primary roughly once every 8 weeks.

On-call engineers receive an allowance of INR 6,000 per week as primary and INR 2,500 per week as secondary. An engineer who handles a SEV1 incident outside working hours receives one compensatory day off, which must be taken within 30 days of the incident.

Shift swaps are allowed if both engineers agree and the swap is recorded in the PagerRelay schedule at least 24 hours before the shift begins. Engineers may not be primary on-call for two consecutive weeks.

## Paging and Acknowledgement

Alerts are delivered through PagerRelay. The primary on-call engineer must acknowledge a page within 5 minutes. If there is no acknowledgement, the page escalates to the secondary engineer after 5 minutes, and to the engineering manager after a further 10 minutes.

When you acknowledge a SEV1 or SEV2 page, open an incident channel named inc-YYYYMMDD-short-name in Slack and post a one-line summary of what you know. Do not wait until you understand the cause before opening the channel.

## Incident Response Steps

The first responder becomes the incident commander unless they hand over explicitly. The incident commander follows five steps.

First, confirm the impact using the Atlas dashboard and the customer error graphs. Second, decide whether the quickest safe fix is a rollback. If a deployment happened in the last 2 hours, roll back first and investigate afterwards. Third, assign a communications lead for SEV1 incidents so the commander can focus on the fix. Fourth, record every action with a timestamp in the incident channel. Fifth, once the service is healthy for 30 minutes, declare the incident resolved and schedule the postmortem.

Rollbacks are done with the command atlasctl rollback, which restores the previous release in about 4 minutes. Database migrations are never rolled back automatically. Ask the Data team before reversing a migration.

## Deployments and Freezes

Atlas deploys to production on weekdays between 11:00 and 16:00 India Standard Time. There are no deployments on Fridays after 14:00, and no deployments on public holidays. During the last two weeks of December and the last week of March, a code freeze applies, and only fixes approved by the engineering manager may ship.

Every deployment goes through a canary stage that serves 5 percent of traffic for 20 minutes. The release is promoted automatically only if the error rate stays below 1 percent and the median latency stays below 300 milliseconds. Otherwise it is rolled back automatically.

## Backups and Recovery

The production database is backed up every 6 hours, and backups are kept for 35 days. A full restore test runs on the first Monday of every month. The recovery point objective is 6 hours, and the recovery time objective is 2 hours. Backups are stored in a different region from the primary database.

Only members of the Site Reliability team can start a production restore, and a restore always requires approval from a second engineer.

## Postmortems

A written postmortem is required for every SEV1 and SEV2 incident. It must be published within 5 working days of the incident. Postmortems are blameless: they describe what happened and what the system allowed, not who made a mistake. Each postmortem lists action items with an owner and a due date, and the Site Reliability team reviews open action items every second Wednesday.

## API Rate Limits

The public Atlas API allows 600 requests per minute per API key on the standard plan and 3,000 requests per minute on the enterprise plan. Requests above the limit receive HTTP status 429 with a Retry-After header. Temporary limit increases require approval from the on-call engineering manager and expire after 7 days.