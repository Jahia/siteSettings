import { deleteNode } from '@jahia/cypress'
import { frameBody, openBulkUserCreation } from '../../support/manageUsersFrame'

const INJECTED_ID = 'injected-by-separator'
const MULTI_CHARACTER_SEPARATOR = `"><img id="${INJECTED_ID}" src="x">`

describe('Bulk Create Users XSS Prevention', () => {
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

    it('escapes a markup-significant CSV separator in the re-rendered upload view', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.setSeparator('"')
            // no CSV file: the validation fails and the server renders the upload view again
            bulkUserCreationPage.save()
        })
        frameBody().find('.alert-danger').should('exist')
        frameBody()
            .find('#csvSeparator')
            .should('have.value', '"')
            .then(($input) => {
                // an unescaped quote closes the value and turns what follows into attributes
                const names = Array.from($input[0].attributes)
                    .map((attribute) => attribute.name)
                    .sort()
                expect(names).to.deep.eq(['class', 'id', 'maxlength', 'name', 'type', 'value'])
            })
    })

    it('injects no markup from a multi-character CSV separator sent past the browser limit', () => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.removeSeparatorLimit()
            bulkUserCreationPage.setSeparator(MULTI_CHARACTER_SEPARATOR)
            bulkUserCreationPage.save()
        })
        frameBody().find('.alert-danger').should('exist')
        frameBody().find(`#${INJECTED_ID}`).should('not.exist')
        frameBody()
            .find('#csvSeparator')
            // the separator binds to a char: the server drops the value and keeps the default
            .should('have.value', ',')
            .then(($input) => {
                const names = Array.from($input[0].attributes)
                    .map((attribute) => attribute.name)
                    .sort()
                expect(names).to.deep.eq(['class', 'id', 'maxlength', 'name', 'type', 'value'])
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
