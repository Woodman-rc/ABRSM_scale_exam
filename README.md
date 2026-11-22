# ABRSM Scale Exam Practice

A no-install, responsive practice app for the scale and arpeggio questions in the supplied workbook. It includes the available Grade 3, 5, and 6 question sets; other grades are shown as unavailable.

## Run

Open `index.html` in a modern browser. No build step, dependencies, or server are required.

Choose a grade, prepare all questions or choose one at a time, then start the exam. Each question can be randomized or manually adjusted. In one-at-a-time mode, randomizing an exam question plays a four-second shuffle before revealing it.

Questions marked done are saved in this browser using local storage. This is device-local progress, not a shared or server-side database. Use the clear-progress button on the grade setup page to remove saved progress for that grade.

## Publish on GitHub Pages

Once enabled, the site will be published at [https://woodman-rc.github.io/ABRSM_scale_exam/](https://woodman-rc.github.io/ABRSM_scale_exam/) by the GitHub Actions workflow in `.github/workflows/deploy-pages.yml` whenever changes are pushed to `main`.

To enable deployment, open the repository's **Settings → Pages** and set **Build and deployment → Source** to **GitHub Actions**. Then push to `main` or run **Deploy to GitHub Pages** from the Actions tab. Since the repository is private, its account plan must support Pages for private repositories. The deployed page uses the same browser-local progress storage as the local version.
