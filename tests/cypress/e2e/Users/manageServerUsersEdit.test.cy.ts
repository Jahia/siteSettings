// Editing a server-wide user from the Manage Users screen of the server administration, migrated
// from ManageUsersTest of Jahia/selenium (FT-001, FT-002 and FT-003 of Jahia/selenium#1604).
import { createUser, deleteUser, jfaker } from '@jahia/cypress'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'

describe('Manage Users - edition of a server user', () => {
    const uniq = jfaker.string.alphanumeric({ length: 8, casing: 'lower', safe: true })
    const username = `edited${uniq}`
    const password = jfaker.internet.password()

    const profile = {
        firstName: `firstname${uniq}`,
        lastName: `lastname${uniq}`,
        email: `${uniq}@edited.example.com`,
        organization: `organization${uniq}`,
        preferredLanguage: 'en',
    }

    // a login answers 302 to the credentials it accepts and 200 with the login form to the others
    const loginStatus = (pwd: string) =>
        cy
            .request({
                method: 'POST',
                url: '/cms/login',
                form: true,
                body: { username, password: pwd },
                followRedirect: false,
                failOnStatusCode: false,
            })
            .its('status')

    before(() => {
        createUser(username, password, [
            { name: 'j:firstName', value: profile.firstName },
            { name: 'j:lastName', value: profile.lastName },
            { name: 'j:email', value: profile.email },
            { name: 'j:organization', value: profile.organization },
            { name: 'preferredLanguage', value: profile.preferredLanguage },
        ])
    })

    beforeEach(() => {
        cy.login()
    })

    after(() => {
        deleteUser(username)
    })

    it('shows the saved profile of the user in the edit form (FT-001)', () => {
        SiteSettingsUsers.visitServer()
            .openUserForEdit(username)
            .verifyFirstname(profile.firstName)
            .verifyLastname(profile.lastName)
            .verifyEmail(profile.email)
            .verifyOrganization(profile.organization)
            .verifyPreferredLanguage(profile.preferredLanguage)
    })

    it('saves nothing when the edit is cancelled (FT-002)', () => {
        SiteSettingsUsers.visitServer().openUserForEdit(username).setFirstname(`changed${uniq}`).cancel()

        SiteSettingsUsers.visitServer().openUserForEdit(username).verifyFirstname(profile.firstName)
    })

    it('saves every edited field, the password included (FT-003)', () => {
        const updated = {
            firstName: `newfirstname${uniq}`,
            lastName: `newlastname${uniq}`,
            email: `${uniq}@updated.example.com`,
            organization: `neworganization${uniq}`,
            preferredLanguage: 'fr',
            password: jfaker.internet.password(),
        }

        SiteSettingsUsers.visitServer()
            .openUserForEdit(username)
            .setFirstname(updated.firstName)
            .setLastname(updated.lastName)
            .setEmail(updated.email)
            .setOrganization(updated.organization)
            .setPreferredLanguage(updated.preferredLanguage)
            .setPassword(updated.password)
            .setPasswordConfirm(updated.password)
            .update()
        // the update returns to the list, which confirms the save
        new SiteSettingsUsers().verifySuccessMessage('User data updated successfully')

        SiteSettingsUsers.visitServer()
            .openUserForEdit(username)
            .verifyFirstname(updated.firstName)
            .verifyLastname(updated.lastName)
            .verifyEmail(updated.email)
            .verifyOrganization(updated.organization)
            .verifyPreferredLanguage(updated.preferredLanguage)

        cy.logout()
        loginStatus(updated.password).should('eq', 302)
        cy.logout()
        loginStatus(password).should('eq', 200)
    })
})
