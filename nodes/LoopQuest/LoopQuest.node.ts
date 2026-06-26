import type {
  IExecuteFunctions,
  INodeExecutionData,
  INodeType,
  INodeTypeDescription,
  NodeConnectionType,
} from "n8n-workflow";

export class LoopQuest implements INodeType {
  description: INodeTypeDescription = {
    displayName: "LoopQuest",
    name: "loopQuest",
    icon: "file:loopquest.svg",
    group: ["transform"],
    version: 1,
    subtitle: '={{$parameter["operation"]}}',
    description: "Submit AI output for human-in-the-loop review",
    defaults: { name: "LoopQuest" },
    inputs: ["main"] as NodeConnectionType[],
    outputs: ["main"] as NodeConnectionType[],
    credentials: [{ name: "loopQuestApi", required: true }],
    properties: [
      {
        displayName: "Operation",
        name: "operation",
        type: "options",
        noDataExpression: true,
        options: [
          { name: "Create Review Task", value: "create", action: "Create a review task" },
          { name: "Get Task Status", value: "get", action: "Get a task status" },
        ],
        default: "create",
      },
      // Create
      {
        displayName: "Content",
        name: "content",
        type: "string",
        typeOptions: { rows: 3 },
        default: "",
        description: "The AI output to review",
        displayOptions: { show: { operation: ["create"] } },
      },
      {
        displayName: "Module",
        name: "module",
        type: "options",
        options: [
          { name: "Swiper", value: "swiper" },
          { name: "Detective", value: "detective" },
          { name: "Decoy", value: "decoy" },
          { name: "Arena", value: "arena" },
        ],
        default: "swiper",
        displayOptions: { show: { operation: ["create"] } },
      },
      {
        displayName: "Additional Fields",
        name: "additionalFields",
        type: "collection",
        placeholder: "Add field",
        default: {},
        displayOptions: { show: { operation: ["create"] } },
        options: [
          { displayName: "Callback URL", name: "callbackUrl", type: "string", default: "", description: "Where LoopQuest POSTs the signed verdict" },
          { displayName: "External ID", name: "externalId", type: "string", default: "", description: "Echoed back in the verdict webhook" },
          { displayName: "Idempotency Key", name: "idempotencyKey", type: "string", default: "", description: "Reuse to dedupe retried submissions" },
          { displayName: "Reviewers Required", name: "reviewsRequired", type: "number", default: 1, description: "How many reviewers must agree" },
          { displayName: "Source", name: "source", type: "string", default: "n8n", description: "Originating workflow identifier" },
          { displayName: "Title", name: "title", type: "string", default: "", description: "Short title shown on the review card" },
        ],
      },
      // Get
      {
        displayName: "Task ID",
        name: "taskId",
        type: "string",
        default: "",
        required: true,
        displayOptions: { show: { operation: ["get"] } },
      },
    ],
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const items = this.getInputData();
    const out: INodeExecutionData[] = [];
    const creds = await this.getCredentials("loopQuestApi");
    const base = String(creds.baseUrl || "https://loopquest.tomphillips.uk").replace(/\/+$/, "");

    for (let i = 0; i < items.length; i++) {
      const operation = this.getNodeParameter("operation", i) as string;

      if (operation === "create") {
        const content = this.getNodeParameter("content", i, "") as string;
        const extra = this.getNodeParameter("additionalFields", i, {}) as Record<string, unknown>;
        const body: Record<string, unknown> = {
          module: this.getNodeParameter("module", i),
          payload: { content },
          card: { title: (extra.title as string) || "Review", body: content },
        };
        if (extra.source) body.source = extra.source;
        if (extra.externalId) body.external_id = extra.externalId;
        if (extra.callbackUrl) body.callback_url = extra.callbackUrl;
        if (extra.reviewsRequired) body.reviews_required = extra.reviewsRequired;

        const headers: Record<string, string> = {};
        if (extra.idempotencyKey) headers["idempotency-key"] = String(extra.idempotencyKey);

        const res = await this.helpers.httpRequestWithAuthentication.call(this, "loopQuestApi", {
          method: "POST",
          url: `${base}/api/v1/tasks`,
          headers,
          body,
          json: true,
        });
        out.push({ json: res, pairedItem: { item: i } });
      } else {
        const taskId = this.getNodeParameter("taskId", i) as string;
        const res = await this.helpers.httpRequestWithAuthentication.call(this, "loopQuestApi", {
          method: "GET",
          url: `${base}/api/v1/tasks/${encodeURIComponent(taskId)}`,
          json: true,
        });
        out.push({ json: res, pairedItem: { item: i } });
      }
    }

    return [out];
  }
}
