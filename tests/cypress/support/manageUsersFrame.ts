// The Manage Users frame. The shell prefixes its src with the context path, such as /dx,
// so the selector matches the end of src.
const MANAGE_USERS_FRAME = '[src$="/cms/adminframe/default/en/settings.manageUsers.html"]'

// The frame of the Manage Users screen, once it has loaded: the first open of the screen goes through it.
export const manageUsersFrame = () => cy.iframe(MANAGE_USERS_FRAME)

// The frame body once its document has loaded. The returned chain holds only queries, so a retry
// reads the body again after a submit re-renders the frame.
export const frameBody = () => {
    cy.get(MANAGE_USERS_FRAME).its('0.contentDocument.readyState').should('eq', 'complete')
    return cy.get(MANAGE_USERS_FRAME).its('0.contentDocument.body')
}
