import { fetchJSON, renderProjects } from '../global.js';
import * as d3 from 'https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm';

const projects = (await fetchJSON('../lib/projects.json')) ?? [];

const projectsTitle = document.querySelector('.projects-title');
if (projectsTitle) {
    projectsTitle.textContent = `${projects.length} Projects`;
}

const projectsContainer = document.querySelector('.projects');

// Pie Chart

let arcGenerator = d3.arc().innerRadius(0).outerRadius(50);
// Colors are keyed by year, not slice position, so a year keeps its color
// when a search removes other years from the pie
let years = [...new Set(projects.map((p) => p.year))].sort();
let colors = d3.scaleOrdinal(d3.schemeTableau10).domain(years);

// The selected year is stored by value (not slice index) so it survives search
let selectedYear = null;
let query = '';

function matchesQuery(project) {
    let values = Object.values(project).join('\n').toLowerCase();
    return values.includes(query.toLowerCase());
}

function renderCards(searchedProjects) {
    let shown = selectedYear === null
        ? searchedProjects
        : searchedProjects.filter((p) => p.year === selectedYear);
    renderProjects(shown, projectsContainer, 'h2');
}

function highlightSelection() {
    d3.select('#projects-pie-plot')
        .selectAll('path')
        .classed('selected', (d) => d.data.label === selectedYear);
    d3.select('.legend')
        .selectAll('li')
        .classed('selected', (d) => d.label === selectedYear);
}

function renderPieChart(searchedProjects) {
    // Roll up data by year
    let data = d3
        .rollups(searchedProjects, (v) => v.length, (d) => d.year)
        .map(([year, count]) => ({ value: count, label: year }));

    let arcData = d3.pie().value((d) => d.value)(data);

    // Draw pie slices
    d3.select('#projects-pie-plot')
        .selectAll('path')
        .data(arcData)
        .join('path')
        .attr('d', (d) => arcGenerator(d))
        .attr('fill', (d) => colors(d.data.label))
        .on('click', (_event, d) => {
            selectedYear = selectedYear === d.data.label ? null : d.data.label;
            highlightSelection();
            renderCards(searchedProjects);
        });

    // Draw legend
    d3.select('.legend')
        .selectAll('li')
        .data(data)
        .join('li')
        .attr('class', 'legend-item')
        .attr('style', (d) => `--color:${colors(d.label)}`)
        .html((d) => `<span class="swatch"></span> ${d.label} <em>(${d.value})</em>`);

    highlightSelection();
}

function update() {
    let searchedProjects = projects.filter(matchesQuery);

    // If the search removed the selected year entirely, clear the selection
    if (selectedYear !== null && !searchedProjects.some((p) => p.year === selectedYear)) {
        selectedYear = null;
    }

    renderPieChart(searchedProjects);
    renderCards(searchedProjects);
}

// Search

let searchInput = document.querySelector('.searchBar');

searchInput.addEventListener('input', (event) => {
    query = event.target.value;
    update();
});

// Render
update();
