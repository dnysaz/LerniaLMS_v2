# School profile

## What this page is for

This page holds the school identity, the ID patterns your school defines, and the school admin profile data.

## School identity

1. Update the school name, address, phone, and email.
2. Write the address in the text box, not on one line, because addresses are long.
3. Save. The change shows on the dashboard and the school site.

## Student and teacher ID patterns

1. Click the build pattern button. One modal serves both students and teachers, with separate tabs.
2. Build the pattern from parts you can pick: running number, year, class code, and fixed text.
3. Pick the digit count of the running number, for example 3 digits gives `001`.
4. A pattern may use the running number more than once. For example `{seq:3}.{seq:2}` gives `001.01`.
5. Check the preview before saving. The preview uses the class code and the current year.
6. Click save and apply in the modal. Both patterns are saved at once.
7. Save the page once more at the bottom if you changed other fields.

## Pattern rules

- A pattern must contain the running number. A pattern without it is refused.
- A pattern can be at most 40 characters long.
- The running number width is 1 to 6 digits.
- Valid examples: `{seq:3}`, `001.{seq:3}.{year}`, `{year}{class}{seq:3}`, `{seq:3}.{seq:2}`.

## Save versus save and apply

- Save only stores the pattern. Existing account IDs do not change.
- Save and apply rewrites the ID of every existing account to follow the new pattern, in one run. Read the preview with care before you use this button.

## When something is wrong

- The pattern is refused: the running number is missing, or the pattern is longer than 40 characters.
- IDs did not change after saving the pattern: use save and apply, or apply it only to new accounts.
- Students still use the old format `std-classcode-001`: the student pattern is not active. Save the pattern, then apply it if needed.
- The example on [Classes](/app/classes) did not change: reload the page after saving the pattern.

## Related pages

- [Classes](/app/classes)
- [Students](/app/students)
- [Teachers](/app/teachers)
- [School site](/app/school-site)
- [Admin settings](/app/settings)
