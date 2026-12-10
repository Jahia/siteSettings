import { deleteUser } from '@jahia/cypress'
import { frameBody, openBulkUserCreation } from '../../support/manageUsersFrame'

// The CSV parser takes `"` as its quote character and `\` as its escape character, so neither can be the separator.
const FIXTURE = 'csv/bulkCreateUsersBackslashSeparator.csv'
const USER = 'csvseparatoruser'
const MESSAGE = 'The CSV separator cannot be a double quote (") or a backslash (\\).'

describe('Bulk create users - CSV separator validation', () => {
    beforeEach(() => {
        cy.login()
    })

    afterEach(() => {
        cy.logout()
    })

    const readUser = (username: string) =>
        cy.apollo({
            queryFile: 'graphql/getUserImportedColumns.graphql',
            variables: { username },
        })

    // a regression would create the user, so a rerun starts without it
    after(() => {
        cy.login()
        readUser(USER)
            .its('data.admin.userAdmin')
            .then(({ user }) => {
                if (user) {
                    deleteUser(USER)
                }
            })
        cy.logout()
    })

    // the titles name each character, because a log marker carries the title to the server unescaped
    ;[
        { name: 'a backslash', separator: '\\' },
        { name: 'a double quote', separator: '"' },
    ].forEach(({ name, separator }) => {
        it(`rejects ${name} as the separator on the upload view, and creates no user`, () => {
            const bulkUserCreationPage = openBulkUserCreation()
            frameBody().within(() => {
                bulkUserCreationPage.setCsvFile(FIXTURE)
                bulkUserCreationPage.setSeparator(separator)
                bulkUserCreationPage.save()
            })

            frameBody()
                .find('.alert-danger')
                .should(($alerts) => {
                    const texts = [...$alerts].map((alert) =>
                        alert.textContent.replace('×', '').replace(/\s+/g, ' ').trim(),
                    )
                    expect(texts).to.include(MESSAGE)
                })
            // the rejected form answers on the upload view, which the file input belongs to alone
            frameBody().find('#csvFile').should('exist')
            readUser(USER).its('data.admin.userAdmin.user').should('eq', null)
        })
    })
})
