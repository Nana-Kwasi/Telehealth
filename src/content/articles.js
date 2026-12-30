/**
 * Health articles that are live on the site, newest first.
 *
 * Only articles a clinician has read belong here: each one needs reviewedBy
 * (name and profession) and reviewedOn (YYYY-MM-DD), and the build stops
 * without them. Everything in this file can be read by the public, so articles
 * still waiting for review stay in /content-drafts/articles.js.
 */
const articles = [];

export default articles;
