import { BasePage } from '@jahia/cypress'

/* The "Edit" view of a user of the Manage Users site settings screen. */
export class UserEditPage extends BasePage {
    setFirstname(firstName: string) {
        cy.get('#firstName').clear()
        cy.get('#firstName').type(firstName)
        return this
    }

    setLastname(lastName: string) {
        cy.get('#lastName').clear()
        cy.get('#lastName').type(lastName)
        return this
    }

    setEmail(email: string) {
        cy.get('#email').clear()
        cy.get('#email').type(email)
        return this
    }

    setOrganization(organization: string) {
        cy.get('#organization').clear()
        cy.get('#organization').type(organization)
        return this
    }

    verifyEmail(email: string) {
        cy.get('#email').invoke('val').should('eq', email)
        return this
    }

    verifyOrganization(organization: string) {
        cy.get('#organization').should('have.value', organization)
        return this
    }

    verifyPreferredLanguage(language: string) {
        cy.get('#preferredLanguage').should('have.value', language)
        return this
    }

    verifyFirstname(firstName: string) {
        cy.get('#firstName').should('have.value', firstName)
        return this
    }

    verifyLastname(lastName: string) {
        cy.get('#lastName').should('have.value', lastName)
        return this
    }

    setPreferredLanguage(language: string) {
        cy.get('#preferredLanguage').select(language)
        return this
    }

    setPassword(password: string) {
        cy.get('#password').type(password, { log: false })
        return this
    }

    setPasswordConfirm(password: string) {
        cy.get('#passwordConfirm').type(password, { log: false })
        return this
    }

    /* The material theme hides the native checkbox behind its own styling, hence the forced toggle. */
    setAccountLocked(locked: boolean) {
        if (locked) {
            cy.get('#accountLocked').check({ force: true })
        } else {
            cy.get('#accountLocked').uncheck({ force: true })
        }
        return this
    }

    /* The checkbox reads "disable email notifications": checked means the user receives none. */
    setEmailNotificationsDisabled(disabled: boolean) {
        if (disabled) {
            cy.get('#emailNotificationsDisabled').check({ force: true })
        } else {
            cy.get('#emailNotificationsDisabled').uncheck({ force: true })
        }
        return this
    }

    /* Each option of the group list is one row of columns joined by "|": the group name, the title
     * of its site, truncated with "..", and its properties. Yields the trimmed columns of each row. */
    groupRows(): Cypress.Chainable<string[][]> {
        return cy
            .get('select[name="selectMember"] option')
            .then(($options) =>
                $options
                    .toArray()
                    .map((option) =>
                        (option.textContent || '').split('|').map((cell) => cell.replace(/\s+/g, ' ').trim()),
                    ),
            )
    }

    /* Cancelling returns to the user list and saves nothing. */
    cancel() {
        cy.get('[name="_eventId_cancel"]').click()
        return this
    }

    /* Submitting the update returns to the user list. */
    update() {
        cy.get('[name="_eventId_update"]').click()
        return this
    }
}
