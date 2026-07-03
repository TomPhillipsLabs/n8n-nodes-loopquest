import type {
  IHookFunctions,
  IWebhookFunctions,
  INodeType,
  INodeTypeDescription,
  IWebhookResponseData,
  NodeConnectionType,
} from "n8n-workflow";

/**
 * Receives LoopQuest verdict webhooks. Copy this node's Production webhook URL
 * into the `callback_url` of your Create Review Task node; verdicts then start
 * a workflow here. The payload includes external_id + source for correlation.
 */
export class LoopQuestTrigger implements INodeType {
  description: INodeTypeDescription = {
    displayName: "LoopQuest Trigger",
    name: "loopQuestTrigger",
    icon: "file:loopquest.svg",
    group: ["trigger"],
    version: 1,
    description: "Starts the workflow when a LoopQuest verdict arrives",
    defaults: { name: "LoopQuest Trigger" },
    inputs: [],
    outputs: ["main"] as NodeConnectionType[],
    webhooks: [
      {
        name: "default",
        httpMethod: "POST",
        responseMode: "onReceived",
        path: "loopquest-verdict",
      },
    ],
    properties: [],
  };

  // n8n requires these lifecycle methods on a trigger node that declares
  // `webhooks`, or it can't activate the workflow when toggled on. LoopQuest
  // registration is manual (the user pastes this node's Production URL into
  // their Create Review Task `callback_url`), so there is nothing to
  // auto-register or tear down — the methods are intentional no-ops.
  webhookMethods = {
    default: {
      async checkExists(this: IHookFunctions): Promise<boolean> {
        return true; // the webhook URL is always available; registration is manual
      },
      async create(this: IHookFunctions): Promise<boolean> {
        return true; // user pastes the URL into LoopQuest manually
      },
      async delete(this: IHookFunctions): Promise<boolean> {
        return true; // nothing to deregister automatically
      },
    },
  };

  async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
    const body = this.getBodyData();
    return { workflowData: [this.helpers.returnJsonArray(body)] };
  }
}
