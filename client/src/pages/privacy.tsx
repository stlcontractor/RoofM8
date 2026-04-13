import { Link } from "wouter";
import { Satellite, ArrowLeft, AlertTriangle } from "lucide-react";

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-background text-foreground" data-testid="page-privacy">
      <header className="border-b border-border px-6 py-4">
        <div className="max-w-3xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-blue-700 flex items-center justify-center">
              <Satellite className="w-4 h-4 text-white" />
            </div>
            <span className="font-bold text-foreground">Skywalk</span>
          </div>
          <Link href="/" className="text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1" data-testid="link-back-home">
            <ArrowLeft className="w-4 h-4" />
            Back to home
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-6 py-12 space-y-8">
        <div className="rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-700 p-4 flex items-start gap-3" data-testid="banner-disclaimer">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800 dark:text-amber-300">
            This privacy policy is a template and does not constitute legal advice. Consult a qualified attorney to ensure compliance with applicable laws.
          </p>
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-privacy-title">Privacy Policy</h1>
          <p className="text-muted-foreground mt-2">Last updated: April 2026</p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">1. Introduction</h2>
          <p className="text-muted-foreground leading-relaxed">
            Skywalk is operated by Contractor Connect LLC, a limited liability company organized under the laws of the State of Missouri ("we," "our," or "us"). Skywalk provides satellite-based roof measurement and estimating tools integrated with ServiceM8. This Privacy Policy explains how we collect, use, and protect your information when you use our application.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">2. Information We Collect</h2>
          <p className="text-muted-foreground leading-relaxed">We collect the following types of information:</p>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li><strong>Account Information:</strong> Email address and password when you create an account.</li>
            <li><strong>Job Data:</strong> Property addresses and job identifiers provided through ServiceM8 when you use the Measure Roof feature.</li>
            <li><strong>Measurement Data:</strong> Roof dimensions, pitch data, and material calculations generated from satellite imagery.</li>
            <li><strong>Payment Information:</strong> Payment details are collected and processed by Stripe. We do not store your full credit card number or bank account details on our servers.</li>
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
            <li>To process payments and manage your subscription.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">4. Third-Party Services</h2>
          <p className="text-muted-foreground leading-relaxed">We use the following third-party services to operate Skywalk:</p>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li><strong>Google Solar API:</strong> To obtain satellite-based roof measurements. Your property address is sent to Google for this purpose. Google's privacy policy applies to their processing of this data.</li>
            <li><strong>ServiceM8:</strong> To access job details and post reports and quotes. Data is exchanged through ServiceM8's API using their OAuth authentication. ServiceM8's privacy policy applies to their platform.</li>
            <li><strong>Stripe:</strong> To process subscription payments and one-time purchases. When you make a payment, your payment information is sent directly to Stripe. We do not store your full payment details. Stripe's privacy policy governs their handling of your payment data.</li>
            <li><strong>PostgreSQL on Replit:</strong> Your account data, measurement results, and usage records are stored in a PostgreSQL database hosted on Replit's infrastructure. Replit's privacy policy applies to the hosting of this data.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">5. Cookies</h2>
          <p className="text-muted-foreground leading-relaxed">
            Skywalk uses essential cookies and local storage to maintain your session, remember your login state, and store your theme preference. We do not use third-party tracking cookies or advertising cookies. Stripe may set cookies as part of its fraud prevention measures during payment processing.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">6. Data Storage & Security</h2>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li>Your data is stored in a secure PostgreSQL database hosted on Replit.</li>
            <li>Passwords are hashed and never stored in plain text.</li>
            <li>All connections use HTTPS encryption.</li>
            <li>ServiceM8 access tokens are temporary and session-scoped.</li>
            <li>Payment processing is handled entirely by Stripe using industry-standard security (PCI DSS compliant).</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">7. Data Sharing</h2>
          <p className="text-muted-foreground leading-relaxed">
            We do not sell, rent, or share your personal information with third parties for marketing purposes. We only share data with the third-party services listed above as necessary to provide our service.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">8. Data Retention</h2>
          <p className="text-muted-foreground leading-relaxed">
            Measurement data and account information are retained for the duration of your account. You may request deletion of your data by contacting us at the email below.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">9. Children and Minors</h2>
          <p className="text-muted-foreground leading-relaxed">
            Skywalk is intended for use by individuals who are at least 18 years of age. We do not knowingly collect personal information from anyone under the age of 18. If we become aware that we have collected data from a person under 18, we will take steps to delete that information promptly.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">10. Your Rights</h2>
          <p className="text-muted-foreground leading-relaxed">You have the right to:</p>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li>Access the personal data we hold about you.</li>
            <li>Request correction of inaccurate data.</li>
            <li>Request deletion of your data.</li>
            <li>Withdraw consent for data processing at any time.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">11. Changes to This Policy</h2>
          <p className="text-muted-foreground leading-relaxed">
            We may update this Privacy Policy from time to time. If we make material changes, we will provide at least 30 days' notice by posting the updated policy on this page and, where possible, notifying you by email. Your continued use of Skywalk after the effective date of the revised policy constitutes your acceptance of the changes.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">12. Governing Law</h2>
          <p className="text-muted-foreground leading-relaxed">
            This Privacy Policy is governed by and construed in accordance with the laws of the State of Missouri, without regard to its conflict of law principles.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">13. Contact Us</h2>
          <p className="text-muted-foreground leading-relaxed">
            If you have questions about this Privacy Policy or your data, contact us at{" "}
            <a href="mailto:stlcontractorconnect@icloud.com" className="text-primary underline" data-testid="link-support-email">
              stlcontractorconnect@icloud.com
            </a>.
          </p>
          <p className="text-muted-foreground leading-relaxed text-sm">
            Contractor Connect LLC<br />
            Missouri, United States
          </p>
        </section>
      </div>

      <footer className="border-t border-border px-6 py-6">
        <div className="max-w-3xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">&copy; {new Date().getFullYear()} Contractor Connect LLC. All rights reserved.</p>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <Link href="/privacy" className="text-foreground font-medium" data-testid="link-footer-privacy">Privacy Policy</Link>
            <span>·</span>
            <Link href="/terms" className="hover:text-foreground transition-colors" data-testid="link-footer-terms">Terms of Service</Link>
            <span>·</span>
            <Link href="/" className="hover:text-foreground transition-colors" data-testid="link-footer-home">Home</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
