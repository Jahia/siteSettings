// The "Disable e-mail notifications" option of a server-wide user, set from the edit form of the
// server administration, migrated from ManageUsersTest of Jahia/selenium (FT-025 and FT-026 of
// Jahia/selenium#1604). The mails reach the Mailpit of docker-compose.yml, which the SMTP setup
// script of @jahia/cypress wires, and the spec reads them with the cy.mailpit* commands.
//
// The control test receives the rejection mail with the option off, so the test that expects none
// once it is on (FT-026) measures the option, and not a rejection that sends no mail at all. Each test
// rejects what an earlier one left pending and starts its own publication.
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

    // as JBPMMailProducer: WordUtils.abbreviate(subject, 60, 74, "...")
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
    // the mails of the 1-step publication workflow, by the fixed start of their subject and the whole
    // subject, the site title being its key
    const request = {
        prefix: 'Publication request',
        subject: abbreviateLikeJahia(`Publication request by ${editor.firstName} ${editor.lastName} for ${siteKey}`),
    }
    const rejection = {
        prefix: 'Publication rejected',
        subject: abbreviateLikeJahia(`Publication rejected by root for ${siteKey}`),
    }

    const query = (prefix: string) => `to:${editor.email} subject:"${prefix}"`

    // the one mail to the editor, compared whole so a mismatch prints the subject Jahia sent
    const receivedMail = ({ prefix, subject }: { prefix: string; subject: string }) =>
        cy
            .mailpitHasEmailsBySearch(query(prefix), undefined, undefined, { timeout: 30000, interval: 1000 })
            .then((result) => {
                expect(result.messages, `the mails "${subject}" to the editor`).to.have.length(1)
                expect(result.messages[0].Subject).to.eq(subject)
                return result.messages[0]
            })

    // the en short date, padded or not, of yesterday, today or tomorrow, for a server in another zone
    const shortDatesAroundToday = () =>
        [-1, 0, 1].flatMap((offset) => {
            const day = new Date(Date.now() + offset * 24 * 3600 * 1000)
            const [month, date, year] = [
                day.getUTCMonth() + 1,
                day.getUTCDate(),
                String(day.getUTCFullYear()).slice(-2),
            ]
            const pad = (value: number) => String(value).padStart(2, '0')
            return [`${month}/${date}/${year}`, `${pad(month)}/${pad(date)}/${year}`]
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

    const rejectPublication = (requireTask = true) => {
        cy.executeGroovy('groovy/rejectWorkflowsOnNode.groovy', {
            NODE_PATH: homePath,
            REQUIRE_TASK: String(requireTask),
        }).then((result) => {
            expect(String(result), 'the rejection of the pending publication').not.to.contain('.failed')
        })
    }

    // rejects what an earlier test left pending, then empties the mailbox of the editor
    const startClean = () => {
        rejectPublication(false)
        cy.mailpitDeleteEmailsBySearch(`to:${editor.email}`)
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
        startClean()
        setNotificationsDisabled(false)
        startPublicationAsEditor()

        receivedMail(request)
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

    it('mails the rejection of the publication to an editor with notifications on (FT-026 control)', () => {
        startClean()
        setNotificationsDisabled(false)
        startPublicationAsEditor()
        rejectPublication()
        receivedMail(rejection)
    })

    it('mails no rejection to an editor who has turned notifications off (FT-026)', () => {
        startClean()
        setNotificationsDisabled(true)
        startPublicationAsEditor()
        rejectPublication()

        // Jahia sends the mail inside the rejection call, so it is in Mailpit well within this wait
        // eslint-disable-next-line cypress/no-unnecessary-waiting
        cy.wait(10000)
        cy.mailpitSearchEmails(query(rejection.prefix)).its('messages_count').should('eq', 0)
    })
})
