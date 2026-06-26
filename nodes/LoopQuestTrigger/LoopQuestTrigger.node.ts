import type {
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

  async webhook(this: IWebhookFunctions): Promise<IWebhookResponseData> {
    const body = this.getBodyData();
    return { workflowData: [this.helpers.returnJsonArray(body)] };
  }
}
