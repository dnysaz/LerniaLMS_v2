# System health

## What this page is for

This page shows the state of the platform services: database, job queue, email service, and response time.

## How to use it

1. Check the status of each service: normal, slow, or down.
2. When a service is down, note the start time and the affected service.
3. Open [Platform activity](/sys-admin/activity) to see the last change before the fault.
4. Tell the affected schools through your support channel.
5. Check again after the fix to confirm the status is normal.

## Things to keep in mind

- This page only reads status. The fix is done outside the app.
- A normal status means the service answers, not that all data is correct.
- A database fault also stops sign-in and data saving for every school.

## When something is wrong

- Database is down: sign-in and saving stop. Wait for the fix, then ask users to try again.
- Email is not sent: check the email service settings on [Platform settings](/sys-admin/settings).
- Response time is slow: check the service load, then note the time for the report.

## Related pages

- [Platform settings](/sys-admin/settings)
- [Platform activity](/sys-admin/activity)
- [Schools](/sys-admin/schools)
- [Platform overview](/sys-admin)
