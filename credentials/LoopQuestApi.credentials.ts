import type { IAuthenticateGeneric, ICredentialType, INodeProperties } from "n8n-workflow";

export class LoopQuestApi implements ICredentialType {
  name = "loopQuestApi";
  displayName = "LoopQuest API";
  documentationUrl = "https://loopquest.tomphillips.uk/docs";
  properties: INodeProperties[] = [
    {
      displayName: "API Key",
      name: "apiKey",
      type: "string",
      typeOptions: { password: true },
      default: "",
      required: true,
      description: "A LoopQuest workspace API key (or your public ingest secret).",
    },
    {
      displayName: "Base URL",
      name: "baseUrl",
      type: "string",
      default: "https://loopquest.tomphillips.uk",
      description: "Your LoopQuest deployment URL.",
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: "generic",
    properties: {
      headers: { Authorization: "=Bearer {{$credentials.apiKey}}" },
    },
  };
}
