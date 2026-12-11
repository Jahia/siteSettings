import org.jahia.api.Constants
import org.jahia.services.content.JCRCallback
import org.jahia.services.content.JCRSessionWrapper
import org.jahia.services.content.JCRTemplate
import org.jahia.services.usermanager.JahiaUserManagerService
import org.jahia.services.workflow.WorkflowService
import org.jahia.services.workflow.WorkflowTask

// Rejects, as root, each pending task of the workflows started on NODE_PATH. With REQUIRE_TASK "true"
// it fails when there is none, so a caller never reads the silence of a rejection that did not happen.
def rootUser = JahiaUserManagerService.instance.lookupRootUser().jahiaUser
def workflowService = WorkflowService.instance
def rejected = JCRTemplate.instance.doExecuteWithSystemSessionAsUser(rootUser, Constants.EDIT_WORKSPACE, Locale.ENGLISH,
        new JCRCallback<Integer>() {
            Integer doInJCR(JCRSessionWrapper session) {
                def node = session.getNode("NODE_PATH")
                def tasks = workflowService.getActiveWorkflows(node, Locale.ENGLISH, Locale.ENGLISH)
                        .collectMany { workflow -> workflow.availableActions.findAll { it instanceof WorkflowTask } }
                if (tasks.isEmpty() && "REQUIRE_TASK" == "true") {
                    throw new IllegalStateException("No pending workflow task on NODE_PATH")
                }
                tasks.each { task -> workflowService.assignAndCompleteTask(task.id, task.provider, "reject", null, rootUser) }
                return tasks.size()
            }
        })
log.info("Rejected {} workflow task(s) on NODE_PATH", rejected)
