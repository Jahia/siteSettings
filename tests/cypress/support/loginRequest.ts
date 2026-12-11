// A login with these credentials, unfollowed: 302 when Jahia accepts them, 200 with the login form otherwise.
export const loginRequest = (username: string, password: string) =>
    cy.request({
        method: 'POST',
        url: '/cms/login',
        form: true,
        body: { username, password },
        followRedirect: false,
        failOnStatusCode: false,
    })
