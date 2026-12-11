import { deleteUser } from '@jahia/cypress'
import { alertTexts, frameBody, openBulkUserCreation } from '../../support/manageUsersFrame'

const FIXTURE = 'csv/bulkCreateUsersEmptySeparator.csv'
const USER = 'csvemptyseparatoruser'
const MESSAGE = 'Enter one character as the CSV separator.'

describe('Bulk create users - empty CSV separator', () => {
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

    const submitWithEmptySeparator = (fixture?: string) => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            if (fixture) {
                bulkUserCreationPage.setCsvFile(fixture)
            }
            bulkUserCreationPage.clearSeparator()
            bulkUserCreationPage.save()
        })

        frameBody()
            .find('.alert-danger')
            .should(($alerts) => {
                const texts = alertTexts($alerts)
                expect(texts).to.include(MESSAGE)
                expect(texts).not.to.include('typeMismatch on csvSeparator')
            })
        // the rejected form answers on the upload view, which the file input belongs to alone
        frameBody().find('#csvFile').should('exist')
    }

    it('shows a readable message for an empty separator on the upload view', () => {
        submitWithEmptySeparator()
    })

    it('shows a readable message for an empty separator with a file attached, and creates no user', () => {
        submitWithEmptySeparator(FIXTURE)
        readUser(USER).its('data.admin.userAdmin.user').should('eq', null)
    })
})
