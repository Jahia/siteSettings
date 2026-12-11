// Removing server-wide users from the Manage Users screen of the server administration, one at a
// time and several at once, migrated from ManageUsersTest of Jahia/selenium (FT-021, FT-022 and
// FT-023 of Jahia/selenium#1604).
import { createUser, deleteUser, jfaker } from '@jahia/cypress'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'

describe('Manage Users - removal of server users', () => {
    const uniq = jfaker.string.alphanumeric({ length: 8, casing: 'lower', safe: true })
    const password = jfaker.internet.password()

    const removed = `removed${uniq}`
    // the users of the bulk removal share a prefix, so one search lists them all
    const bulkPrefix = `bulk${uniq}`
    const bulkUsers = ['a', 'b', 'c', 'd'].map((suffix) => `${bulkPrefix}${suffix}`)
    // a user that stays, to show that the bulk removal deletes the selected users only
    const kept = `${bulkPrefix}kept`

    before(() => {
        ;[removed, ...bulkUsers, kept].forEach((username) => createUser(username, password))
    })

    beforeEach(() => {
        cy.login()
    })

    after(() => {
        // a failed removal leaves its users behind
        ;[removed, ...bulkUsers, kept].forEach((username) => deleteUser(username))
    })

    it('removes a user from its Export or Remove view, and the user is no longer found (FT-021)', () => {
        SiteSettingsUsers.visitServer().openExportOrRemove(removed).verifyAllFieldsDisabled().delete()
        new SiteSettingsUsers().verifySuccessMessage(`Successfully removed ${removed}.`)

        SiteSettingsUsers.visitServer().search(removed).verifyNoUsersFound()
    })

    it('lists the selected users on a confirmation view before removing them (FT-022)', () => {
        const usersPage = SiteSettingsUsers.visitServer().search(bulkPrefix)
        bulkUsers.forEach((username) => usersPage.selectUser(username))
        const confirmation = usersPage.removeSelectedUsers()
        bulkUsers.forEach((username) => confirmation.verifyUserListed(username))
        cy.contains('td', kept).should('not.exist')
    })

    it('removes each selected user on confirmation and reports each removal (FT-023)', () => {
        const usersPage = SiteSettingsUsers.visitServer().search(bulkPrefix)
        bulkUsers.forEach((username) => usersPage.selectUser(username))
        usersPage.removeSelectedUsers().confirm()
        bulkUsers.forEach((username) => usersPage.verifySuccessMessage(`Successfully removed ${username}.`))

        const remaining = SiteSettingsUsers.visitServer().search(bulkPrefix).verifyUserListed(kept)
        bulkUsers.forEach((username) => remaining.verifyUserNotListed(username))
    })
})
