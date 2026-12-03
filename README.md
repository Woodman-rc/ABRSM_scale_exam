# ABRSM Scale Exam Practice

A responsive practice app for the available Grade 3, 5, and 6 ABRSM piano scale and arpeggio questions. Visitors can practice without saving progress. Teacher and student accounts save exam records to a SQLite database.

## GitHub Pages (visitor mode)

The app also works as a static, visitor-only site on GitHub Pages. In the repository, open **Settings → Pages**, choose **Deploy from a branch**, select the branch containing the app and the `/ (root)` folder, then save. Once published, open the Pages URL; the app detects that the account API is unavailable and hides sign-in controls. Visitors can still build, customize, and practice exams, but progress and student records are not saved.

GitHub Pages cannot run the Node.js server or SQLite database. Use the Node.js instructions below when you need teacher/student accounts and saved records.

## Run locally

Requires Node.js 22.13 or later (for the built-in `node:sqlite` module).

```sh
npm start
```

Open <http://localhost:3000>. The SQLite database is created at `data/records.sqlite` the first time the server starts. Set `PORT` or `DATABASE_PATH` to use another port or database file.

Run the integration tests with:

```sh
npm test
```

## Accounts and progress

- Teachers register with a username and password (minimum 4 characters). Passwords are salted and hashed with scrypt; they are not stored as plaintext.
- Teachers create and delete student profiles. Each profile has an immutable 12-character random access code that remains visible in the teacher's student list. Give the code to the student.
- Students sign in with that code, can edit their name, view their own records, and practice. They cannot create profiles.
- Teachers select one of their students before setting up a practice exam.
- Marking a question done saves that question immediately. Finishing the exam saves all question settings in the same exam session; saved questions are upserted, so finishing does not duplicate questions or sessions.
- Records retain the displayed key, section, hand, articulation, minor form, and notes. Selecting a record loads its saved settings into the normal editable exam setup; unsaved questions are randomized.
- Visitor practice does not create exam records. Signing in is required to save progress.

This app is intended to be served by its Node server, not opened directly from the file system. For shared or public use, put it behind HTTPS and set `NODE_ENV=production` so session cookies use the `Secure` attribute. Protect and back up the SQLite database as private student data.
