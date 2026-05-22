import * as d3 from 'https://cdn.jsdelivr.net/npm/d3@7.9.0/+esm';

// Module-scoped scales so the brush handlers can reference them
let xScale;
let yScale;
let commitProgress = 100;
let timeScale;
let commitMaxTime;
let filteredCommits;
const colors = d3.scaleOrdinal(d3.schemeTableau10);
import scrollama from 'https://cdn.jsdelivr.net/npm/scrollama@3.2.0/+esm';

async function loadData() {
    const data = await d3.csv('loc.csv', (row) => ({
        ...row,
        line: Number(row.line),
        depth: Number(row.depth),
        length: Number(row.length),
        date: new Date(row.date + 'T00:00' + row.timezone),
        datetime: new Date(row.datetime),
    }));
    return data;
}

function processCommits(data) {
    return d3
        .groups(data, (d) => d.commit)
        .map(([commit, lines]) => {
            let first = lines[0];
            let { author, date, time, timezone, datetime } = first;
            let ret = {
                id: commit,
                url: 'https://github.com/krikinlive/portfolio_lab_1_dsc106/commit/' + commit,
                author,
                date,
                time,
                timezone,
                datetime,
                hourFrac: datetime.getHours() + datetime.getMinutes() / 60,
                totalLines: lines.length,
            };

            // Hide the raw line array from console output / Object.keys
            Object.defineProperty(ret, 'lines', {
                value: lines,
                enumerable: false,
                writable: false,
                configurable: false,
            });

            return ret;
        })
        .sort((a, b) => a.datetime - b.datetime); ;
}

function renderCommitInfo(data, commits) {
    const dl = d3.select('#stats').append('dl').attr('class', 'stats');

    // Total LOC
    dl.append('dt').html('Total <abbr title="Lines of code">LOC</abbr>');
    dl.append('dd').text(data.length);

    // Total commits
    dl.append('dt').text('Commits');
    dl.append('dd').text(commits.length);

    // Number of files
    const numFiles = d3.group(data, (d) => d.file).size;
    dl.append('dt').text('Files');
    dl.append('dd').text(numFiles);

    // Max file length 
    const fileLengths = d3.rollups(
        data,
        (v) => d3.max(v, (l) => l.line),
        (d) => d.file,
    );
    const maxFileLength = d3.max(fileLengths, (d) => d[1]);
    dl.append('dt').text('Max lines');
    dl.append('dd').text(maxFileLength);

    // Longest line 
    const longestLine = d3.max(data, (d) => d.length);
    dl.append('dt').text('Longest line');
    dl.append('dd').text(longestLine);

    // Max depth
    const maxDepth = d3.max(data, (d) => d.depth);
    dl.append('dt').text('Max depth');
    dl.append('dd').text(maxDepth);
}

function renderTooltipContent(commit) {
    const link = document.getElementById('commit-link');
    const date = document.getElementById('commit-date');
    const time = document.getElementById('commit-time');
    const author = document.getElementById('commit-author');
    const lines = document.getElementById('commit-lines');

    if (Object.keys(commit).length === 0) return;

    link.href = commit.url;
    link.textContent = commit.id;
    date.textContent = commit.datetime?.toLocaleString('en', {
        dateStyle: 'full',
    });
    time.textContent = commit.datetime?.toLocaleString('en', {
        timeStyle: 'short',
    });
    author.textContent = commit.author;
    lines.textContent = commit.totalLines;
}

function updateTooltipVisibility(isVisible) {
    const tooltip = document.getElementById('commit-tooltip');
    tooltip.hidden = !isVisible;
}

function updateTooltipPosition(event) {
    const tooltip = document.getElementById('commit-tooltip');
    tooltip.style.left = `${event.clientX}px`;
    tooltip.style.top = `${event.clientY}px`;
}

function isCommitSelected(selection, commit) {
    if (!selection) {
        return false;
    }
    const [[x0, y0], [x1, y1]] = selection;
    const x = xScale(commit.datetime);
    const y = yScale(commit.hourFrac);
    return x >= x0 && x <= x1 && y >= y0 && y <= y1;
}

function renderSelectionCount(selection) {
    const selectedCommits = selection
        ? commits.filter((d) => isCommitSelected(selection, d))
        : [];

    const countElement = document.querySelector('#selection-count');
    countElement.textContent = `${
        selectedCommits.length || 'No'
    } commits selected`;

    return selectedCommits;
}

function renderLanguageBreakdown(selection) {
    const selectedCommits = selection
        ? commits.filter((d) => isCommitSelected(selection, d))
        : [];
    const container = document.getElementById('language-breakdown');

    if (selectedCommits.length === 0) {
        container.innerHTML = '';
        return;
    }
    const requiredCommits = selectedCommits.length ? selectedCommits : commits;
    const lines = requiredCommits.flatMap((d) => d.lines);

    const breakdown = d3.rollup(
        lines,
        (v) => v.length,
        (d) => d.type,
    );

    container.innerHTML = '';
    for (const [language, count] of breakdown) {
        const proportion = count / lines.length;
        const formatted = d3.format('.1~%')(proportion);
        container.innerHTML += `
            <dt>${language}</dt>
            <dd>${count} lines (${formatted})</dd>
        `;
    }
}

function brushed(event) {
    const selection = event.selection;
    d3.selectAll('circle').classed('selected', (d) =>
        isCommitSelected(selection, d),
    );
    renderSelectionCount(selection);
    renderLanguageBreakdown(selection);
}

function createBrushSelector(svg) {
    svg.call(d3.brush().on('start brush end', brushed));
    // Raise dots and any siblings after the brush overlay
    svg.selectAll('.dots, .overlay ~ *').raise();
}

function renderScatterPlot(data, commits) {
    const width = 1000;
    const height = 600;
    const margin = { top: 10, right: 10, bottom: 30, left: 40 };

    const usableArea = {
        top: margin.top,
        right: width - margin.right,
        bottom: height - margin.bottom,
        left: margin.left,
        width: width - margin.left - margin.right,
        height: height - margin.top - margin.bottom,
    };

    const svg = d3
        .select('#chart')
        .append('svg')
        .attr('viewBox', `0 0 ${width} ${height}`)
        .style('overflow', 'visible');

    // Scales 
    xScale = d3
        .scaleTime()
        .domain(d3.extent(commits, (d) => d.datetime))
        .range([usableArea.left, usableArea.right])
        .nice();

    yScale = d3
        .scaleLinear()
        .domain([0, 24])
        .range([usableArea.bottom, usableArea.top]);

    // Gridlines before axes
    const gridlines = svg
        .append('g')
        .attr('class', 'gridlines')
        .attr('transform', `translate(${usableArea.left}, 0)`);

    gridlines.call(
        d3.axisLeft(yScale).tickFormat('').tickSize(-usableArea.width),
    );

    // Axes
    const xAxis = d3.axisBottom(xScale);
    const yAxis = d3
        .axisLeft(yScale)
        .tickFormat((d) => String(d % 24).padStart(2, '0') + ':00');

    svg
        .append('g')
        .attr('transform', `translate(0, ${usableArea.bottom})`)
        .attr('class', 'x-axis')
        .call(xAxis);

    svg
        .append('g')
        .attr('transform', `translate(${usableArea.left}, 0)`)
        .attr('class', 'y-axis')
        .call(yAxis);

    // Radius scale 
    const [minLines, maxLines] = d3.extent(commits, (d) => d.totalLines);
    const rScale = d3
        .scaleSqrt()
        .domain([minLines, maxLines])
        .range([2, 30]);

    // Sort descending by size so big dots draw first, small ones on top
    const sortedCommits = d3.sort(commits, (d) => -d.totalLines);

    // Dots
    const dots = svg.append('g').attr('class', 'dots');

    dots
        .selectAll('circle')
        .data(sortedCommits, (d) => d.id)
        .join('circle')
        .attr('cx', (d) => xScale(d.datetime))
        .attr('cy', (d) => yScale(d.hourFrac))
        .attr('r', (d) => rScale(d.totalLines))
        .attr('fill', 'steelblue')
        .style('fill-opacity', 0.7)
        .on('mouseenter', (event, commit) => {
            d3.select(event.currentTarget).style('fill-opacity', 1);
            renderTooltipContent(commit);
            updateTooltipVisibility(true);
            updateTooltipPosition(event);
        })
        .on('mouseleave', (event) => {
            d3.select(event.currentTarget).style('fill-opacity', 0.7);
            updateTooltipVisibility(false);
        });

    createBrushSelector(svg);
}

function updateScatterPlot(data, commits) {
    const width = 1000;
    const height = 600;
    const margin = { top: 10, right: 10, bottom: 30, left: 40 };
    const usableArea = {
        top: margin.top,
        right: width - margin.right,
        bottom: height - margin.bottom,
        left: margin.left,
        width: width - margin.left - margin.right,
        height: height - margin.top - margin.bottom,
    };

    const svg = d3.select('#chart').select('svg');

    // Update the x-scale domain to match the filtered commits
    xScale.domain(d3.extent(commits, (d) => d.datetime));

    // Clear and re-render the x-axis with the new scale
    const xAxisGroup = svg.select('g.x-axis');
    xAxisGroup.selectAll('*').remove();
    xAxisGroup.call(d3.axisBottom(xScale));

    // Recompute radius scale
    const [minLines, maxLines] = d3.extent(commits, (d) => d.totalLines);
    const rScale = d3.scaleSqrt().domain([minLines, maxLines]).range([2, 30]);

    // Update the dots 
    const sortedCommits = d3.sort(commits, (d) => -d.totalLines);
    const dots = svg.select('g.dots');

    dots
        .selectAll('circle')
        .data(sortedCommits, (d) => d.id)
        .join('circle')
        .attr('cx', (d) => xScale(d.datetime))
        .attr('cy', (d) => yScale(d.hourFrac))
        .attr('r', (d) => rScale(d.totalLines))
        .attr('fill', 'steelblue')
        .style('fill-opacity', 0.7)
        .on('mouseenter', (event, commit) => {
            d3.select(event.currentTarget).style('fill-opacity', 1);
            renderTooltipContent(commit);
            updateTooltipVisibility(true);
            updateTooltipPosition(event);
        })
        .on('mouseleave', (event) => {
            d3.select(event.currentTarget).style('fill-opacity', 0.7);
            updateTooltipVisibility(false);
        });
}

function updateFileDisplay(filteredCommits) {
        // Flatten all the lines from all currently-visible commits
        const lines = filteredCommits.flatMap((d) => d.lines);

        const files = d3
            .groups(lines, (d) => d.file)
            .map(([name, lines]) => {
                return { name, lines };
            })
            .sort((a, b) => b.lines.length - a.lines.length);

        // Bind data to one <div> per file, keyed by file name so D3 reuses rows
        const filesContainer = d3
            .select('#files')
            .selectAll('div')
            .data(files, (d) => d.name)
            .join(
                // On first render of each file, build the <dt>/<dd> skeleton
                (enter) =>
                    enter.append('div').call((div) => {
                        div.append('dt').append('code');
                        div.append('dd');
                    }),
            );

        // Set the filename (with a small total-lines label below)
        filesContainer
            .select('dt > code')
            .html((d) => `${d.name}<small>${d.lines.length} lines</small>`);

        // one colored dot per line in the dd
        filesContainer
            .select('dd')
            .selectAll('div')
            .data((d) => d.lines)
            .join('div')
            .attr('class', 'loc')
            .attr('style', (d) => `--color: ${colors(d.type)}`);
}

function onTimeSliderChange() {
    const slider = document.getElementById('commit-progress');
    commitProgress = Number(slider.value);
    commitMaxTime = timeScale.invert(commitProgress);

    document.getElementById('commit-progress-time').textContent =
        commitMaxTime.toLocaleString('en', {
            dateStyle: 'long',
            timeStyle: 'short',
        });

    filteredCommits = commits.filter((d) => d.datetime <= commitMaxTime);
    updateScatterPlot(data, filteredCommits);
    updateFileDisplay(filteredCommits);
}


let data = await loadData();
let commits = processCommits(data);

renderCommitInfo(data, commits);
renderScatterPlot(data, commits);

// Lab 8 changes
timeScale = d3
    .scaleTime()
    .domain([
        d3.min(commits, (d) => d.datetime),
        d3.max(commits, (d) => d.datetime),
    ])
    .range([0, 100]);

filteredCommits = commits;

document
    .getElementById('commit-progress')
    .addEventListener('input', onTimeSliderChange);

onTimeSliderChange();  // call once on load to initialize the time display
// Part 3 - This generates one .step div per commit
d3.select('#scatter-story')
    .selectAll('.step')
    .data(commits)
    .join('div')
    .attr('class', 'step')
    .html(
        (d, i) => `
            On ${d.datetime.toLocaleString('en', {
                dateStyle: 'full',
                timeStyle: 'short',
            })},
            I made <a href="${d.url}" target="_blank">${
                i > 0 ? 'another glorious commit' : 'my first commit, and it was glorious'
            }</a>.
            I edited ${d.totalLines} lines across ${
                d3.rollups(
                    d.lines,
                    (D) => D.length,
                    (d) => d.file,
                ).length
            } files.
            Then I looked over everything I've done and realized, dsc106 course might be quite time consuming.
        `,
    );

// Part 3 - This part updates the scatter plot as user scrolls through .step divs
function onStepEnter(response) {
    const stepDatetime = response.element.__data__.datetime;
    filteredCommits = commits.filter((d) => d.datetime <= stepDatetime);
    updateScatterPlot(data, filteredCommits);
    updateFileDisplay(filteredCommits);
}

const scroller = scrollama();
scroller
    .setup({
        container: '#scrolly-1',
        step: '#scrolly-1 .step',
    })
    .onStepEnter(onStepEnter);
