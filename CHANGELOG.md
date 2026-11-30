# Changelog

All notable changes to this theme will be documented in this file.

## Unreleased

### Added

- Added dedicated `presentations` and `tools` page types.
- Added a standalone Giscus partial and centralized Giscus configuration.
- Added lowercase `zh-cn.yml` and `zh-tw.yml` language aliases.
- Added translation entries for `presentations` and `tools`.

### Changed

- Renamed the friends page type and configuration to `links`, moved the page path from `/friends/` to `/links/`, and changed the English label from "Friends" to "Links".
- Reworked page title generation so archive, tag, category, links, about, presentations, and tools pages render consistent translated titles.
- Updated the share template to generate valid outbound share URLs.
- Fixed the About page example to use a relative `/links/` link instead of a localhost URL.
- Expanded README and README-zh to document the current page model and configuration flow.

### Removed

- Removed built-in Valine, Waline, Gitalk, and Disqus support.
- Removed legacy comment-related assets, templates, and styles.

### Breaking Changes

- The `friends` and `inactive_friends` configuration blocks are now `links` and `inactive_links`; link pages must use `type: "links"` and the `/links/` path.
- The `comments` configuration block has been removed. Use `giscus` instead.
- Projects relying on Valine, Waline, Gitalk, or Disqus must migrate before updating.
- `presentations` and `tools` should now use `type: "presentations"` and `type: "tools"` instead of reusing other page types.
