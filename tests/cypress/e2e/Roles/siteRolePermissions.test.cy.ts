// What the permissions of the group site-admin open to a user whose only role on the site is a site
// role: the Administration entry of the primary navigation, and the entries of its site section.
// Migrated from the Selenium class SiteRoleTest (Jahia/selenium#1685).
//
// The legacy class removed and gave back permissions of the shared role site-administrator. Each test
// here creates its own site role with the permissions of one step, and gives it to a user it creates.
import { addNode, context, createSite, createUser, getComponent, grantRoles, jfaker, PrimaryNav } from '@jahia/cypress'

describe('Site roles - permissions of the site-admin group', () => {
    const prefix = 'siterolep'
    const uniq = jfaker.string.alphanumeric({ length: 8, casing: 'lower', safe: true })
    const siteKey = prefix + uniq
    const password = 'password'

    // jContent access with no permission of the group site-admin
    const basePermissions = ['jcr:read_default', 'jContent']
    const steps = {
        noSiteAdmin: [],
        siteAdminAccess: ['siteAdministrationAccess'],
        siteAdminGroups: ['siteAdministrationAccess', 'siteAdminGroups'],
    }
    const roleOf = (step: string) => prefix + step.toLowerCase() + uniq
    const userOf = (step: string) => prefix + 'u' + step.toLowerCase() + uniq
    const siteAdminUser = prefix + 'usiteadministrator' + uniq

    const loginAs = (username: string) => {
        cy.logout()
        cy.login(username, password)
    }
    const openJContent = () => {
        cy.visit(`/jahia/jcontent/${siteKey}/en/pages`)
        cy.get('.moonstone-primaryNavItem[role="jcontent-menu-item"]').should('be.visible')
    }
    const openAdministration = () => {
        openJContent()
        getComponent(PrimaryNav).click('administration-menu-item')
        cy.location('pathname').should('match', /^\/jahia\/administration/)
    }
    const siteEntries = () => cy.get('li[role="treeitem"]')
    const openSiteEntry = (key: string) => {
        cy.get(`li[role="treeitem"][data-sel-role="${key}"]`).click()
        cy.location('pathname').should('eq', `/jahia/administration/${siteKey}/${key}`)
    }

    before(() => {
        cy.executeGroovy('groovy/deleteStaleFixtures.groovy', { PREFIX: prefix })
        createSite(siteKey, { languages: 'en', templateSet: 'templates-system', serverName: 'localhost', locale: 'en' })
        Object.entries(steps).forEach(([step, permissions]) => {
            addNode({
                parentPathOrId: '/roles',
                name: roleOf(step),
                primaryNodeType: 'jnt:role',
                properties: [
                    { name: 'j:roleGroup', type: 'STRING', value: 'site-role' },
                    { name: 'j:permissionNames', type: 'STRING', values: [...basePermissions, ...permissions] },
                    { name: 'j:privilegedAccess', type: 'BOOLEAN', value: 'true' },
                ],
            })
            createUser(userOf(step), password)
            grantRoles(`/sites/${siteKey}`, [roleOf(step)], userOf(step), 'USER')
        })
        createUser(siteAdminUser, password)
        grantRoles(`/sites/${siteKey}`, ['site-administrator'], siteAdminUser, 'USER')
    })

    after(() => {
        cy.logout()
        cy.login()
        cy.executeGroovy('groovy/deleteStaleFixtures.groovy', { PREFIX: prefix })
    })

    it('FT-002: A site role without site administration access gives no Administration entry', () => {
        context.tag('admin', 'site-role', 'no-administration-entry', 'testrail-case-2486947')
        // AdministrationItem renders nothing until it has read siteAdministrationAccess on the site.
        cy.intercept('POST', '**/modules/graphql', (req) => {
            if (JSON.stringify(req.body).includes('siteAdministrationAccess')) {
                req.alias = 'siteAdministrationAccess'
            }
        })
        loginAs(userOf('noSiteAdmin'))
        openJContent()
        cy.wait('@siteAdministrationAccess')
        cy.get('.moonstone-primaryNavItem[role="administration-menu-item"]').should('not.exist')
    })

    it('FT-003: Site administration access alone opens an empty site section', () => {
        context.tag('admin', 'site-role', 'empty-site-section', 'testrail-case-2486947')
        loginAs(userOf('siteAdminAccess'))
        openAdministration()
        cy.get('header[role="accordion-item"]').should('have.length', 1).and('be.visible')
        siteEntries().should('not.exist')
    })

    it('FT-004: The group permission gives access to the site groups', () => {
        context.tag('admin', 'site-role', 'site-groups-access', 'testrail-case-2486947')
        loginAs(userOf('siteAdminGroups'))
        openAdministration()
        siteEntries().should('have.length', 1)
        openSiteEntry('settings/groups')
        cy.iframe('[src*=".manageGroups.html"]').find('[name="_eventId_createGroup"]').should('be.visible')
    })

    it('FT-006: The full site-admin group gives access to the site languages', () => {
        context.tag('admin', 'site-role', 'site-languages-access', 'testrail-case-2486947')
        loginAs(siteAdminUser)
        openAdministration()
        openSiteEntry('settings/languages')
        cy.contains('table span.moonstone-pill', 'en').should('be.visible')
    })
})
