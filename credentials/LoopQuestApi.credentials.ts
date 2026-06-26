import type {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from "n8n-workflow";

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

  // n8n calls this to validate the credential: GET /api/v1/me returns the
  // workspace for a valid key (200) or 401 otherwise.
  test: ICredentialTestRequest = {
    request: {
      baseURL: "={{$credentials.baseUrl}}",
      url: "/api/v1/me",
    },
  };
}
