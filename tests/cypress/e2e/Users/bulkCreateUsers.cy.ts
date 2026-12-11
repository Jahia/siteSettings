import { createSite, createUser, deleteNode, deleteSite, deleteUser, grantRoles, jfaker } from '@jahia/cypress'
import { BulkUserCreationPage } from '../../page-object/bulkUserCreationPage'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'
import { alertTexts, frameBody, openBulkUserCreation } from '../../support/manageUsersFrame'

const SITE = jfaker.internet.domainWord({ safe: true })
const SITE_ADMIN = jfaker.internet.username({ safe: true })
const SITE_ADMIN_PASSWORD = 'password'
const INJECTED_ID = 'injected-by-separator'
const MULTI_CHARACTER_SEPARATOR = `"><img id="${INJECTED_ID}" src="x">`
const SEPARATOR_ATTRIBUTES = ['class', 'id', 'maxlength', 'name', 'type', 'value']
const SEPARATOR_ERROR = 'The CSV separator cannot be a double quote (") or a backslash (\\).'

// The site route renders the plain view for a user whose jahia.ui.theme is default. A logged-in session
// otherwise resolves to jahia-anthracite and renders the material view, and a theme passed as a request
// parameter is lost on the redirect that follows each post of the flow.
const openSiteBulkUserCreation = (): BulkUserCreationPage => {
    cy.login(SITE_ADMIN, SITE_ADMIN_PASSWORD)
    cy.visit(`/cms/editframe/default/en/sites/${SITE}.manageUsers.html`)
    const bulkUserCreationPage = new SiteSettingsUsers().startBulkUserCreation()
    cy.get('#csvFile').should('exist')
    return bulkUserCreationPage
}

// bulkCreateUser.jsp has two views, separate files that each escape the separator by hand.
// The class of the separator input tells which view answered.
const UPLOAD_VIEWS = [
    { name: 'material view', inputClass: 'form-control', open: openBulkUserCreation, body: frameBody },
    { name: 'plain view', inputClass: 'span6', open: openSiteBulkUserCreation, body: () => cy.get('body') },
]

// an unescaped quote closes the value and turns what follows into attributes
const expectSeparatorAttributes = ($input: JQuery<HTMLElement>) => {
    expect($input[0].getAttributeNames()).to.have.members(SEPARATOR_ATTRIBUTES)
}

describe('Bulk Create Users XSS Prevention', () => {
    before(() => {
        createSite(SITE, { languages: 'en', templateSet: 'templates-system', serverName: 'localhost', locale: 'en' })
        createUser(SITE_ADMIN, SITE_ADMIN_PASSWORD, [{ name: 'jahia.ui.theme', value: 'default' }])
        grantRoles(`/sites/${SITE}`, ['site-administrator'], SITE_ADMIN, 'USER')
    })

    after(() => {
        deleteUser(SITE_ADMIN)
        deleteSite(SITE)
    })

    beforeEach(() => {
        cy.login()
    })

    it('limits the CSV separator field to one character in the browser', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.setSeparator(',<script>alert("XSS")</script>')
            bulkUserCreationPage.getSeparator().then((separator) => {
                expect(separator).to.eq(',')
            })
        })
    })

    UPLOAD_VIEWS.forEach((view) => {
        it(`escapes a markup-significant CSV separator in the re-rendered upload view (${view.name})`, () => {
            const bulkUserCreationPage = view.open()
            view.body().within(() => {
                bulkUserCreationPage.setSeparator('"')
                // no CSV file: the validation fails and the server renders the upload view again
                bulkUserCreationPage.save()
            })
            view.body()
                .find('.alert-danger')
                .should(($alerts) => {
                    expect(alertTexts($alerts)).to.include(SEPARATOR_ERROR)
                })
            view.body()
                .find('#csvSeparator')
                .should('have.class', view.inputClass)
                .and('have.value', '"')
                .then(expectSeparatorAttributes)
        })

        it(`injects no markup from a multi-character CSV separator sent past the browser limit (${view.name})`, () => {
            const bulkUserCreationPage = view.open()
            view.body().within(() => {
                bulkUserCreationPage.removeSeparatorLimit()
                bulkUserCreationPage.setSeparator(MULTI_CHARACTER_SEPARATOR)
                bulkUserCreationPage.save()
            })
            view.body().find('.alert-danger').should('exist')
            view.body().find(`#${INJECTED_ID}`).should('not.exist')
            view.body()
                .find('#csvSeparator')
                .should('have.class', view.inputClass)
                // the separator binds to a char: the server drops the value and keeps the default
                .and('have.value', ',')
                .then(expectSeparatorAttributes)
        })
    })

    it('should create users with valid data', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.setCsvFile('csv/bulkCreateUsersXSS.csv')
            bulkUserCreationPage.setSeparator(',')
            bulkUserCreationPage.save()
        })
        cy.waitUntil(
            () => {
                return cy
                    .apollo({
                        queryFile: 'graphql/getUsersQuery.graphql',
                    })
                    .then((response) => {
                        const userExist = response.data.admin.userAdmin.users.nodes.some(
                            (user) => user.node.displayName === 'steven',
                        )
                        return userExist
                    })
            },
            {
                timeout: 10000,
                interval: 500,
            },
        )

        cy.apollo({
            queryFile: 'graphql/getUsersQuery.graphql',
        }).then((response) => {
            deleteNode(
                response.data.admin.userAdmin.users.nodes.find((user) => user.node.displayName === 'steven').node.uuid,
            )
        })
    })
})
