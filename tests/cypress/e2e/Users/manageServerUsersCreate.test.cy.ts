// The checks of the user creation form of the server administration, migrated from
// ManageUsersTest of Jahia/selenium (FT-013 to FT-018 of Jahia/selenium#1604). The server realm
// runs its own duplicate lookup, so the site cases of createUser.test.cy.ts do not cover it.
//
// Each rejected creation that names a user is followed by a search for that name, so a form that
// shows the message and creates the user anyway fails.
import { createUser, deleteUser, jfaker } from '@jahia/cypress'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'

describe('Manage Users - checks of the user creation form', () => {
    const password = 'password'
    const existing = jfaker.internet.username({ safe: true })
    // the names a rejected creation must not create, deleted in case the form creates them anyway
    const rejected: string[] = []

    const verifyNotCreated = (username: string) => {
        SiteSettingsUsers.visitServer().search(username).verifyNoUsersFound()
    }

    before(() => {
        createUser(existing, password)
    })

    beforeEach(() => {
        cy.login()
    })

    after(() => {
        for (const username of [existing, ...rejected]) {
            deleteUser(username)
        }
    })

    it('refuses a user with no user name (FT-013)', () => {
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setPassword(password)
            .setPasswordConfirm(password)
            .save()
            .verifyErrorMessage('Please specify a user name.')
    })

    it('refuses a user name that a server-wide user already holds (FT-014)', () => {
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setUsername(existing)
            .setPassword(password)
            .setPasswordConfirm(password)
            .save()
            .verifyErrorMessage(`Username '${existing}' already exists`)
    })

    it('refuses a user name with a character outside the allowed set (FT-018)', () => {
        const base = jfaker.internet.username({ safe: true })
        rejected.push(`${base}#!`)
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setUsername(`${base}#!`)
            .setPassword(password)
            .setPasswordConfirm(password)
            .save()
            .verifyErrorMessage("only characters (a..z, A..Z, 0..9, _, -, ., @, '{', '}') are valid for the user name.")
        // searched on the valid part, which the created name would contain
        verifyNotCreated(base)
    })

    it('refuses a user with no password and no confirmation (FT-015)', () => {
        const username = jfaker.internet.username({ safe: true })
        rejected.push(username)
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setUsername(username)
            .save()
            .verifyErrorMessage('Please specify a password.')
        verifyNotCreated(username)
    })

    it('refuses a user with a password and no confirmation (FT-016)', () => {
        const username = jfaker.internet.username({ safe: true })
        rejected.push(username)
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setUsername(username)
            .setPassword(password)
            .save()
            .verifyErrorMessage('Please specify a password.')
        verifyNotCreated(username)
    })

    it('reports a password mismatch and an invalid email address from the same submit (FT-017)', () => {
        const username = jfaker.internet.username({ safe: true })
        rejected.push(username)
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
