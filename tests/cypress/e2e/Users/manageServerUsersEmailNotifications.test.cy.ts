// The "disable email notifications" option of a server-wide user, set from the edit form of the
// server administration, migrated from ManageUsersTest of Jahia/selenium (FT-025 and FT-026 of
// Jahia/selenium#1604). The mails reach the Mailpit of docker-compose.yml, which the SMTP setup
// script of @jahia/cypress wires, and the spec reads them with the cy.mailpit* commands.
//
// The rejection mail is first received while the option is off, so the test that expects none once
// it is on measures the option, and not a rejection that sends no mail at all.
import { createSite, createUser, deleteSite, deleteUser, grantRoles, jfaker, startWorkflow } from '@jahia/cypress'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'

describe('Manage Users - email notifications of a server user', () => {
    const siteKey = jfaker.internet.domainWord({ safe: true })
    const homePath = `/sites/${siteKey}/home`
    // the subject escapes an apostrophe of the full name, as in O'Hara, so the names have none
    const nameWithoutApostrophe = (generate: () => string): string => {
        const name = generate()
        return name.includes("'") ? nameWithoutApostrophe(generate) : name
    }
    const editor = {
        username: jfaker.internet.username({ safe: true }),
        password: 'password',
        firstName: nameWithoutApostrophe(() => jfaker.person.firstName({ safe: true })),
        lastName: nameWithoutApostrophe(() => jfaker.person.lastName({ safe: true })),
        email: jfaker.internet.email({ safe: true }),
    }

    // JBPMMailProducer cuts a subject with WordUtils.abbreviate(subject, 60, 74, "..."): at the
    // first space after its 60th character, at most at its 74th, and appends "..."
    const abbreviateLikeJahia = (subject: string) => {
        if (subject.length <= 60) {
            return subject
        }
        const space = subject.indexOf(' ', 60)
        if (space === -1) {
            return subject.length > 74 ? `${subject.substring(0, 74)}...` : subject
        }
        return `${subject.substring(0, Math.min(space, 74))}...`
    }
    // the subjects of the mail templates of the 1-step publication workflow, the site title being its key
    const requestSubject = abbreviateLikeJahia(
        `Publication request by ${editor.firstName} ${editor.lastName} for ${siteKey}`,
    )
    const rejectionSubject = abbreviateLikeJahia(`Publication rejected by root for ${siteKey}`)

    // searched on the fixed start of each subject, and compared whole once found, so a
    // mismatch prints the subject Jahia sent instead of timing out
    const query = (subject: string) => `to:${editor.email} subject:"${subject.split(' by ')[0]}"`

    // the one mail of a subject to the editor, once it arrives
    const receivedMail = (subject: string) =>
        cy
            .mailpitHasEmailsBySearch(query(subject), undefined, undefined, { timeout: 30000, interval: 1000 })
            .then((result) => {
                expect(result.messages, `the mails "${subject}" to the editor`).to.have.length(1)
                expect(result.messages[0].Subject).to.eq(subject)
                return result.messages[0]
            })

    // the date of a mail is the short date of its locale, such as 12/11/26: accept the day before
    // and the day after today too, for a server in another time zone than the browser
    const shortDatesAroundToday = () =>
        [-1, 0, 1].map((offset) => {
            const day = new Date(Date.now() + offset * 24 * 3600 * 1000)
            return `${day.getUTCMonth() + 1}/${day.getUTCDate()}/${String(day.getUTCFullYear()).slice(-2)}`
        })

    const setNotificationsDisabled = (disabled: boolean) => {
        cy.login()
        SiteSettingsUsers.visitServer()
            .openUserForEdit(editor.username)
            .setEmailNotificationsDisabled(disabled)
            .update()
        new SiteSettingsUsers().verifySuccessMessage('User data updated successfully')
    }

    const startPublicationAsEditor = () => {
        cy.apolloClient({ username: editor.username, password: editor.password })
        startWorkflow(homePath, 'jBPM:1-step-publication', 'en')
        cy.apolloClient()
    }

    const rejectPublication = () => {
        cy.executeGroovy('groovy/rejectWorkflowsOnNode.groovy', { NODE_PATH: homePath }).then((result) => {
            expect(String(result), 'the rejection of the pending publication').not.to.contain('.failed')
        })
    }

    before(() => {
        cy.mailpitReady().should('be.true')
        createSite(siteKey, { languages: 'en', templateSet: 'templates-system', serverName: 'localhost', locale: 'en' })
        createUser(editor.username, editor.password, [
            { name: 'j:firstName', value: editor.firstName },
            { name: 'j:lastName', value: editor.lastName },
            { name: 'j:email', value: editor.email },
        ])
        grantRoles(`/sites/${siteKey}`, ['editor'], editor.username, 'USER')
    })

    after(() => {
        cy.apolloClient()
        cy.mailpitDeleteEmailsBySearch(`to:${editor.email}`)
        deleteUser(editor.username)
        deleteSite(siteKey)
    })

    it('mails the publication request, dated today, to an editor with notifications on (FT-025)', () => {
        setNotificationsDisabled(false)
        startPublicationAsEditor()

        receivedMail(requestSubject)
            .mailpitGetMailHTMlBody()
            .then((body) => {
                expect(body).to.contain('New publication request')
                const dates = shortDatesAroundToday()
                expect(
                    dates.some((date) => body.includes(date)),
                    `the body names the date of the request, one of ${dates.join(', ')}`,
                ).to.eq(true)
            })
    })

    it('mails the rejection of the publication to an editor with notifications on', () => {
        rejectPublication()
        receivedMail(rejectionSubject)
    })

    it('mails no rejection to an editor who has turned notifications off (FT-026)', () => {
        cy.mailpitDeleteEmailsBySearch(`to:${editor.email}`)
        setNotificationsDisabled(true)
        startPublicationAsEditor()
        rejectPublication()

        // the rejection above mailed within seconds while notifications were on
        // eslint-disable-next-line cypress/no-unnecessary-waiting
        cy.wait(10000)
        cy.mailpitSearchEmails(query(rejectionSubject)).its('messages_count').should('eq', 0)
    })
})
