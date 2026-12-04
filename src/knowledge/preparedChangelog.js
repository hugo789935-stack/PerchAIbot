'use strict';

/**
 * The next release's notes, written before it ships. changelogWatch posts them in #changelog when
 * the release is detected — with a much shorter wait than the generic fallback — unless someone from
 * the team posts there first. It fires once per id (kv changelog_prepared_done_<id>), so replace the
 * content (and the id) before each release, or ship `module.exports = null` when there is nothing
 * prepared. kind: 'desktop' (Perch Terminal) or 'cli'. content: the post body, Discord markdown.
 */
module.exports = null; // Perch Terminal 2.5.11 (folder pill, archive, pins, edit-as-fork…) was posted on 2026-11-25.
