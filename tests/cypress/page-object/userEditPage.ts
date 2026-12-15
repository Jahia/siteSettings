import { BasePage } from '@jahia/cypress'
import { SiteSettingsUsers } from './siteSettingsUsers'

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

    // forced: the material theme hides the native checkboxes
    private setCheckbox(selector: string, checked: boolean) {
        if (checked) {
            cy.get(selector).check({ force: true })
            cy.get(selector).should('be.checked')
        } else {
            cy.get(selector).uncheck({ force: true })
            cy.get(selector).should('not.be.checked')
        }
        return this
    }

    setAccountLocked(locked: boolean) {
        return this.setCheckbox('#accountLocked', locked)
    }

    // the box reads "Disable e-mail notifications": checked means the user receives none
    setEmailNotificationsDisabled(disabled: boolean) {
        return this.setCheckbox('#emailNotificationsDisabled', disabled)
    }

    // each option joins the group name, the site title truncated with "..", and its properties with "|"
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

    cancel() {
        cy.get('[name="_eventId_cancel"]').click()
        return new SiteSettingsUsers()
    }

    /* Submitting the update returns to the user list. */
    update() {
        cy.get('[name="_eventId_update"]').click()
        return this
    }
}
