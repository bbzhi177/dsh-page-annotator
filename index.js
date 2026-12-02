/**
 * Host half of the dsh-page-annotator bundle.
 *
 * The whole feature lives in the browser module (`client.js`): the annotator
 * page is read through the existing `workspaceFiles` Remote and its message is
 * sent through the session's existing `conversation` service. This row
 * therefore contributes no Host service, tool, event listener or scheduler,
 * and holds no state of its own.
 */
export function apply() {}
