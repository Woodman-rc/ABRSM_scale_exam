# ABRSM Scale Exam Practice

A no-install, responsive practice app for the scale and arpeggio questions in the supplied workbook. It includes the available Grade 3, 5, and 6 question sets; other grades are shown as unavailable.

## Run

Download the repository as a ZIP using GitHub's **Code → Download ZIP**, then extract it. Open `index.html` from the extracted folder in a modern browser.

Do not download `index.html` by itself: it needs `app.js` and `styles.css` alongside it to work. No build step, dependencies, or server are required.

Choose a grade, prepare all questions or choose one at a time, then start the exam. In one-at-a-time mode, choose or randomize each question on its exam page; marking a question done advances to the next one.

Questions marked done are saved in this browser using local storage. This is device-local progress, not a shared or server-side database. Use the clear-progress button on the grade setup page to remove saved progress for that grade.
