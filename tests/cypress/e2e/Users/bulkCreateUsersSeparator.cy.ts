import { deleteUser } from '@jahia/cypress'
import { alertTexts, frameBody, openBulkUserCreation, readUser } from '../../support/manageUsersFrame'

// The CSV parser takes `"` as its quote character and `\` as its escape character, so neither can be the separator.
const BACKSLASH_FIXTURE = 'csv/bulkCreateUsersBackslashSeparator.csv'
const QUOTE_FIXTURE = 'csv/bulkCreateUsersQuoteSeparator.csv'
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

    const expectAlert = (message: string) =>
        frameBody()
            .find('.alert-danger')
            .should(($alerts) => {
                expect(alertTexts($alerts)).to.include(message)
            })

    const expectRejected = () => {
        expectAlert(MESSAGE)
        frameBody().find('#csvFile').should('exist')
        readUser(USER).its('data.admin.userAdmin.user').should('eq', null)
    }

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
        { name: 'a backslash', separator: '\\', fixture: BACKSLASH_FIXTURE },
        { name: 'a double quote', separator: '"', fixture: QUOTE_FIXTURE },
    ].forEach(({ name, separator, fixture }) => {
        it(`rejects ${name} as the separator on the upload view, and creates no user`, () => {
            const bulkUserCreationPage = openBulkUserCreation()
            frameBody().within(() => {
                bulkUserCreationPage.setCsvFile(fixture)
                bulkUserCreationPage.setSeparator(separator)
                bulkUserCreationPage.save()
            })

            expectRejected()
        })
    })

    // a browser cannot type NUL, so the case sets the value a crafted request would post
    it('rejects a NUL separator on the upload view, and creates no user', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.setCsvFile(COMMA_FIXTURE)
            cy.get('#csvSeparator').invoke('val', '\u0000')
            bulkUserCreationPage.save()
        })

        expectRejected()
    })

    it('rejects an empty file on the upload view', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            cy.get('#csvFile').selectFile({ contents: Cypress.Buffer.from(''), fileName: 'empty.csv' })
            bulkUserCreationPage.save()
        })

        expectAlert(MISSING_FILE_MESSAGE)
        frameBody().find('#csvFile').should('exist')
    })

    it('shows both alerts for a missing file and a backslash separator', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.setSeparator('\\')
            bulkUserCreationPage.save()
        })

        expectAlert(MISSING_FILE_MESSAGE)
        expectAlert(MESSAGE)
    })

    it('imports the file once a valid separator replaces a rejected one', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.setCsvFile(BACKSLASH_FIXTURE)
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
