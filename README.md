# Attendance Tracker

A personal app for logging work hours from a phone: slide to clock in, slide to clock out. The history page lists past days, flags a missing clock, and lets you add, change or delete one. The schedule page keeps your working hours: one schedule at a time, with occasional ones (such as Ramadan) between two dates and the past ones archived. A single day can have its own hours, such as an early leave. The days off page holds annual leave, half days, sick leave and holidays, and works out the vacation balance of each year, including what carries over and what is lost to the limit. The totals page compares required and attended hours for each day and month up to now, with the whole year on a page of its own, and lists the days with a missing clock.

Totals are calculated on the spot, never stored, by one of two methods:

- **IT**: attended time minus required time, so a late arrival can be made up by staying later. With *strict start time* on, time before the scheduled start doesn't count.
- **Default**: late arrival, early leave and time away during the scheduled hours are deducted, whatever is worked outside them.

Time before the scheduled start is shown as extra, and counts only in the IT method with strict start time off. The default method also shows time after the end and work on days off as extra, without counting it. A change of method applies from a date on.

It is a web app that installs on the Home Screen (iPhone or Android), opens full screen and works offline. Clock times are stored only on the device that recorded them. The settings page exports them to a backup file (JSON) that another copy of the app can import, or to a CSV file for a spreadsheet.

## Development

Requires Node 22.12 or later.

```sh
npm install
npm run dev      # start the app locally
npm test         # run the tests
npm run build    # type-check and build into dist/
```

Every pull request is tested and built. Merging to `main` publishes the app to GitHub Pages.
