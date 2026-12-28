# Plan: the clock in the visitor's own time

**Status:** built 2026-12-28. The owner asked for the big clock to be fixed, then chose "Show local time" with UTC kept small.

## Goal
The big clock agrees with the clock on the visitor's wall. In UTC it looked wrong to anyone outside Britain in winter.

## What it does
- The visitor's time zone, and 12 or 24 hours as their browser is set. AM or PM over the seconds.
- Every date the clock leads to follows: the Now Ruler's days and months, the daily table, the headline sentence, when the light arrives, what screen readers hear. Otherwise an evening in Chicago would show two dates at once.
- UTC stays small: after the state line, and in the masthead.
- Launch dates and the date a path was fetched stay in UTC: they're the same day for everyone.

## Daylight saving
A day on the ruler is the same time of day on the next date, 23 or 25 hours away twice a year (`src/lib/day.ts`). The positions are for the real moment either way.
