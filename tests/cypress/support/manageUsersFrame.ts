import { BulkUserCreationPage } from '../page-object/bulkUserCreationPage'
import { SiteSettingsUsers } from '../page-object/siteSettingsUsers'

// The Manage Users frame. The shell prefixes its src with the context path, such as /dx,
// so the selector matches the end of src.
const MANAGE_USERS_FRAME = '[src$="/cms/adminframe/default/en/settings.manageUsers.html"]'

// The frame of the Manage Users screen, once it has loaded: the first open of the screen goes through it.
export const manageUsersFrame = () => cy.iframe(MANAGE_USERS_FRAME)

// The frame body once its document has loaded. The returned chain holds only queries, so a retry
// reads the body again after a submit re-renders the frame.
export const frameBody = () => {
    cy.get(MANAGE_USERS_FRAME).its('0.contentDocument.readyState').should('eq', 'complete')
    return cy.get(MANAGE_USERS_FRAME).its('0.contentDocument.body')
}

// The user and the columns the bulk import wrote on it, or a null user.
export const readUser = (username: string) =>
    cy.apollo({
        queryFile: 'graphql/getUserImportedColumns.graphql',
        variables: { username },
    })

/* The text of each alert of a kind, whole. A substring match would let "Successfully created user
 * csv1" pass on the alert of csv19 with csv1 missing. */
export const alertTexts = ($alerts: JQuery<HTMLElement>) =>
    [...$alerts].map((alert) => alert.textContent.replace('×', '').replace(/\s+/g, ' ').trim())

// Opens the bulk user creation view from the global Manage Users screen, once its upload form shows.
export const openBulkUserCreation = (): BulkUserCreationPage => {
    const usersPage = SiteSettingsUsers.visitGlobal()
    manageUsersFrame().within(() => {
        usersPage.startBulkUserCreation()
    })
    // the file input belongs to the upload view alone
    frameBody().find('#csvFile').should('exist')
    return new BulkUserCreationPage()
}

/* The text of each alert of a kind, whole. A substring match would let "Successfully created user
 * csv1" pass on the alert of csv19 with csv1 missing. */
export const alertTexts = ($alerts: JQuery<HTMLElement>): string[] =>
    [...$alerts].map((alert) => alert.textContent.replace('×', '').replace(/\s+/g, ' ').trim())
