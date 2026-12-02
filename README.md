# Roman Lysenko: personal site and portfolio

Live site: https://krikinlive.github.io/portfolio_lab_1_dsc106/

My personal website, built from scratch with plain HTML, CSS and JavaScript (no framework) during DSC 106 (Introduction to Data Visualization) at UC San Diego.

## Pages

| Page | What's on it |
| --- | --- |
| [Home](index.html) | Short intro, live GitHub stats, three featured projects |
| [Projects](projects/) | All projects, with a pie chart of projects per year and a search box. Click a slice to filter by year |
| [Resume](resume/) | Resume as a web page, plus a PDF download |
| [Contact](contact/) | Email and a contact form |
| [Meta](meta/) | Stats about this site's own code: a scrollable timeline of commits and lines of code per file, built with D3 |

## How it's built

- Projects are listed once in [`lib/projects.json`](lib/projects.json) and rendered on both the home and projects pages by [`global.js`](global.js).
- [`global.js`](global.js) also builds the nav bar and the light/dark theme switcher on every page.
- Charts use [D3](https://d3js.org/), and the Meta page's scrolling story uses [Scrollama](https://github.com/russellsamora/scrollama), both loaded from a CDN.

## Run it locally

Serve the folder from its root with any static server, for example the VS Code Live Server extension, and open the localhost address it gives you. The site needs a server because it uses JavaScript modules, which don't load from `file://`.

## Updating the Meta page data

The Meta page reads [`meta/loc.csv`](meta/loc.csv), which is generated from `git blame`. After committing, regenerate it and commit the result:

```bash
npm install
npx elocuent -d . -o meta/loc.csv --spaces 4
```
