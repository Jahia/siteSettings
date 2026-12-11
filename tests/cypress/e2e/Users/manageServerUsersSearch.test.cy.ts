// Searching the server-wide users from the Manage Users screen of the server administration,
// migrated from ManageUsersTest of Jahia/selenium (FT-004 to FT-012 of Jahia/selenium#1604).
//
// Each search that lists the searched user also checks that a user matching none of the terms is
// absent, and each restricted search pairs a term that matches with one that must not, so a search
// that ignores its term or its restriction fails.
import { createUser, deleteUser, jfaker } from '@jahia/cypress'
import { SearchProperty, SiteSettingsUsers } from '../../page-object/siteSettingsUsers'

describe('Manage Users - search of the server users', () => {
    const password = 'password'

    const generate = () => ({
        searched: {
            username: jfaker.internet.username({ safe: true }),
            firstName: jfaker.person.firstName({ safe: true }),
            lastName: jfaker.person.lastName({ safe: true }),
            email: jfaker.internet.email({ safe: true }),
            organization: jfaker.internet.domainWord({ safe: true }),
        },
        unrelated: jfaker.internet.username({ safe: true }),
    })
    // no value contains another one, so a search for one value never lists the user for another
    const overlaps = (values: string[]) =>
        values.some((value, i) =>
            values.some((other, j) => i !== j && other.toLowerCase().includes(value.toLowerCase())),
        )
    let data = generate()
    while (overlaps([...Object.values(data.searched), data.unrelated])) {
        data = generate()
    }
    const { searched, unrelated } = data

    const allButLast = (value: string) => value.substring(0, value.length - 1)

    before(() => {
        createUser(searched.username, password, [
            { name: 'j:firstName', value: searched.firstName },
            { name: 'j:lastName', value: searched.lastName },
            { name: 'j:email', value: searched.email },
            { name: 'j:organization', value: searched.organization },
        ])
        createUser(unrelated, password)
    })

    beforeEach(() => {
        cy.login()
    })

    after(() => {
        deleteUser(searched.username)
        deleteUser(unrelated)
    })

    it('finds a user on each of its properties when the search covers all properties (FT-004)', () => {
        ;[searched.username, searched.firstName, searched.lastName, searched.organization, searched.email].forEach(
            (term) => {
                SiteSettingsUsers.visitServer()
                    .search(term)
                    .verifyUserListed(searched.username)
                    .verifyUserNotListed(unrelated)
            },
        )
    })

    it('shows "No users found." when a search matches no user (FT-005)', () => {
        SiteSettingsUsers.visitServer()
            .search(jfaker.string.uuid({ safe: true }))
            .verifyNoUsersFound()
    })

    it('lists the users again once the search is cleared (FT-006)', () => {
        SiteSettingsUsers.visitServer()
            .search(searched.username)
            .verifyUserListed(searched.username)
            .verifyUserNotListed(unrelated)
            .search('')
            .verifyUserListed(searched.username)
            .verifyUserListed(unrelated)
    })

    // the property a search is restricted to, a value of that property, and a value of another one
    const restrictedSearches = [
        {
            ft: 'FT-007',
            name: 'user name',
            property: SearchProperty.USERNAME,
            match: searched.username,
            other: searched.organization,
        },
        {
            ft: 'FT-008',
            name: 'first name',
            property: SearchProperty.FIRSTNAME,
            match: searched.firstName,
            other: searched.organization,
        },
        {
            ft: 'FT-009',
            name: 'last name',
            property: SearchProperty.LASTNAME,
            match: searched.lastName,
            other: searched.organization,
        },
        {
            ft: 'FT-010',
            name: 'email',
            property: SearchProperty.EMAIL,
            match: searched.email,
            other: searched.organization,
        },
        {
            ft: 'FT-011',
            name: 'organization',
            property: SearchProperty.ORGANIZATION,
            match: searched.organization,
            other: searched.lastName,
        },
    ]

    restrictedSearches.forEach(({ ft, name, property, match, other }) => {
        it(`matches the ${name} alone, in full or in part, when the search is restricted to it (${ft})`, () => {
            SiteSettingsUsers.visitServer().searchIn([property]).search(match).verifyUserListed(searched.username)
            SiteSettingsUsers.visitServer().searchIn([property]).search(other).verifyUserNotListed(searched.username)
            SiteSettingsUsers.visitServer()
                .searchIn([property])
                .search(allButLast(match))
                .verifyUserListed(searched.username)
        })
    })

    it('matches only the checked properties when several are checked (FT-012)', () => {
        const withFirstName = [SearchProperty.FIRSTNAME, SearchProperty.LASTNAME]
        SiteSettingsUsers.visitServer()
            .searchIn(withFirstName)
            .search(searched.lastName)
            .verifyUserListed(searched.username)
        SiteSettingsUsers.visitServer()
            .searchIn(withFirstName)
            .search(searched.organization)
            .verifyUserNotListed(searched.username)

        const withEmail = [SearchProperty.FIRSTNAME, SearchProperty.EMAIL, SearchProperty.LASTNAME]
        SiteSettingsUsers.visitServer()
            .searchIn(withEmail)
            .search(allButLast(searched.lastName))
            .verifyUserListed(searched.username)
        SiteSettingsUsers.visitServer()
            .searchIn(withEmail)
            .search(searched.organization)
            .verifyUserNotListed(searched.username)

        const allButUsername = [
            SearchProperty.FIRSTNAME,
            SearchProperty.EMAIL,
            SearchProperty.ORGANIZATION,
            SearchProperty.LASTNAME,
        ]
        SiteSettingsUsers.visitServer()
            .searchIn(allButUsername)
            .search(allButLast(searched.lastName))
            .verifyUserListed(searched.username)
        SiteSettingsUsers.visitServer()
            .searchIn(allButUsername)
            .search(searched.username)
            .verifyUserNotListed(searched.username)
    })
})
