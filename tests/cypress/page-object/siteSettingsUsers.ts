import { BasePage } from '@jahia/cypress'
import { UserCreationPage } from './userCreationPage'
import { BulkUserCreationPage } from './bulkUserCreationPage'
import { UserEditPage } from './userEditPage'
import { UserRemovePage } from './userRemovePage'
import { BulkUserDeletionPage } from './bulkUserDeletionPage'

/* The properties a search can be restricted to, by the id of their checkbox. */
export enum SearchProperty {
    USERNAME = 'propsUsersname',
    FIRSTNAME = 'propsFirstName',
    LASTNAME = 'propsLastName',
    EMAIL = 'propsEmail',
    ORGANIZATION = 'propsOrganization',
}

export class SiteSettingsUsers extends BasePage {
    static visitGlobal() {
        cy.visit('/jahia/administration/manageUsers')
        return new SiteSettingsUsers()
    }

    /* The screen placed in the server administration, which manages the server-wide users, opened
     * without the administration shell and its iframe. */
    static visitServer(): SiteSettingsUsers {
        cy.visit('/cms/adminframe/default/en/settings.manageUsers.html')
        return new SiteSettingsUsers()
    }

    static visit(siteKey: string): SiteSettingsUsers {
        cy.visit(`/cms/editframe/default/en/sites/${siteKey}.manageUsers.html`)
        return new SiteSettingsUsers()
    }

    /* Each action below loads another view, and returns once a control of that view shows, so the
     * next query never reads the list it leaves. */
    startUserCreation() {
        cy.get('[onclick="doUserAction(\'addUser\')"]').click()
        cy.get('[name="_eventId_add"]').should('exist')
        return new UserCreationPage()
    }

    /* Tick the row checkbox of a user. The checkbox value is the user path, so anchor on its end.
     * The material theme hides the native input behind its own styling, hence the forced check. */
    selectUser(username: string) {
        cy.get(`input.userCheckbox[value$="/${username}"]`).check({ force: true })
        cy.get(`input.userCheckbox[value$="/${username}"]`).should('be.checked')
        return this
    }

    /* The "Remove selected users" button: deletes the users ticked with selectUser().
     * It leads to a recap view listing them and asking for confirmation. */
    removeSelectedUsers() {
        cy.get('[onclick="doUsersAction(\'bulkDeleteUser\')"]').click()
        cy.get('[name="_eventId_confirm"]').should('exist')
        return new BulkUserDeletionPage()
    }

    startBulkUserCreation() {
        cy.get('[onclick="doUserAction(\'bulkAddUser\')"]').click()
        return new BulkUserCreationPage()
    }

    verifyUserNameDisplayed(text: string) {
        return cy.get('body').contains('td', text).should('be.visible')
    }

    /* Restrict the next search to the given properties. The material theme hides the native inputs
     * behind its own styling, hence the forced checks. */
    searchIn(properties: SearchProperty[]) {
        cy.get('#searchInProperties').check({ force: true })
        properties.forEach((property) => {
            cy.get(`#${property}`).should('be.enabled').check({ force: true })
        })
        return this
    }

    /* Search the users. Enter is not submitting the form, so click the search button. The search
     * reloads the page with the same controls, so the body of the page that runs it is marked,
     * and the next query waits until the result page replaces it. */
    search(term: string) {
        cy.get('#searchString').clear()
        if (term !== '') {
            cy.get('#searchString').type(term, { parseSpecialCharSequences: false })
        }
        cy.get('body').invoke('attr', 'data-before-search', 'true')
        cy.get('[name="_eventId_search"]').first().click()
        cy.get('body').should('not.have.attr', 'data-before-search')
        return this
    }

    verifyNoUsersFound() {
        cy.contains('td', 'No users found.').should('be.visible')
        return this
    }

    /* The confirmation the list shows after an action, such as "Successfully removed <user>." */
    verifySuccessMessage(message: string) {
        cy.contains('.alert-success', message).should('be.visible')
        return this
    }

    // the whole link text, so a user name never matches a longer one that starts with it
    private static userLink(username: string) {
        const escaped = username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        return new RegExp(`^\\s*${escaped}\\s*$`)
    }

    verifyUserListed(username: string) {
        cy.contains('td a', SiteSettingsUsers.userLink(username)).should('exist')
        return this
    }

    verifyUserNotListed(username: string) {
        cy.contains('td a', SiteSettingsUsers.userLink(username)).should('not.exist')
        return this
    }

    /* The action buttons of a row carry the user path in their onclick, the trailing quote
     * anchors the match on the whole user name (and not on a longer name starting with it). */
    openUserForEdit(username: string) {
        cy.get(`a[title="Edit"][href="#edit"][onclick*="/${username}'"]`).click()
        cy.get('[name="_eventId_update"]').should('exist')
        return new UserEditPage()
    }

    openExportOrRemove(username: string) {
        cy.get(`a[title="Export or Remove"][href="#delete"][onclick*="/${username}'"]`).click()
        cy.get('button[data-target="#confirmDeleteModal"]').should('exist')
        return new UserRemovePage()
    }
}
