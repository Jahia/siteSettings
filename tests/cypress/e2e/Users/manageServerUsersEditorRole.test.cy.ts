// A server-wide user granted the editor role on a site, migrated from ManageUsersTest of
// Jahia/selenium (FT-019, FT-020 and FT-024 of Jahia/selenium#1604): the dashboard follows the
// preferred language of the user, and the edit form of the server administration lists the
// privileged groups that the grant adds the user to.
import { createSite, createUser, deleteSite, deleteUser, grantRoles, jfaker } from '@jahia/cypress'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'

describe('Manage Users - a user granted the editor role on a site', () => {
    const uniq = jfaker.string.alphanumeric({ length: 8, casing: 'lower', safe: true })
    const siteKey = `editorrole${uniq}`
    const password = jfaker.internet.password()
    const englishEditor = `eneditor${uniq}`
    const frenchEditor = `freditor${uniq}`

    // the dashboard reads "My projects" in English and "Mes projets" in French
    const verifyDashboardText = (text: string) => {
        cy.visit('/start')
        cy.get('body').should(($body) => {
            expect($body.text().toLowerCase()).to.contain(text)
        })
    }

    before(() => {
        createSite(siteKey, {
            languages: 'en,fr',
            templateSet: 'templates-system',
            serverName: 'localhost',
            locale: 'en',
        })
        createUser(englishEditor, password, [{ name: 'preferredLanguage', value: 'en' }])
        createUser(frenchEditor, password, [{ name: 'preferredLanguage', value: 'fr' }])
        grantRoles(`/sites/${siteKey}`, ['editor'], englishEditor, 'USER')
        grantRoles(`/sites/${siteKey}`, ['editor'], frenchEditor, 'USER')
    })

    after(() => {
        cy.logout()
        deleteUser(englishEditor)
        deleteUser(frenchEditor)
        deleteSite(siteKey)
    })

    it('shows the dashboard in English to an editor whose preferred language is English (FT-019)', () => {
        cy.login(englishEditor, password)
        verifyDashboardText('my projects')
    })

    it('shows the dashboard in French to an editor whose preferred language is French (FT-020)', () => {
        cy.login(frenchEditor, password)
        verifyDashboardText('mes projets')
    })

    it('lists the privileged groups of the site and of the server in the groups of the editor (FT-024)', () => {
        cy.login()
        // the group list truncates a site title longer than its column with ".."
        const siteColumn = siteKey.length > 15 ? `${siteKey.slice(0, 13)}..` : siteKey
        SiteSettingsUsers.visitServer()
            .openUserForEdit(englishEditor)
            .groupRows()
            .should((rows) => {
                const names = rows.map(([name, site]) => `${name} | ${site}`)
                expect(names, 'the groups of the editor').to.include(`site-privileged | ${siteColumn}`)
                expect(names, 'the groups of the editor').to.include('privileged | System Site')
            })
    })
})
