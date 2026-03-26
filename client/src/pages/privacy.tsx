export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-background text-foreground" data-testid="page-privacy">
      <div className="max-w-3xl mx-auto px-6 py-12 space-y-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-privacy-title">Privacy Policy</h1>
          <p className="text-muted-foreground mt-2">Last updated: March 2026</p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">1. Introduction</h2>
          <p className="text-muted-foreground leading-relaxed">
            Skywalk ("we," "our," or "us") provides satellite-based roof measurement and estimating tools 
            integrated with ServiceM8. This Privacy Policy explains how we collect, use, and protect your 
            information when you use our application.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">2. Information We Collect</h2>
          <p className="text-muted-foreground leading-relaxed">We collect the following types of information:</p>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li><strong>Account Information:</strong> Email address and password when you create an account.</li>
            <li><strong>Job Data:</strong> Property addresses and job identifiers provided through ServiceM8 when you use the Measure Roof feature.</li>
            <li><strong>Measurement Data:</strong> Roof dimensions, pitch data, and material calculations generated from satellite imagery.</li>
            <li><strong>ServiceM8 Access Tokens:</strong> Temporary access tokens provided by ServiceM8 to interact with your account on your behalf. These are used only for the duration of a session and are not stored permanently.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">3. How We Use Your Information</h2>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li>To measure roofs and generate material breakdowns and cost estimates.</li>
            <li>To post measurement reports to your ServiceM8 job diary.</li>
            <li>To create quotes with itemized line items in ServiceM8.</li>
            <li>To generate downloadable PDF reports.</li>
            <li>To track your measurement usage against your subscription tier.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">4. Third-Party Services</h2>
          <p className="text-muted-foreground leading-relaxed">We use the following third-party services:</p>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li><strong>Google Solar API:</strong> To obtain satellite-based roof measurements. Your property address is sent to Google for this purpose. Google's privacy policy applies to their processing of this data.</li>
            <li><strong>ServiceM8:</strong> To access job details and post reports and quotes. Data is exchanged through ServiceM8's API using their OAuth authentication. ServiceM8's privacy policy applies to their platform.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">5. Data Storage & Security</h2>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li>Your data is stored in a secure PostgreSQL database.</li>
            <li>Passwords are hashed and never stored in plain text.</li>
            <li>All connections use HTTPS encryption.</li>
            <li>ServiceM8 access tokens are temporary and session-scoped.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">6. Data Sharing</h2>
          <p className="text-muted-foreground leading-relaxed">
            We do not sell, rent, or share your personal information with third parties for marketing purposes. 
            We only share data with the third-party services listed above as necessary to provide our service.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">7. Data Retention</h2>
          <p className="text-muted-foreground leading-relaxed">
            Measurement data and account information are retained for the duration of your account. 
            You may request deletion of your data by contacting us at the email below.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">8. Your Rights</h2>
          <p className="text-muted-foreground leading-relaxed">You have the right to:</p>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li>Access the personal data we hold about you.</li>
            <li>Request correction of inaccurate data.</li>
            <li>Request deletion of your data.</li>
            <li>Withdraw consent for data processing at any time.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">9. Contact Us</h2>
          <p className="text-muted-foreground leading-relaxed">
            If you have questions about this Privacy Policy or your data, contact us at{" "}
            <a href="mailto:support@skywalk.com" className="text-primary underline" data-testid="link-support-email">
              support@skywalk.com
            </a>.
          </p>
        </section>
      </div>
    </div>
  );
}
