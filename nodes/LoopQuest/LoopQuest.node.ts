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
        displayName: "Module",
        name: "module",
        type: "options",
        description: "Which review game the task appears in — pick the one that matches the decision",
        options: [
          { name: "Detective", value: "detective", description: "Find the error in long text" },
          { name: "Fixer", value: "fixer", description: "Confirm or correct fields" },
          { name: "Grounding", value: "grounding", description: "Check a claim against its source" },
          { name: "Redact", value: "redact", description: "Mask sensitive data (PII / secrets)" },
          { name: "Sorter", value: "sorter", description: "Classify into a bucket" },
          { name: "Swiper", value: "swiper", description: "Approve or flag" },
          { name: "Versus", value: "versus", description: "Pick the better of two answers" },
        ],
        default: "swiper",
        displayOptions: { show: { operation: ["create"] } },
      },
      {
        displayName: "Content",
        name: "content",
        type: "string",
        typeOptions: { rows: 3 },
        default: "",
        description: "The AI output to review. Used for Swiper, Detective and Redact (and as the claim for Grounding if Claim is empty).",
        displayOptions: { show: { operation: ["create"] } },
      },
      {
        displayName: "Claim",
        name: "claim",
        type: "string",
        typeOptions: { rows: 2 },
        default: "",
        description: "Grounding only — the claim/answer to verify against the source",
        displayOptions: { show: { operation: ["create"], module: ["grounding"] } },
      },
      {
        displayName: "Source Text",
        name: "sourceText",
        type: "string",
        typeOptions: { rows: 4 },
        default: "",
        description: "Grounding only — the source/context the claim should be supported by",
        displayOptions: { show: { operation: ["create"], module: ["grounding"] } },
      },
      {
        displayName: "Buckets",
        name: "choices",
        type: "string",
        default: "",
        placeholder: "Billing, Technical, Account, Spam",
        description: "Sorter only — comma-separated list of categories",
        displayOptions: { show: { operation: ["create"], module: ["sorter"] } },
      },
      {
        displayName: "Mode",
        name: "mode",
        type: "options",
        options: [
          { name: "Gate", value: "gate", description: "Block until a human approves" },
          { name: "Monitor", value: "monitor", description: "Review in the background (non-blocking)" },
        ],
        default: "monitor",
        description: "Gate pauses your flow until a verdict; Monitor reviews without blocking",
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
          { displayName: "On Timeout", name: "onTimeout", type: "options", options: [{ name: "Approve", value: "approve" }, { name: "Escalate", value: "escalate", description: "Fail-closed (default)" }, { name: "Reject", value: "reject" }], default: "escalate", description: "Gate only — what to do if the timeout passes with no verdict" },
          { displayName: "Payload JSON (Advanced)", name: "payloadJson", type: "json", default: "", description: "Raw JSON payload. Overrides the fields above. Use for Versus ({prompt,a:{text},b:{text}}) or Fixer ({fields:[{label,value}]})." },
          { displayName: "Reviewers Required", name: "reviewsRequired", type: "number", default: 1, description: "How many reviewers must agree (1-5)" },
          { displayName: "Source", name: "source", type: "string", default: "n8n", description: "A label for the originating workflow, shown as a coloured tag" },
          { displayName: "Timeout (Seconds)", name: "timeoutSeconds", type: "number", default: 0, description: "Gate only — apply the fail-closed default if no human decides within this many seconds (30–2592000)" },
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
        const module = this.getNodeParameter("module", i) as string;
        const content = this.getNodeParameter("content", i, "") as string;
        const extra = this.getNodeParameter("additionalFields", i, {}) as Record<string, unknown>;

        // Shape the payload the way each game expects, unless the advanced
        // payload JSON overrides it.
        let payload: Record<string, unknown>;
        const payloadJson = extra.payloadJson as string | object | undefined;
        if (payloadJson && (typeof payloadJson === "object" || String(payloadJson).trim())) {
          payload = typeof payloadJson === "object" ? (payloadJson as Record<string, unknown>) : JSON.parse(String(payloadJson));
        } else if (module === "grounding") {
          const claim = this.getNodeParameter("claim", i, "") as string;
          const sourceText = this.getNodeParameter("sourceText", i, "") as string;
          payload = { claim: claim || content, source: sourceText };
        } else if (module === "redact" || module === "detective") {
          payload = { body: content };
        } else {
          payload = { content };
        }

        const body: Record<string, unknown> = { module, payload };

        // Card display hints. Sorter's buckets live here (card.choices).
        const card: Record<string, unknown> = {};
        if (extra.title) card.title = extra.title;
        if (content && module === "swiper") card.body = content;
        if (module === "sorter") {
          const choices = this.getNodeParameter("choices", i, "") as string;
          const buckets = choices.split(",").map((s) => s.trim()).filter(Boolean);
          if (buckets.length) card.choices = buckets;
        }
        if (Object.keys(card).length) body.card = card;

        // Gating + routing.
        const mode = this.getNodeParameter("mode", i, "") as string;
        if (mode) body.mode = mode;
        if (extra.timeoutSeconds) body.timeout_seconds = Number(extra.timeoutSeconds);
        if (extra.onTimeout) body.on_timeout = extra.onTimeout;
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
