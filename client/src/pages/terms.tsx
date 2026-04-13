import { Link } from "wouter";
import { Satellite, ArrowLeft, AlertTriangle } from "lucide-react";

export default function TermsOfService() {
  return (
    <div className="min-h-screen bg-background text-foreground" data-testid="page-terms">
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
            These terms of service are a template and do not constitute legal advice. Consult a qualified attorney to ensure compliance with applicable laws.
          </p>
        </div>

        <div>
          <h1 className="text-3xl font-bold tracking-tight" data-testid="text-terms-title">Terms of Service</h1>
          <p className="text-muted-foreground mt-2">Last updated: April 2026</p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">1. Acceptance of Terms</h2>
          <p className="text-muted-foreground leading-relaxed">
            By accessing or using Skywalk ("the Service"), operated by Contractor Connect LLC ("we," "our," or "us"), you agree to be bound by these Terms of Service. If you do not agree to these terms, you may not use the Service.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">2. Service Description</h2>
          <p className="text-muted-foreground leading-relaxed">
            Skywalk is a satellite-based roof measurement software-as-a-service (SaaS) platform. The Service uses Google Solar API data to generate roof measurements, material estimates, and reports. Skywalk also functions as a ServiceM8 add-on, allowing roofing professionals to integrate measurement data directly into their ServiceM8 workflow.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">3. Account Registration</h2>
          <p className="text-muted-foreground leading-relaxed">
            To use certain features of the Service, you must create an account. You must be at least 18 years of age to register. You are responsible for maintaining the confidentiality of your account credentials and for all activities that occur under your account. You agree to provide accurate and complete information during registration and to keep your account information up to date.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">4. Acceptable Use</h2>
          <p className="text-muted-foreground leading-relaxed">You agree not to:</p>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li>Use the Service for any unlawful purpose or in violation of any applicable laws.</li>
            <li>Attempt to reverse engineer, decompile, or disassemble any part of the Service.</li>
            <li>Interfere with or disrupt the integrity or performance of the Service.</li>
            <li>Access the Service through automated means (bots, scrapers, etc.) without our prior written consent.</li>
            <li>Resell, redistribute, or sublicense access to the Service without authorization.</li>
            <li>Use the Service to generate fraudulent estimates or misrepresent measurement data.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">5. Disclaimer — Not Professional Roofing Advice</h2>
          <p className="text-muted-foreground leading-relaxed">
            Skywalk provides satellite-derived roof measurements and material estimates for informational purposes only. The Service does not provide professional roofing, construction, engineering, or architectural advice. Measurements are based on satellite imagery and algorithmic calculations, which may not reflect actual on-site conditions. You should always verify measurements on-site before ordering materials or beginning work. Contractor Connect LLC is not responsible for any decisions or actions taken based on the data provided by Skywalk.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">6. User Data Ownership</h2>
          <p className="text-muted-foreground leading-relaxed">
            You retain ownership of all data you input into the Service, including property addresses, job information, and any content you create. We claim no ownership over your data. By using the Service, you grant us a limited license to process, store, and transmit your data solely for the purpose of providing the Service to you.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">7. Payments</h2>
          <p className="text-muted-foreground leading-relaxed">
            Payments for the Service are processed by Stripe. By subscribing to a paid plan or making a one-time purchase, you agree to Stripe's terms of service in addition to these terms.
          </p>
          <ul className="list-disc pl-6 text-muted-foreground space-y-2">
            <li><strong>Subscription Plans:</strong> Paid subscription plans are billed on a recurring basis (monthly or annually, depending on the plan selected). Subscriptions include a set number of measurement credits per billing period.</li>
            <li><strong>Pay-Per-Pull:</strong> Individual roof measurements may be purchased on a one-time, pay-per-pull basis without a subscription.</li>
            <li><strong>Refunds:</strong> Subscription fees are generally non-refundable. If you believe you are entitled to a refund, contact us at the email below.</li>
            <li><strong>Price Changes:</strong> We reserve the right to change pricing at any time. Active subscribers will be given at least 15 days' notice before any price increase takes effect on their account.</li>
          </ul>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">8. Service Availability</h2>
          <p className="text-muted-foreground leading-relaxed">
            We strive to keep Skywalk available at all times, but we do not guarantee uninterrupted or error-free access. The Service may be temporarily unavailable due to maintenance, updates, or factors beyond our control (including third-party API outages from Google or ServiceM8). We are not liable for any loss or damage arising from service interruptions.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">9. Limitation of Liability</h2>
          <p className="text-muted-foreground leading-relaxed">
            To the maximum extent permitted by applicable law, Contractor Connect LLC and its officers, employees, and agents shall not be liable for any indirect, incidental, special, consequential, or punitive damages arising out of or related to your use of the Service. Our total aggregate liability for any claims arising under these terms shall not exceed the total fees you have paid to us in the 12 months preceding the claim.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">10. Intellectual Property</h2>
          <p className="text-muted-foreground leading-relaxed">
            The Service, including its design, code, features, branding, and documentation, is the intellectual property of Contractor Connect LLC. You may not copy, modify, distribute, or create derivative works based on the Service without our prior written consent. All trademarks, logos, and service marks displayed on the Service are the property of their respective owners.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">11. Termination</h2>
          <p className="text-muted-foreground leading-relaxed">
            We may suspend or terminate your access to the Service at any time, with or without cause, and with or without notice. You may cancel your account at any time by contacting us. Upon termination, your right to use the Service ceases immediately. We may retain your data for a reasonable period to comply with legal obligations, resolve disputes, or enforce our agreements.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">12. Changes to These Terms</h2>
          <p className="text-muted-foreground leading-relaxed">
            We may update these Terms of Service from time to time. If we make material changes, we will provide at least 15 days' notice by posting the updated terms on this page. Your continued use of the Service after the effective date of the revised terms constitutes your acceptance of the changes.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">13. Governing Law</h2>
          <p className="text-muted-foreground leading-relaxed">
            These Terms of Service are governed by and construed in accordance with the laws of the State of Missouri, without regard to its conflict of law principles. Any disputes arising from these terms shall be resolved in the courts located in the State of Missouri.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-semibold">14. Contact Us</h2>
          <p className="text-muted-foreground leading-relaxed">
            If you have questions about these Terms of Service, contact us at{" "}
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
            <Link href="/privacy" className="hover:text-foreground transition-colors" data-testid="link-footer-privacy">Privacy Policy</Link>
            <span>·</span>
            <Link href="/terms" className="text-foreground font-medium" data-testid="link-footer-terms">Terms of Service</Link>
            <span>·</span>
            <Link href="/" className="hover:text-foreground transition-colors" data-testid="link-footer-home">Home</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
