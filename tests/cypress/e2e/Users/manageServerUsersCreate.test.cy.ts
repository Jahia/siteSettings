// The checks of the user creation form of the server administration, migrated from
// ManageUsersTest of Jahia/selenium (FT-013, FT-015, FT-016 and FT-017 of Jahia/selenium#1604).
// createUser.test.cy.ts covers the duplicate name and the password mismatch alone on a site, and
// userAndGroupWithSpecialCharacter.test.cy.ts the characters of a user name (FT-014, FT-018).
//
// Each rejected creation is followed by a search for the user name, so a form that shows the
// message and creates the user anyway fails.
import { jfaker } from '@jahia/cypress'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'

describe('Manage Users - checks of the user creation form', () => {
    const uniq = jfaker.string.alphanumeric({ length: 8, casing: 'lower', safe: true })
    const password = jfaker.internet.password()

    const verifyNotCreated = (username: string) => {
        SiteSettingsUsers.visitServer().search(username).verifyNoUsersFound()
    }

    beforeEach(() => {
        cy.login()
    })

    it('refuses a user with no user name (FT-013)', () => {
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setPassword(password)
            .setPasswordConfirm(password)
            .save()
            .verifyErrorMessage('Please specify a user name.')
    })

    it('refuses a user with no password and no confirmation (FT-015)', () => {
        const username = `nopassword${uniq}`
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setUsername(username)
            .save()
            .verifyErrorMessage('Please specify a password.')
        verifyNotCreated(username)
    })

    it('refuses a user with a password and no confirmation (FT-016)', () => {
        const username = `noconfirmation${uniq}`
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setUsername(username)
            .setPassword(password)
            .save()
            .verifyErrorMessage('Please specify a password.')
        verifyNotCreated(username)
    })

    it('reports a password mismatch and an invalid email address from the same submit (FT-017)', () => {
        const username = `mismatch${uniq}`
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setUsername(username)
            .setEmail('not-an-email')
            .setPassword(password)
            .setPasswordConfirm(`${password}a`)
            .save()
            .verifyErrorMessage('Password confirmation does not match. Please try again.')
            .verifyErrorMessage('Please enter valid e-mail address.')
        verifyNotCreated(username)
    })
})
