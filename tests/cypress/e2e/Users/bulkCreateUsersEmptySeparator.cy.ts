import { frameBody, openBulkUserCreation } from '../../support/manageUsersFrame'

const MESSAGE = 'Enter one character as the CSV separator.'

describe('Bulk create users - empty CSV separator', () => {
    beforeEach(() => {
        cy.login()
    })

    afterEach(() => {
        cy.logout()
    })

    it('shows a readable message for an empty separator on the upload view', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.clearSeparator()
            bulkUserCreationPage.save()
        })

        frameBody()
            .find('.alert-danger')
            .should(($alerts) => {
                const texts = [...$alerts].map((alert) =>
                    alert.textContent.replace('×', '').replace(/\s+/g, ' ').trim(),
                )
                expect(texts).to.include(MESSAGE)
                expect(texts).not.to.include('typeMismatch on csvSeparator')
            })
        // the rejected form answers on the upload view, which the file input belongs to alone
        frameBody().find('#csvFile').should('exist')
    })
})
