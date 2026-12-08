/** A `#N` link to a githq pull request, as GitHub renders one in a release's notes. */
export function sampleIssueLink(number: number) {
    return `<a class="issue-link js-issue-link" href="https://github.com/kedrzu/githq/pull/${number}">#${number}</a>`;
}

/** A change's `#N by @login` as GitHub renders the line `renderNotes` writes. */
export function sampleByLine(number: number, login = 'kedrzu') {
    return `${sampleIssueLink(number)} by <a class="user-mention notranslate" data-hovercard-type="user" href="https://github.com/${login}">@${login}</a>`;
}
