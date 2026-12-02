import { fetchJSON, renderProjects, fetchGitHubData } from './global.js';

const projects = (await fetchJSON('./lib/projects.json')) ?? [];
const latestProjects = projects.slice(0, 3);

const projectsContainer = document.querySelector('.projects');
// h3 because these sit under the page's "Featured Projects" h2
renderProjects(latestProjects, projectsContainer, 'h3');

const githubData = await fetchGitHubData('krikinlive');

const profileStats = document.querySelector('#profile-stats');
if (profileStats && githubData) {
    profileStats.innerHTML = `
        <dl>
            <dt>Public Repos:</dt><dd>${githubData.public_repos}</dd>
            <dt>Public Gists:</dt><dd>${githubData.public_gists}</dd>
            <dt>Followers:</dt><dd>${githubData.followers}</dd>
            <dt>Following:</dt><dd>${githubData.following}</dd>
        </dl>
    `;
} else if (profileStats) {
    // GitHub allows 60 unauthenticated requests per hour per network, so this can fail
    profileStats.innerHTML = `
        <p>GitHub stats aren't available right now. You can see my work on
        <a href="https://github.com/krikinlive" target="_blank">my GitHub profile</a>.</p>
    `;
}
