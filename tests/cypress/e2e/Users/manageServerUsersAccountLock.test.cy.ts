// Locking and unlocking a server-wide user from the edit form of the server administration,
// migrated from ManageUsersTest of Jahia/selenium (FT-027 and FT-028 of Jahia/selenium#1604). The
// CSV import of the same legacy method is bulkCreateUsersImport.cy.ts (FT-029, FT-030).
import { createUser, deleteUser, jfaker } from '@jahia/cypress'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'

describe('Manage Users - account lock of a server user', () => {
    const uniq = jfaker.string.alphanumeric({ length: 8, casing: 'lower', safe: true })
    const username = `locked${uniq}`
    const password = jfaker.internet.password()
    const lockedMessage =
        'Your user account is currently locked out. Please contact the system administrator to reset it.'

    // a login answers 302 to the credentials it accepts, and 200 with the login form otherwise
    const login = () =>
        cy.request({
            method: 'POST',
            url: '/cms/login',
            form: true,
            body: { username, password },
            followRedirect: false,
            failOnStatusCode: false,
        })

    const setLocked = (locked: boolean) => {
        cy.login()
        SiteSettingsUsers.visitServer().openUserForEdit(username).setAccountLocked(locked).update()
        new SiteSettingsUsers().verifySuccessMessage('User data updated successfully')
        cy.logout()
    }

    before(() => {
        createUser(username, password)
    })

    after(() => {
        deleteUser(username)
    })

    it('refuses the login of a locked user with the locked account message (FT-027)', () => {
        setLocked(true)
        login().then((response) => {
            expect(response.status, 'a locked user gets no session').to.eq(200)
            expect(response.body).to.contain(lockedMessage)
        })
    })

    it('accepts the login of the user again once unlocked (FT-028)', () => {
        setLocked(false)
        login().its('status').should('eq', 302)
    })
})
