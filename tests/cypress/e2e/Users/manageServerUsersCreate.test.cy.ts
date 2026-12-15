// The user creation form of the server administration, migrated from ManageUsersTest of
// Jahia/selenium: the user that FT-001 of Jahia/selenium#1604 reads back, created from the form, and
// the checks of FT-013 to FT-018. The server realm runs its own duplicate lookup, so the site cases
// of createUser.test.cy.ts do not cover it.
//
// Each rejected creation that names a user is followed by a search for that name, so a form that
// shows the message and creates the user anyway fails.
import { createUser, deleteUser, jfaker } from '@jahia/cypress'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'
import { loginRequest } from '../../support/loginRequest'

describe('Manage Users - checks of the user creation form', () => {
    const password = 'password'
    const existing = jfaker.internet.username({ safe: true })
    const created = {
        username: jfaker.internet.username({ safe: true }),
        firstName: jfaker.person.firstName({ safe: true }),
        lastName: jfaker.person.lastName({ safe: true }),
        email: jfaker.internet.email({ safe: true }),
        organization: jfaker.company.name({ safe: true }),
        preferredLanguage: 'fr',
    }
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
        for (const username of [existing, created.username, ...rejected]) {
            deleteUser(username)
        }
    })

    it('creates a user with every field of the form, and the edit form shows each value saved (FT-001)', () => {
        SiteSettingsUsers.visitServer()
            .startUserCreation()
            .setUsername(created.username)
            .setFirstname(created.firstName)
            .setLastname(created.lastName)
            .setEmail(created.email)
            .setOrganization(created.organization)
            .setPreferredLanguage(created.preferredLanguage)
            .setPassword(password)
            .setPasswordConfirm(password)
            .save()
        // a rejected creation renders the form again, so the form leaving means the user was saved
        cy.get('[name="_eventId_add"]').should('not.exist')

        SiteSettingsUsers.visitServer()
            .search(created.username)
            .verifyUserListed(created.username)
            .openUserForEdit(created.username)
            .verifyFirstname(created.firstName)
            .verifyLastname(created.lastName)
            .verifyEmail(created.email)
            .verifyOrganization(created.organization)
            .verifyPreferredLanguage(created.preferredLanguage)

        cy.logout()
        loginRequest(created.username, password).its('status').should('eq', 302)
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
