import { createSite, deleteSite, deleteUser, jfaker } from '@jahia/cypress'
import { frameBody, openBulkUserCreation } from '../../support/manageUsersFrame'
import { SiteSettingsUsers } from '../../page-object/siteSettingsUsers'
import { BulkUserCreationPage } from '../../page-object/bulkUserCreationPage'

// Migrated from ManageUsersTest#importCSVUsers of Jahia/selenium (FT-029, FT-030 of Jahia/selenium#1604).
type CsvRow = Record<string, string>

const VALID_USERS = 'csv/bulkCreateUsersValidUsers.csv'
const NO_PASSWORD = 'csv/bulkCreateUsersNoPassword.csv'
const NO_USERNAME = 'csv/bulkCreateUsersNoUsername.csv'
const MIXED = 'csv/bulkCreateUsersMixed.csv'
const INVALID_NAME = 'csv/bulkCreateUsersInvalidName.csv'
const SITE_USERS = 'csv/bulkCreateUsersSiteUsers.csv'
const INVALID_USER = 'csvname!bad'
// a user every Jahia already holds, so its row of MIXED is declined
const EXISTING_USER = 'root'
// each declined row of MIXED, by user name, and the start of its alert; a row's line is its index plus 2
const DECLINED: Record<string, (line: number) => string> = {
    [EXISTING_USER]: () => `User ${EXISTING_USER} already exists.`,
    csvmixedweak: () => 'Skipping user csvmixedweak due to error following password policy.',
    csvmixedshort: (line) => `Line ${line} states fewer values than the header has columns`,
}

/* The rows of a CSV fixture, each keyed by the column names of the header line. The fixtures hold
 * plain values, with no quoted separator, so a split on the comma reads them. */
const readCsv = (fixture: string) =>
    cy.fixture(fixture).then((text: string) => {
        const [header, ...lines] = text.trim().split(/\r?\n/)
        const columns = header.split(',')
        return lines.map((line) => {
            const values = line.split(',')
            return columns.reduce((row, column, i) => ({ ...row, [column]: values[i] }), {} as CsvRow)
        })
    })

/* The text of each alert of a kind, whole. A substring match would let "Successfully created user
 * csv1" pass on the alert of csv19 with csv1 missing. */
const alertTexts = ($alerts: JQuery<HTMLElement>) =>
    [...$alerts].map((alert) => alert.textContent.replace('×', '').replace(/\s+/g, ' ').trim())

describe('Bulk create users - CSV import', () => {
    let users: CsvRow[] = []
    let noPasswordUsers: CsvRow[] = []
    let mixedNewUsers: CsvRow[] = []
    let mixedCleanup: CsvRow[] = []
    let invalidNameRows: CsvRow[] = []

    const readUser = (username: string) =>
        cy.apollo({
            queryFile: 'graphql/getUserImportedColumns.graphql',
            variables: { username },
        })

    const listUserUuids = () =>
        cy
            .apollo({ queryFile: 'graphql/getUsersQuery.graphql' })
            .its('data.admin.userAdmin.users.nodes')
            .then((nodes: { node: { uuid: string } }[]) => nodes.map(({ node }) => node.uuid))

    const removeUsers = () =>
        [...users, ...noPasswordUsers, ...mixedCleanup, ...invalidNameRows].forEach((row) =>
            deleteUser(row['j:nodename']),
        )

    // the caller waits for what the submit renders, which tells the answer from the upload view it leaves
    const importCsv = (fixture: string) => {
        const bulkUserCreationPage = openBulkUserCreation()
        frameBody().within(() => {
            bulkUserCreationPage.setCsvFile(fixture)
            bulkUserCreationPage.setSeparator(',')
            bulkUserCreationPage.save()
        })
    }

    before(() => {
        readCsv(VALID_USERS).then((rows) => {
            users = rows
        })
        readCsv(NO_PASSWORD).then((rows) => {
            noPasswordUsers = rows
        })
        readCsv(MIXED).then((rows) => {
            mixedNewUsers = rows.filter((row) => !(row['j:nodename'] in DECLINED))
            // a regression that creates a declined row leaves no user behind either
            mixedCleanup = rows.filter((row) => row['j:nodename'] !== EXISTING_USER)
        })
        readCsv(INVALID_NAME).then((rows) => {
            invalidNameRows = rows
        })
        /* A user left by a run that never reached after() makes the next import answer "already exists",
         * so the cleanup runs before too, queued after the reads that list the users. */
        cy.login()
        cy.then(removeUsers)
    })

    beforeEach(() => {
        cy.login()
    })

    after(() => {
        cy.login()
        removeUsers()
    })

    it('creates every user of the file, reports each by name, and each account signs in', () => {
        // an emptied fixture would pass every loop below without checking anything
        expect(users).to.have.length.greaterThan(1)

        importCsv(VALID_USERS)

        frameBody()
            .find('.alert-success')
            .should(($alerts) => {
                const texts = alertTexts($alerts)
                users.forEach((row) => expect(texts).to.include(`Successfully created user ${row['j:nodename']}`))
            })

        users.forEach((row) => {
            readUser(row['j:nodename'])
                .its('data.admin.userAdmin.user')
                .should((user) => {
                    expect(user.firstName).to.eq(row['j:firstName'])
                    expect(user.lastName).to.eq(row['j:lastName'])
                })
        })

        // cy.login fails on a refused sign-in, so a password the import did not store fails here
        users.forEach((row) => {
            cy.logout()
            cy.login(row['j:nodename'], row['j:password'])
        })
        cy.logout()
    })

    it('creates the new users of a file with declined rows, and reports each row on one screen', () => {
        let declinedRows: { name: string; line: number }[] = []
        readCsv(MIXED).then((rows) => {
            const names = rows.map((row) => row['j:nodename'])
            declinedRows = names.map((name, i) => ({ name, line: i + 2 })).filter(({ name }) => name in DECLINED)
            // the premise of this case: every kind of decline, each between rows the import creates
            expect(declinedRows.map(({ name }) => name)).to.have.members(Object.keys(DECLINED))
            expect(names[0]).not.to.be.oneOf(Object.keys(DECLINED))
            expect(names[names.length - 1]).not.to.be.oneOf(Object.keys(DECLINED))
        })

        importCsv(MIXED)

        frameBody()
            .find('.alert-danger')
            .should(($alerts) => {
                const texts = alertTexts($alerts)
                declinedRows.forEach(
                    ({ name, line }) =>
                        expect(
                            texts.some((text) => text.startsWith(DECLINED[name](line))),
                            name,
                        ).to.be.true,
                )
            })
        frameBody()
            .find('.alert-success')
            .should(($alerts) => {
                const texts = alertTexts($alerts)
                mixedNewUsers.forEach((row) =>
                    expect(texts).to.include(`Successfully created user ${row['j:nodename']}`),
                )
            })
        // an import with errors answers on the upload view, which the file input belongs to alone
        frameBody().find('#csvFile').should('exist')

        mixedNewUsers.forEach((row) => {
            readUser(row['j:nodename'])
                .its('data.admin.userAdmin.user')
                .should((user) => {
                    expect(user.firstName).to.eq(row['j:firstName'])
                    expect(user.lastName).to.eq(row['j:lastName'])
                })
        })
        // a declined row created no one, and left the existing user as it was
        cy.then(() =>
            declinedRows
                .filter(({ name }) => name !== EXISTING_USER)
                .forEach(({ name }) => readUser(name).its('data.admin.userAdmin.user').should('eq', null)),
        )
        readUser(EXISTING_USER).its('data.admin.userAdmin.user.lastName').should('not.eq', 'Declined')
    })

    it('skips a row with an invalid user name and creates the other rows', () => {
        const validRows = invalidNameRows.filter((row) => row['j:nodename'] !== INVALID_USER)
        expect(validRows).to.have.length(invalidNameRows.length - 1)

        importCsv(INVALID_NAME)

        frameBody()
            .find('.alert-danger')
            .should(($alerts) => {
                const skipped = `Skipping user ${INVALID_USER} due to username not following the name syntax`
                expect(alertTexts($alerts).some((text) => text.startsWith(skipped))).to.be.true
            })
        frameBody()
            .find('.alert-success')
            .should(($alerts) => {
                const texts = alertTexts($alerts)
                validRows.forEach((row) => expect(texts).to.include(`Successfully created user ${row['j:nodename']}`))
            })

        validRows.forEach((row) => readUser(row['j:nodename']).its('data.admin.userAdmin.user').should('not.eq', null))
        readUser(INVALID_USER).its('data.admin.userAdmin.user').should('eq', null)
    })

    /* Each file misses one of the two mandatory columns, so each case reaches its own half of the guard
     * of the import. */
    ;[
        { fixture: NO_PASSWORD, missing: 'j:password' },
        { fixture: NO_USERNAME, missing: 'j:nodename' },
    ].forEach(({ fixture, missing }) => {
        it(`creates no one from a file without ${missing} and names the mandatory columns`, () => {
            readCsv(fixture).then((rows) => {
                // the premise of this case, stated where a fixture that gains the column would break it
                expect(rows).to.have.length.greaterThan(0)
                expect(Object.keys(rows[0])).not.to.include(missing)
            })

            /* The users before the import, by uuid. A file without j:nodename names no user to look up, so
             * only the whole list shows that it created no one, under whatever name the import would give. */
            let uuidsBefore: string[] = []
            listUserUuids().then((uuids) => {
                expect(uuids).not.to.be.empty
                uuidsBefore = uuids
            })

            importCsv(fixture)

            // the error only the submit renders, which is also the wait for that render
            frameBody()
                .find('.alert-danger, .alert-error')
                .should(($alerts) =>
                    expect(alertTexts($alerts).join(' ')).to.contain(
                        'The uploaded file is missing either j:nodename or j:password mandatory columns',
                    ),
                )
            // the file input belongs to the upload view alone, so the flow stayed on it
            frameBody().find('#csvFile').should('exist')

            // a row that names a user did not create it
            readCsv(fixture).then((rows) => {
                rows.filter((row) => row['j:nodename']).forEach((row) => {
                    readUser(row['j:nodename']).its('data.admin.userAdmin.user').should('eq', null)
                })
            })
            // and no user appeared under any name
            listUserUuids().then((uuids) => expect(uuids).to.have.members(uuidsBefore))
        })
    })
})

// On a site, UsersFlowHandler.resolveRealm sets the site key, and the import writes into the store of that site.
describe('Bulk create users - CSV import from a site', () => {
    const siteKey = jfaker.internet.domainWord({ safe: true })
    let siteUsers: { username: string }[] = []

    // every jnt:user of that name, in whichever store it lives
    const userPaths = (username: string) =>
        cy
            .apollo({
                queryFile: 'graphql/getNodePathsByQuery.graphql',
                variables: { query: `select * from [jnt:user] where localname()='${username}'` },
            })
            .its('data.jcr.nodesByQuery.nodes')
            .then((nodes: { path: string }[]) => nodes.map(({ path }) => path))

    // a regression that files the users in the global store would leave them there, past the site
    const removeGlobalLeftovers = () => siteUsers.forEach(({ username }) => deleteUser(username))

    before(() => {
        readCsv(SITE_USERS).then((rows) => {
            siteUsers = rows.map((row) => ({ username: row['j:nodename'] }))
        })
        cy.login()
        cy.then(removeGlobalLeftovers)
        createSite(siteKey, { languages: 'en', templateSet: 'templates-system', serverName: 'localhost', locale: 'en' })
    })

    after(() => {
        cy.login()
        // the users of the site live under /sites/<siteKey>, so deleting the site removes them
        deleteSite(siteKey)
        removeGlobalLeftovers()
    })

    it('creates every user of the file in the store of the site, and none in the global store', () => {
        expect(siteUsers).to.have.length.greaterThan(1)
        // the premise: no user of the file exists yet, in any store
        siteUsers.forEach(({ username }) => userPaths(username).should('be.empty'))

        cy.login()
        // the screen of the site renders in the page itself, with no frame around it
        SiteSettingsUsers.visit(siteKey).startBulkUserCreation()
        const bulkUserCreationPage = new BulkUserCreationPage()
        cy.get('#csvFile').should('exist')
        bulkUserCreationPage.setCsvFile(SITE_USERS)
        bulkUserCreationPage.setSeparator(',')
        bulkUserCreationPage.save()

        cy.get('.alert-success').should(($alerts) => {
            const texts = alertTexts($alerts)
            siteUsers.forEach(({ username }) => expect(texts).to.include(`Successfully created user ${username}`))
        })

        siteUsers.forEach(({ username }) => {
            userPaths(username).should((paths) => {
                expect(paths, username).to.have.length(1)
                expect(paths[0]).to.match(
                    new RegExp(`^/sites/${siteKey}/users/.*/${Cypress._.escapeRegExp(username)}$`),
                )
            })
        })
    })
})
