# siteSettings Changelog

## 0.1.0

### New Features

* New React UI for language site settings (#190)

* Fixed the bulk user creation form showing "typeMismatch on csvSeparator" when the CSV separator is empty.

* Fixed the Page Models screen so the "No item found" message only appears when the site has no page models.

### Bug Fixes

* Escape the path argument of the site languages count query so the count stays scoped to the requested path

* Fixed display of page paths containing special characters in the Page Models administration screen.

* Bound the Manage Groups listings and lookups to the principal realm of the container the screen is reached through

* Site-scoped administrators only manage principals within their site

* Added maven.jahia.com to the Maven repositories siteSettings uses to download its dependencies.

* Fixed bulk user creation so a `"` or `\` CSV separator shows an error message instead of a blank screen.

* Restricted bulk user import so a CSV column can only set a user's profile properties.

  A column whose name the product reserves, such as the account's locked state or the provider a user comes from, is left out of the import and named on screen. Columns of your own naming are still imported, unless their name starts with `j:` or `jcr:`. Set a user's locked state from the Manage Users screens, and the properties that tie a user to an external provider from that provider's own configuration.

* Escape the member display name in the Manage Groups edit view (Material theme) so it matches the escaping already applied in the standard theme.

* Fixed the display of group names containing special characters in the user edit and removal screens.

* Fixed display of searched text containing special characters in the Manage Groups member search field.

* Restricted the Manage Groups member candidate list to the principal store of the site being administered.

* Fixed adding and removing group members, and copying groups, when a name contains quotes or other special characters.

* Aligned the Manage Users and Manage Groups administration screens with the principal realm of the container they are reached through: the server-wide realm on the global settings node, a single site's realm on a site node. Held by any other container, these screens list no principal and apply no change.

* Fixed display of page model names and titles containing special characters in the Page Models administration screen.

* Fixed the bulk user import form so a double quote (`"`) typed as the CSV separator shows correctly when the form reloads.

* Fixed display of searched text containing special characters in the Manage Users search field.

* Enforce administered-site scope in the Manage Groups create/copy/remove-members operations

* Fixed display of user names containing special characters in the Manage Users administration screens (user list and bulk-delete views).

* Remove static assets usages (#198)

* Prevent hard crash on `settings/languages` admin user interface. (#250)

* Changed the site settings screens so they are displayed only from within a module.

* Consistently escape special characters in the Manage Users flow messages

* Tag the style elements this module injects with `styleloader`, so that jContent below 3.7 copies the Moonstone stylesheet into the Page Builder frame (Jahia/jcontent#2786).

* Consistently escape the page-model path wherever it appears on the Page Models screen

* Fixed the "Share License Across the Cluster" button on the About Jahia screen, which no longer opened its confirmation dialog.

* Fixed the bulk user import failing as a whole when a row had an invalid user name.

* Fixed display of page metadata containing special characters in the site settings and user dashboard pages.
