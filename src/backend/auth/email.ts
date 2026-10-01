export interface EmailService {
  sendMagicLink(email: string, magicLinkUrl: string): Promise<void>;
  sendChangeEmailLink(newEmail: string, changeUrl: string): Promise<void>;
}

export class ConsoleEmailService implements EmailService {
  async sendMagicLink(email: string, magicLinkUrl: string): Promise<void> {
    console.log(`\n========================================`);
    console.log(`Magic link for ${email}:`);
    console.log(magicLinkUrl);
    console.log(`========================================\n`);
  }

  async sendChangeEmailLink(newEmail: string, changeUrl: string): Promise<void> {
    console.log(`\n========================================`);
    console.log(`Email change link for ${newEmail}:`);
    console.log(changeUrl);
    console.log(`========================================\n`);
  }
}

export class ScalewayEmailService implements EmailService {
  private readonly apiUrl: string;
  private readonly apiKey: string;
  private readonly projectId: string;
  private readonly from: { email: string; name?: string };

  constructor() {
    const region = Deno.env.get("SCW_REGION")!;
    const baseUrl = Deno.env.get("SCW_API_URL")!;
    this.apiUrl = `${baseUrl}/regions/${region}`;
    this.apiKey = Deno.env.get("SCW_SECRET_KEY")!;
    this.projectId = Deno.env.get("SCW_PROJECT_ID")!;
    this.from = {
      email: Deno.env.get("SCW_FROM_EMAIL")!,
      name: Deno.env.get("SCW_FROM_NAME"),
    };
  }

  async sendMagicLink(email: string, magicLinkUrl: string): Promise<void> {
    const body = {
      from: this.from,
      to: [{ email }],
      project_id: this.projectId,
      subject: "Your Third Timer login link",
      text: `Click this link to log in to Third Timer:\n\n${magicLinkUrl}\n\nThis link expires in 15 minutes and can only be used once.`,
      html: `<p>Click the link below to log in to Third Timer:</p>
<p><a href="${magicLinkUrl}">Log in to Third Timer</a></p>
<p>This link expires in 15 minutes and can only be used once.</p>`,
    };
    await this._send(body);
  }

  async sendChangeEmailLink(newEmail: string, changeUrl: string): Promise<void> {
    const body = {
      from: this.from,
      to: [{ email: newEmail }],
      project_id: this.projectId,
      subject: "Confirm your new Third Timer email address",
      text: `Click this link to confirm your new email address:\n\n${changeUrl}\n\nThis link expires in 15 minutes and can only be used once. If you did not request this change, you can ignore this email.`,
      html: `<p>Click the link below to confirm your new email address for Third Timer:</p>
<p><a href="${changeUrl}">Confirm new email address</a></p>
<p>This link expires in 15 minutes and can only be used once. If you did not request this change, you can ignore this email.</p>`,
    };
    await this._send(body);
  }

  private async _send(body: object): Promise<void> {

    const response = await fetch(`${this.apiUrl}/emails`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Auth-Token": this.apiKey,
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      console.warn("Scaleway Transactional Email returned error", errorData);
      throw new Error(`Failed to send magic link email: HTTP ${response.status}`);
    }
  }
}

const scalewayConfigured = Deno.env.get("SCW_SECRET_KEY") && Deno.env.get("SCW_PROJECT_ID");
export const emailService: EmailService = scalewayConfigured
  ? new ScalewayEmailService()
  : new ConsoleEmailService();
export const emailDeliveryConfigured = Boolean(scalewayConfigured);
