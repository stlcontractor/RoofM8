import { EventEmitter } from "events";

interface ServiceM8User {
  id: string;
  name: string;
  email: string;
  accessToken: string;
}

interface ServiceM8Job {
  id: string;
  address: string;
  jobName: string;
  status: string;
}

const SERVICEM8_AUTH_URL = "https://oauth.servicem8.com/oauth/authorize";
const SERVICEM8_TOKEN_URL = "https://oauth.servicem8.com/oauth/token";
const SERVICEM8_API_BASE = "https://api.servicem8.com/api_1.0";

export class ServiceM8Client extends EventEmitter {
  private appId: string;
  private appSecret: string;
  private redirectUri: string;

  constructor() {
    super();
    this.appId = process.env.SERVICEM8_APP_ID || "";
    this.appSecret = process.env.SERVICEM8_APP_SECRET || "";
    this.redirectUri = process.env.SERVICEM8_OAUTH_REDIRECT_URI || "";

    if (!this.appId || !this.appSecret) {
      throw new Error("ServiceM8 credentials not configured");
    }
  }

  getAuthorizationUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.appId,
      redirect_uri: this.redirectUri,
      response_type: "code",
      scope: "read write",
      state,
    });
    return `${SERVICEM8_AUTH_URL}?${params.toString()}`;
  }

  async exchangeCodeForToken(code: string): Promise<{
    accessToken: string;
    refreshToken?: string;
    expiresIn?: number;
  }> {
    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: this.appId,
      client_secret: this.appSecret,
      redirect_uri: this.redirectUri,
    });

    const response = await fetch(SERVICEM8_TOKEN_URL, {
      method: "POST",
      body,
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to exchange code for token: ${response.statusText}`);
    }

    const data = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in?: number;
    };

    return {
      accessToken: data.access_token,
      refreshToken: data.refresh_token,
      expiresIn: data.expires_in,
    };
  }

  async getJobs(accessToken: string): Promise<ServiceM8Job[]> {
    const response = await fetch(`${SERVICEM8_API_BASE}/jobs`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch jobs: ${response.statusText}`);
    }

    const data = (await response.json()) as ServiceM8Job[];
    return data;
  }

  async getJobById(jobId: string, accessToken: string): Promise<ServiceM8Job> {
    const response = await fetch(`${SERVICEM8_API_BASE}/jobs/${jobId}`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch job: ${response.statusText}`);
    }

    return (await response.json()) as ServiceM8Job;
  }

  async checkSubscription(accessToken: string): Promise<boolean> {
    // ServiceM8 handles addon access via the Marketplace.
    // OAuth completion confirms the user is authorized.
    return true; 
  }
}

export const servicem8Client = new ServiceM8Client();
