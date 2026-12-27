import { useState, useEffect } from "react";
import { MotionConfig } from "motion/react";
import { syncLandingTheme, useTheme } from "@/contexts/ThemeContext";
import { V2Header } from "@/components/landing/V2Header";
import { v2HeroGlow } from "@/components/landing/v2Ui";
import { Footer } from "@/components/landing/Footer";

export default function Privacy() {
  const { effectiveTheme } = useTheme();
  const isDark = effectiveTheme === "dark";
  const [activeSection, setActiveSection] = useState("section-1");

  useEffect(() => {
    window.scrollTo(0, 0);
    syncLandingTheme();
  }, []);


  const toc = [
    { id: "section-1", title: "1. Personal Information We Collect" },
    { id: "section-2", title: "2. Tracking Technologies & Cookies" },
    { id: "section-3", title: "3. How We Use Personal Information" },
    { id: "section-4", title: "4. How We Share Personal Information" },
    { id: "section-5", title: "5. User Content & AI Safeguards" },
    { id: "section-6", title: "6. Data Retention" },
    { id: "section-7", title: "7. Security Safeguards" },
    { id: "section-8", title: "8. International Data Transfers" },
    { id: "section-9", title: "9. Your Rights & Choices" },
    { id: "section-10", title: "10. U.S. State Privacy Rights" },
    { id: "section-11", title: "11. Notice to European & UK Users" },
    { id: "section-12", title: "12. Children's Privacy" },
    { id: "section-13", title: "13. Changes to this Policy" },
    { id: "section-14", title: "14. Contact & Inquiries" },
  ];

  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY + 180;
      for (const item of toc) {
        const el = document.getElementById(item.id);
        if (el) {
          const top = el.offsetTop;
          const height = el.offsetHeight;
          if (scrollPos >= top && scrollPos < top + height) {
            setActiveSection(item.id);
            break;
          }
        }
      }
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      const yOffset = -90;
      const y = el.getBoundingClientRect().top + window.pageYOffset + yOffset;
      window.scrollTo({ top: y, behavior: "smooth" });
      setActiveSection(id);
    }
  };

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`min-h-screen w-full overflow-x-clip font-sans selection:bg-[#FF6B35]/20 flex flex-col ${
          isDark ? "bg-[#0C0B0A] text-[#FAF8F5]" : "bg-white text-[#12100E]"
        }`}
        style={{ colorScheme: isDark ? "dark" : "light" }}
      >
        <V2Header />
        <div className="w-full" style={v2HeroGlow(isDark, isDark ? 0.14 : 0.10)}>

        <main className="flex-1 max-w-6xl mx-auto px-6 py-16 sm:py-24 w-full">
          {/* Header */}
          <div className="max-w-3xl mb-12 pb-8 border-b border-[#EAE4DC] dark:border-[#2A2521]">
            <h1 className="text-3xl sm:text-5xl font-semibold tracking-tight text-[#12100E] dark:text-[#FAF8F5]">
              Privacy Policy
            </h1>
            <p className="text-sm text-[#5D544C] dark:text-[#A8A097] mt-2">
              Last revised: December 28, 2026
            </p>
            <div className="mt-6 space-y-4 text-[15px] leading-relaxed text-[#463F39] dark:text-[#CFC6BC]">
              <p>
                We built Kriri to give teams a focused, real-time environment for planning and shipping software. Protecting your team&rsquo;s privacy and operational data is central to that mission. This policy details the information we collect, the lawful grounds we rely on, and how you maintain complete ownership of your workspace data. <strong className="text-[#12100E] dark:text-[#FAF8F5] font-semibold">By accessing or using Kriri, you acknowledge these practices and agree to our processing of information as described below.</strong>
              </p>
              <p>
                Your workspace use is governed alongside our{" "}
                <a href="/terms" className="text-[#12100E] dark:text-[#FAF8F5] underline underline-offset-4 hover:text-[#1E1A17] dark:text-[#EFEAE4]">
                  Terms of Service
                </a>
                . For any privacy requests, questions, or accessible alternative formats, please reach out to us directly at{" "}
                <a href="mailto:privacy@kriri.app" className="text-[#12100E] dark:text-[#FAF8F5] underline underline-offset-4 hover:text-[#1E1A17] dark:text-[#EFEAE4]">
                  privacy@kriri.app
                </a>
                .
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Sticky Table of Contents */}
            <aside className="hidden lg:block lg:col-span-4">
              <div className="sticky top-28 space-y-3">
                <span className="text-xs font-sans uppercase tracking-wider text-[#5D544C] dark:text-[#A8A097] font-medium block">
                  Table of Contents
                </span>
                <nav className="space-y-1 font-sans">
                  {toc.map((item) => (
                    <button
                      key={item.id}
                      onClick={() => scrollToSection(item.id)}
                      className={`block w-full text-left py-1 pl-3 border-l-2 text-[13px] font-sans transition-colors ${
                        activeSection === item.id
                          ? "border-[#FF6B35] text-[#B8390B] dark:text-[#FF8A5C] font-semibold"
                          : "border-transparent text-[#5D544C] dark:text-[#A8A097] hover:text-[#12100E] dark:hover:text-[#FAF8F5]"
                      }`}
                    >
                      {item.title}
                    </button>
                  ))}
                </nav>
              </div>
            </aside>

            {/* Document Body */}
            <div className="lg:col-span-8 space-y-12 text-[15px] leading-relaxed text-[#463F39] dark:text-[#CFC6BC]">
              {/* Section 1 */}
              <section id="section-1" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  1. Personal Information We Collect
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    We collect personal information in three primary ways: information you provide directly, information collected automatically through your use of the Service, and information obtained from third-party integrations.
                  </p>
                  <div>
                    <h3 className="text-base font-medium text-[#1E1A17] dark:text-[#EFEAE4] mt-2 mb-1.5">
                      1.1 Information You Provide Directly
                    </h3>
                    <ul className="list-disc list-outside pl-5 space-y-2">
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Account & Profile Data:</strong> First and last name, email address, authentication credentials (managed securely via Clerk), avatar or profile picture, job title, and organization name.
                      </li>
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Workspace Content:</strong> Projects, boards, lists, Kanban cards, task titles, descriptions, due dates, milestones, labels, priority tags, comments, attachments, and team assignments that you create, edit, or upload within Kriri workspaces.
                      </li>
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Communications Data:</strong> Inquiries, feedback, bug submissions, and support requests submitted when you contact customer support or email our team.
                      </li>
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Billing & Transactional Data (Future Paid Tiers):</strong> Kriri is currently free during preview and does not collect payment card details. If paid tiers are introduced in the future, payment processing will be handled directly by a third-party payment processor and updated terms will be published before any charge.
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-base font-medium text-[#1E1A17] dark:text-[#EFEAE4] mt-3 mb-1.5">
                      1.2 Information Collected Automatically
                    </h3>
                    <ul className="list-disc list-outside pl-5 space-y-2">
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Device & Technical Data:</strong> IP address, operating system type and version, browser type, hardware architecture, screen resolution, device identifiers, and network connection characteristics.
                      </li>
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Usage & Telemetry Data:</strong> Views accessed within the Platform, features utilized, interactions with Kanban boards, session durations, referring URLs, performance logs, and error diagnostic metrics collected via our telemetry service (<strong className="text-[#1E1A17] dark:text-[#EFEAE4]">PostHog</strong>).
                      </li>
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Real-Time WebSocket & Presence Logs:</strong> Timestamps, socket connection identifiers, and activity presence markers used to synchronize collaborative edits in real time across active workspace participants.
                      </li>
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Cookies & Local Storage:</strong> Essential session cookies and local storage tokens required for user authentication, security verification, and workspace state persistence.
                      </li>
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-base font-medium text-[#1E1A17] dark:text-[#EFEAE4] mt-3 mb-1.5">
                      1.3 Information from Third-Party Sources
                    </h3>
                    <ul className="list-disc list-outside pl-5 space-y-2">
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Authentication Providers (Clerk & SSO):</strong> When you sign up or log in using an external identity provider (such as Google or GitHub SSO via Clerk), we receive your verified email address, public profile name, and avatar as permitted by your third-party account permissions.
                      </li>
                      <li>
                        <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Collaborator Invitations:</strong> When a workspace administrator or teammate invites you to join a Kriri workspace, we receive your email address from that teammate.
                      </li>
                    </ul>
                  </div>
                </div>
              </section>

              {/* Section 2 */}
              <section id="section-2" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  2. Tracking Technologies & Cookies
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    We use cookies, web beacons, and browser local storage mechanisms to power the Platform:
                  </p>
                  <ol className="list-decimal list-outside pl-5 space-y-2">
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Strictly Necessary Cookies:</strong> Essential for authenticating users, maintaining active login sessions (via Clerk), preventing Cross-Site Request Forgery (CSRF), and securing accounts. You cannot disable these without disabling access to the Service.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Functional & Preference Cookies:</strong> Remember your workspace preferences, such as sidebar state, active project view (Kanban vs. List), and display theme.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Analytics & Diagnostic Telemetry:</strong> Operated via PostHog in cookieless, memory-only mode (<code className="text-[#463F39] dark:text-[#CFC6BC]">persistence: "memory"</code>, no session recording, no autocapture) to measure aggregate feature usage and performance without storing persistent analytics cookies in your browser.
                    </li>
                  </ol>
                  <p>
                    We do <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">not</strong> use third-party advertising cookies or monetize user tracking data for cross-context behavioral advertising.
                  </p>
                </div>
              </section>

              {/* Section 3 */}
              <section id="section-3" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  3. How We Use Personal Information
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    We process personal information strictly for legitimate business and operational purposes:
                  </p>
                  <ul className="list-disc list-outside pl-5 space-y-1.5">
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Service Delivery & Real-Time Sync:</strong> Provisioning user accounts, authenticating sessions, loading projects, and broadcasting real-time task and comment updates across workspace members via WebSockets.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Account Administration & Support:</strong> Managing workspace permissions, sending onboarding confirmations, verifying team invitations, and responding to technical assistance requests.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Platform Security & Fraud Prevention:</strong> Detecting unauthorized access, mitigating brute-force attacks, verifying webhooks via Svix, and enforcing our Terms of Service.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Telemetry & Optimization:</strong> Analyzing usage trends and diagnostic crash logs to improve rendering speeds, UI responsiveness, and overall platform uptime.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Legal Compliance:</strong> Complying with applicable statutory obligations, tax rules, and lawful regulatory requests.
                    </li>
                  </ul>
                </div>
              </section>

              {/* Section 4 */}
              <section id="section-4" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  4. How We Share Personal Information
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    Kriri does not sell, rent, or monetize your personal information. We share personal information only with the following trusted categories of recipients:
                  </p>
                  <ul className="list-disc list-outside pl-5 space-y-2">
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Authentication & Identity Providers:</strong> We utilize <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Clerk</strong> (United States and other cloud regions, with optional Google or GitHub OAuth) to provide user authentication, identity verification, and SSO token handling.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Analytics Provider:</strong> We use <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">PostHog</strong> (<code className="text-[#463F39] dark:text-[#CFC6BC]">us.i.posthog.com</code>, United States) for cookieless, memory-only product analytics under contractual privacy and data protection terms. We do not use a separate third-party error tracker or advertising trackers.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Cloud Infrastructure, Database & Storage:</strong> We host the frontend and DNS on <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Cloudflare Pages/DNS</strong> (global CDN edge), uploaded workspace logos and project files on <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Cloudflare R2</strong> (Asia-Pacific), the backend API and real-time WebSocket server on <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Render</strong> (Singapore), and relational data on <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Neon</strong> managed PostgreSQL (AWS <code className="text-[#463F39] dark:text-[#CFC6BC]">ap-southeast-1</code>, Singapore). Webhook signatures are verified using <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Svix</strong>.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Email & Support Communications:</strong> Transactional emails are routed via <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Resend</strong> (Japan, <code className="text-[#463F39] dark:text-[#CFC6BC]">ap-northeast-1</code>), and support email correspondence is hosted on <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Zoho Mail</strong> (India data center).
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Optional AI Processing (OpenRouter — Bring Your Own Key):</strong> When a workspace administrator adds their own OpenRouter API key (encrypted at rest using AES-256-GCM in Neon) and a user invokes AI features, relevant prompts and authorized workspace context are routed through <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">OpenRouter</strong> to the model provider selected by the workspace (United States or other global regions). Workspaces without a configured key do not send data to OpenRouter.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Team Members within Your Workspaces:</strong> Other authenticated members of workspaces you belong to can view your name, avatar, comments, assigned tasks, and collaborative activity within that workspace.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Legal Authorities & Protection:</strong> When we believe in good faith that disclosure is necessary to comply with a valid court order, law, or governmental request, or to protect the safety, rights, or property of Kriri, our users, or the public.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Corporate Transactions:</strong> In the event of an actual or prospective merger, acquisition, financing, reorganization, or sale of company assets, personal information may be disclosed to the acquiring entity subject to standard confidentiality protections.
                    </li>
                  </ul>
                </div>
              </section>

              {/* Section 5 */}
              <section id="section-5" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  5. Customer Content Ownership & AI Safeguards
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">5.1 Customer Ownership.</strong> You and your organization retain full, unencumbered intellectual property ownership over all project boards, tasks, descriptions, comments, and attachments stored in Kriri.
                  </p>
                  <p>
                    <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">5.2 Zero AI Foundation Model Training.</strong> Kriri does <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">not</strong> sell, license, or feed private customer workspace content, tasks, or code snippets into public generative artificial intelligence models for foundation training. Any automated productivity or assistance features within Kriri operate strictly on your authorized context to assist your team.
                  </p>
                </div>
              </section>

              {/* Section 6 */}
              <section id="section-6" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  6. Data Retention
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    We retain your personal information for as long as your account remains active or as needed to provide you with the Service.
                  </p>
                  <p>
                    When you delete a task, project, or workspace, it is promptly removed from live production tables. We retain residual backup logs only for the minimum period required for disaster recovery (typically up to 30 days), compliance with accounting and tax regulations, or resolving legal disputes. Once retention periods expire, personal information is permanently purged or anonymized.
                  </p>
                </div>
              </section>

              {/* Section 7 */}
              <section id="section-7" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  7. Security Safeguards
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    We implement rigorous technical, administrative, and physical safeguards designed to protect personal information from unauthorized access, alteration, disclosure, or destruction. These measures include:
                  </p>
                  <ul className="list-disc list-outside pl-5 space-y-1.5">
                    <li>Full TLS/HTTPS 1.3 encryption for all data in transit across web browsers, APIs, and WebSockets;</li>
                    <li>Industry-standard AES-256 encryption at rest for PostgreSQL database storage;</li>
                    <li>Delegated credential management with salted, cryptographic password hashing through Clerk;</li>
                    <li>Role-based access controls (RBAC) and least-privilege infrastructure permissions.</li>
                  </ul>
                  <p>
                    While we maintain rigorous security protocols, no method of transmission over the Internet or electronic storage system can be guaranteed to be 100% impenetrable.
                  </p>
                </div>
              </section>

              {/* Section 8 */}
              <section id="section-8" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  8. International Data Transfers
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    Kriri is operated from India. Our core application infrastructure—including our backend API, real-time networking services (Render), and primary database (Neon Postgres)—is hosted in Singapore, and workspace asset storage (Cloudflare R2) is located in the Asia-Pacific region. Supporting services operate in other jurisdictions: frontend delivery and DNS (Cloudflare) run on a global edge network; transactional email delivery (Resend) is routed through Japan (ap-northeast-1); product analytics (PostHog) is hosted in the United States; authentication services (Clerk, and optional Google or GitHub OAuth) operate in the United States and other cloud regions; and support correspondence (Zoho Mail) is hosted in India. If a workspace enables optional AI features using its own API key (BYOK via OpenRouter), prompts and relevant content are routed to the model provider selected by the workspace, which may be located in the United States or other regions.
                  </p>
                  <p>
                    If you access the Service from India, the European Economic Area (EEA), the United Kingdom, Switzerland, or other jurisdictions, your information may be transferred to, stored, and processed in Singapore, Japan, the United States, India, and other countries where our infrastructure and service providers operate. Where required by applicable law, we rely on recognized transfer mechanisms—such as the European Commission's Standard Contractual Clauses (SCCs) and the UK International Data Transfer Addendum—incorporated into our service providers' data processing agreements.
                  </p>
                </div>
              </section>

              {/* Section 9 */}
              <section id="section-9" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  9. Your Rights & Choices
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    Regardless of where you reside, Kriri provides you with control over your personal data:
                  </p>
                  <ul className="list-disc list-outside pl-5 space-y-2">
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Access & Update:</strong> You can access, review, and update your profile information, password, and email address at any time via your account settings.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Workspace Data Export:</strong> Workspace owners can request an export of their projects, tasks, and team data in standard structured formats.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Account Deletion:</strong> You can delete your account and associated personal data at any time via your settings or by emailing <a href="mailto:privacy@kriri.app" className="text-[#12100E] dark:text-[#FAF8F5] underline underline-offset-4">privacy@kriri.app</a>.
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Communications Opt-Out:</strong> You may unsubscribe from non-essential promotional communications by following the unsubscribe instructions in any promotional email. (Service-critical notices such as security alerts and billing confirmations cannot be opted out of while your account is active).
                    </li>
                    <li>
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Do Not Track:</strong> Some browsers transmit "Do Not Track" (DNT) signals. Because industry standards for DNT interpretation remain unsettled, our Service does not currently change its practices in response to DNT signals.
                    </li>
                  </ul>
                </div>
              </section>

              {/* Section 10 */}
              <section id="section-10" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  10. State Privacy Rights Notice (United States)
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    This section applies to residents of California, Colorado, Connecticut, Virginia, Texas, Oregon, Utah, Montana, and other U.S. states with comprehensive consumer privacy statutes.
                  </p>
                  <div>
                    <h3 className="text-base font-medium text-[#1E1A17] dark:text-[#EFEAE4] mt-2 mb-1.5">
                      10.1 California Consumer Privacy Act (CCPA / CPRA)
                    </h3>
                    <p>
                      During the preceding 12 months, we have collected the categories of personal information listed in Section 1 (Identifiers, Commercial Information, Internet/Network Activity, Geolocation based on IP, and Professional/Employment Data). We collect this data directly from you and your device to provide our collaborative workspace services.
                    </p>
                    <p className="mt-2">
                      <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">We do NOT "sell" personal information, nor do we "share" personal information for cross-context behavioral advertising.</strong> We do not collect or process "sensitive personal information" for purposes other than providing the core Service.
                    </p>
                  </div>
                  <div>
                    <h3 className="text-base font-medium text-[#1E1A17] dark:text-[#EFEAE4] mt-3 mb-1.5">
                      10.2 Your Statutory Rights
                    </h3>
                    <p>Subject to verification of your identity, you have the right to:</p>
                    <ol className="list-decimal list-outside pl-5 space-y-1.5 mt-1.5">
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Know & Access:</strong> Request confirmation of whether we process your data and obtain a copy of the specific pieces of personal information collected.</li>
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Correct:</strong> Request correction of inaccurate personal information.</li>
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Delete:</strong> Request deletion of personal information collected from you, subject to statutory exceptions.</li>
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Non-Discrimination:</strong> Exercise your privacy rights without being denied services, charged different rates, or provided a degraded level of service quality.</li>
                    </ol>
                    <p className="mt-2">
                      To exercise these rights, submit a request to <a href="mailto:privacy@kriri.app" className="text-[#12100E] dark:text-[#FAF8F5] underline underline-offset-4">privacy@kriri.app</a> with "U.S. Privacy Request" in the subject line.
                    </p>
                  </div>
                </div>
              </section>

              {/* Section 11 */}
              <section id="section-11" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  11. Notice to European & United Kingdom Users (GDPR / UK GDPR)
                </h2>
                <div className="space-y-4 text-[#5D544C] dark:text-[#A8A097]">
                  <div>
                    <h3 className="text-base font-medium text-[#1E1A17] dark:text-[#EFEAE4] mb-1.5">
                      11.1 Data Controller
                    </h3>
                    <p>
                      Kriri acts as the data controller for personal information processed under this Privacy Policy for individuals located in the European Economic Area (EEA), the United Kingdom, Switzerland, and internationally.
                    </p>
                    <p className="mt-1">
                      Contact: <a href="mailto:privacy@kriri.app" className="text-[#12100E] dark:text-[#FAF8F5] underline underline-offset-4">privacy@kriri.app</a>.
                    </p>
                  </div>

                  <div>
                    <h3 className="text-base font-medium text-[#1E1A17] dark:text-[#EFEAE4] mb-2">
                      11.2 Legal Bases for Processing (GDPR Article 6)
                    </h3>
                    <div className="overflow-x-auto border border-[#EAE4DC] dark:border-[#2A2521] rounded-2xl">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-[#18191c] text-[#1E1A17] dark:text-[#EFEAE4] border-b border-[#EAE4DC] dark:border-[#2A2521]">
                          <tr>
                            <th className="p-3 font-medium">Processing Activity</th>
                            <th className="p-3 font-medium">Data Categories</th>
                            <th className="p-3 font-medium">Legal Basis (GDPR Art. 6)</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-[#5D544C] dark:text-[#A8A097]">
                          <tr>
                            <td className="p-3 text-[#1E1A17] dark:text-[#EFEAE4] font-medium">Account provisioning, workspace operations, real-time sync & collaboration</td>
                            <td className="p-3">Contact Data, Profile Data, Workspace Content, Transactional Data</td>
                            <td className="p-3"><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Contractual Necessity</strong> (Art. 6(1)(b)) — required to fulfill our contract with you under our Terms of Service.</td>
                          </tr>
                          <tr>
                            <td className="p-3 text-[#1E1A17] dark:text-[#EFEAE4] font-medium">System security, fraud mitigation & webhook verification</td>
                            <td className="p-3">Device Data, IP Address, Connection Logs</td>
                            <td className="p-3"><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Legitimate Interests</strong> (Art. 6(1)(f)) — our legitimate interest in safeguarding infrastructure, users, and platform integrity.</td>
                          </tr>
                          <tr>
                            <td className="p-3 text-[#1E1A17] dark:text-[#EFEAE4] font-medium">Product analytics, telemetry & platform optimization (PostHog)</td>
                            <td className="p-3">Usage Data, Device Metrics, Diagnostic Logs</td>
                            <td className="p-3"><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Legitimate Interests</strong> (Art. 6(1)(f)) — our legitimate interest in monitoring error rates and improving application speed.</td>
                          </tr>
                          <tr>
                            <td className="p-3 text-[#1E1A17] dark:text-[#EFEAE4] font-medium">Customer support & direct user inquiries</td>
                            <td className="p-3">Communications Data, Contact Data</td>
                            <td className="p-3"><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Contractual Necessity</strong> & <strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Legitimate Interests</strong> — resolving customer issues and maintaining service quality.</td>
                          </tr>
                          <tr>
                            <td className="p-3 text-[#1E1A17] dark:text-[#EFEAE4] font-medium">Legal compliance & dispute resolution</td>
                            <td className="p-3">Billing Records, Legal Inquiries</td>
                            <td className="p-3"><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Compliance with Legal Obligations</strong> (Art. 6(1)(c)).</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  </div>

                  <div>
                    <h3 className="text-base font-medium text-[#1E1A17] dark:text-[#EFEAE4] mb-1.5">
                      11.3 European Data Subject Rights
                    </h3>
                    <p>If you are located in the EEA or UK, you have the following rights under the GDPR:</p>
                    <ul className="list-disc list-outside pl-5 space-y-1 mt-1.5">
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Right of Access (Art. 15):</strong> Obtain confirmation and a copy of your personal data.</li>
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Right to Rectification (Art. 16):</strong> Request correction of inaccurate personal data.</li>
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Right to Erasure (Art. 17):</strong> Request deletion of your personal data where retention is no longer justified.</li>
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Right to Restriction of Processing (Art. 18):</strong> Request temporary freezing of processing under certain legal conditions.</li>
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Right to Data Portability (Art. 20):</strong> Receive your data in a structured, commonly used, machine-readable format.</li>
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Right to Object (Art. 21):</strong> Object to processing based on legitimate interests or direct marketing.</li>
                      <li><strong className="text-[#1E1A17] dark:text-[#EFEAE4]">Right to Withdraw Consent (Art. 7(3)):</strong> Withdraw consent at any time where processing was based on consent.</li>
                    </ul>
                  </div>

                  <div>
                    <h3 className="text-base font-medium text-[#1E1A17] dark:text-[#EFEAE4] mb-1.5">
                      11.4 Right to Lodge a Complaint
                    </h3>
                    <p>
                      You have the right to lodge a complaint with your local data protection supervisory authority. UK residents may contact the Information Commissioner's Office (ICO) at Wycliffe House, Water Lane, Wilmslow, Cheshire, SK9 5AF, Tel: +44 303 123 1113, website: <a href="https://ico.org.uk" target="_blank" rel="noreferrer" className="text-[#12100E] dark:text-[#FAF8F5] underline underline-offset-4">ico.org.uk</a>. EEA residents may contact their national supervisory authority listed by the European Data Protection Board.
                    </p>
                  </div>
                </div>
              </section>

              {/* Section 12 */}
              <section id="section-12" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  12. Children's Privacy
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    The Service is designed strictly for business professionals and individuals aged 18 and older. We do not knowingly collect personal information from individuals under the age of 18. If we become aware that a minor under 18 has registered an account or provided us with personal data, we will take immediate steps to delete such data from our records.
                  </p>
                </div>
              </section>

              {/* Section 13 */}
              <section id="section-13" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  13. Changes to this Privacy Policy
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    We may update this Privacy Policy from time to time to reflect modifications in our technology, legal requirements, or operational practices. If we make material changes, we will notify you by updating the "Last Revised" date at the top of this policy and, where appropriate, posting a prominent notice on the Platform or sending you an email notification. Your continued use of the Service after the effective date of an updated policy constitutes your acknowledgment of the updated terms.
                  </p>
                </div>
              </section>

              {/* Section 14 */}
              <section id="section-14" className="space-y-4 pt-2">
                <h2 className="text-xl font-semibold text-[#12100E] dark:text-[#FAF8F5] tracking-tight">
                  14. Contact & Inquiries
                </h2>
                <div className="space-y-3 text-[#5D544C] dark:text-[#A8A097]">
                  <p>
                    If you have questions, comments, or statutory requests regarding this Privacy Policy or our data protection practices, please contact our team:
                  </p>
                  <p className="text-[#1E1A17] dark:text-[#EFEAE4]">
                    <strong>Kriri</strong><br />
                    Attention: Privacy & Compliance<br />
                    Email: <a href="mailto:privacy@kriri.app" className="text-[#12100E] dark:text-[#FAF8F5] underline underline-offset-4">privacy@kriri.app</a><br />
                    Website: <a href="https://kriri.app" className="text-[#12100E] dark:text-[#FAF8F5] underline underline-offset-4">https://kriri.app</a>
                  </p>
                </div>
              </section>

              <div className="pt-8 border-t border-[#EAE4DC] dark:border-[#2A2521] text-xs text-[#5D544C] dark:text-[#A8A097]">
                This document was adapted from attorney-drafted templates made publicly available by General Legal, PC under CC0 1.0 Universal.
              </div>
            </div>
          </div>
        </main>

        </div>
        <Footer />
      </div>
    </MotionConfig>
  );
}
