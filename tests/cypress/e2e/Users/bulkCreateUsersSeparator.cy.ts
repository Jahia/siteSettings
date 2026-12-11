import { deleteUser } from '@jahia/cypress'
import { frameBody, openBulkUserCreation } from '../../support/manageUsersFrame'

// The CSV parser takes `"` as its quote character and `\` as its escape character, so neither can be the separator.
const FIXTURE = 'csv/bulkCreateUsersBackslashSeparator.csv'
const COMMA_FIXTURE = 'csv/bulkCreateUsersCommaSeparator.csv'
const USER = 'csvseparatoruser'
const MESSAGE = 'The CSV separator cannot be a double quote (") or a backslash (\\).'
const MISSING_FILE_MESSAGE = 'You must specify a valid import file.'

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

    const expectAlert = (message: string) =>
        frameBody()
            .find('.alert-danger')
            .should(($alerts) => {
                const texts = [...$alerts].map((alert) =>
                    alert.textContent.replace('×', '').replace(/\s+/g, ' ').trim(),
                )
                expect(texts).to.include(message)
            })

    const removeUser = () => {
        cy.login()
        readUser(USER)
            .its('data.admin.userAdmin')
            .then(({ user }) => {
                if (user) {
                    deleteUser(USER)
                }
            })
        cy.logout()
    }

    before(removeUser)
    after(removeUser)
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

            expectAlert(MESSAGE)
            frameBody().find('#csvFile').should('exist')
            readUser(USER).its('data.admin.userAdmin.user').should('eq', null)
        })
    })

    it('rejects an empty file on the upload view', () => {
        openBulkUserCreation()
        frameBody().within(() => {
            cy.get('#csvFile').selectFile({ contents: Cypress.Buffer.from(''), fileName: 'empty.csv' })
            cy.get('[name="_eventId_confirm"]').click()
        })

        expectAlert(MISSING_FILE_MESSAGE)
        frameBody().find('#csvFile').should('exist')
    })

    it('shows both alerts for a missing file and a backslash separator', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.setSeparator('\\')
            cy.get('[name="_eventId_confirm"]').click()
        })

        expectAlert(MISSING_FILE_MESSAGE)
        expectAlert(MESSAGE)
    })

    it('imports the file once a valid separator replaces a rejected one', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.setCsvFile(FIXTURE)
            bulkUserCreationPage.setSeparator('\\')
            bulkUserCreationPage.save()
        })
        expectAlert(MESSAGE)

        frameBody().within(() => {
            bulkUserCreationPage.setCsvFile(COMMA_FIXTURE)
            bulkUserCreationPage.setSeparator(',')
            bulkUserCreationPage.save()
        })
        frameBody().find('.alert-success').should('contain.text', `Successfully created user ${USER}`)
        readUser(USER).its('data.admin.userAdmin.user').should('not.eq', null)
    })
})
