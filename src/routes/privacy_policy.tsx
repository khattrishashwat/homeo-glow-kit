import { createFileRoute, Link } from "@tanstack/react-router";
import { ShieldCheck, Lock, Database, MessageSquare, CreditCard, UserCheck, Mail, Phone, MapPin, FileText } from "lucide-react";
import { Section } from "@/components/site/Section";
import { Button } from "@/components/ui/button";
import { useSettings } from "@/hooks/useSettings";
import heroBg from "@/assets/hero-clinic-bg.jpg";

export const Route = createFileRoute("/privacy_policy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy | MD's HOMOEOPATHY" },
      {
        name: "description",
        content:
          "Read the Privacy Policy of MD's HOMOEOPATHY covering patient information, appointments, online orders, WhatsApp updates, and data protection.",
      },
      { property: "og:title", content: "Privacy Policy | MD's HOMOEOPATHY" },
      {
        property: "og:description",
        content: "How MD's HOMOEOPATHY collects, uses, stores, and protects your personal and health information.",
      },
    ],
  }),
  component: PrivacyPolicyPage,
});

const EFFECTIVE_DATE = "December 19, 2026";

function PrivacyPolicyPage() {
  const { data: settings } = useSettings();
  const siteName = settings?.site_name || "MD's HOMOEOPATHY";
  const phone = settings?.phone || "+91 7668610031";
  const email = settings?.email || "mdshomoeopathy13@gmail.com";
  const address =
    settings?.address || "1262/3A, Deeg Gali, Shahganj Darwaza, Mathura, Uttar Pradesh – 281001, India";

  const sections = [
    {
      icon: Database,
      title: "1. Information We Collect",
      items: [
        "Personal & Contact Details: Full name, phone number, email address, age, gender, and shipping/residential address when you book an appointment, check in at our clinic, submit a contact inquiry, or place a medicine order.",
        "Clinical & Health Information: Health concerns, symptoms, medical history, diagnostic reports, and prescriptions shared during online or in-clinic consultations.",
        "Order & Transaction Details: Ordered treatment kits, order numbers, delivery status, and payment references processed via Razorpay or recorded at the clinic desk. We do not store your full debit/credit card numbers, CVV, or UPI PINs.",
        "Technical & Usage Data: Basic browser/device information and local storage/session storage used strictly for essential functionality such as preserving your shopping cart and checkout details.",
      ],
    },
    {
      icon: UserCheck,
      title: "2. How We Use Your Information",
      items: [
        "To schedule, confirm, reschedule, or manage your online and in-clinic homeopathic consultations.",
        "To prepare personalized homeopathic prescriptions, maintain clinical records, and deliver ordered treatment kits to your address.",
        "To process payments securely and issue order confirmations, invoices, and dispatch tracking updates.",
        "To send appointment reminders, order status updates, or clinic responses via Email or WhatsApp (only where you have consented or opted in, and you may opt out anytime by replying STOP).",
        "To respond to your questions, feedback, or data access/deletion requests.",
      ],
    },
    {
      icon: MessageSquare,
      title: "3. WhatsApp, Email & Third-Party Service Providers",
      items: [
        "We share only the minimum required data with trusted service providers strictly to operate our clinic and store services: payment processing (Razorpay), transactional email delivery, WhatsApp Business Cloud API notifications (with your consent), cloud storage for medical/prescription files, and courier partners for order delivery.",
        "We never sell, rent, or trade your personal or medical information to third-party marketers or data brokers.",
      ],
    },
    {
      icon: CreditCard,
      title: "4. Payments & Security",
      items: [
        "Online payments are processed through Razorpay over encrypted HTTPS connections. Payment verification signatures are validated on our servers before confirming orders or appointments.",
        "Patient records, prescriptions, and uploaded medical documents are stored using access-controlled cloud infrastructure with administrative authentication and role-based access.",
      ],
    },
    {
      icon: Lock,
      title: "5. Data Retention & Your Rights",
      items: [
        "We retain order, payment, and clinical records only as long as necessary to provide ongoing care, fulfill deliveries, resolve disputes, and comply with applicable healthcare, tax, and legal obligations in India.",
        "You have the right to request access to, correction of, or deletion of your personal data held by us, subject to mandatory legal or statutory medical record retention requirements.",
      ],
    },
  ];

  return (
    <>
      <section className="relative overflow-hidden py-14 md:py-20">
        <div
          className="absolute inset-0 bg-cover bg-bottom bg-no-repeat"
          style={{ backgroundImage: `url(${heroBg})` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/90 via-background/80 to-background" />

        <div className="relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 text-center">
          <span className="inline-flex items-center gap-2 rounded-full bg-leaf-soft px-4 py-1.5 text-xs font-bold uppercase tracking-wider text-primary shadow-soft">
            <ShieldCheck className="h-4 w-4" /> Legal &amp; Patient Privacy
          </span>
          <h1 className="mt-4 font-display text-4xl md:text-5xl font-bold tracking-tight text-foreground">
            Privacy Policy
          </h1>
          <p className="mt-3 text-base text-muted-foreground max-w-2xl mx-auto">
            {siteName} respects your privacy and is committed to protecting your personal, contact, and medical
            information.
          </p>
          <p className="mt-2 text-xs text-muted-foreground">Last updated: {EFFECTIVE_DATE}</p>
        </div>
      </section>

      <Section className="pt-4 pb-16">
        <div className="mx-auto max-w-4xl space-y-6">
          <div className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-soft">
            <p className="text-sm sm:text-base leading-relaxed text-muted-foreground">
              This Privacy Policy explains how <strong className="text-foreground">{siteName}</strong> collects, uses,
              discloses, and safeguards your information when you visit our website, book online or clinic
              consultations, purchase homeopathic treatment kits, or communicate with us via email or WhatsApp.
            </p>
          </div>

          {sections.map((sec) => (
            <article
              key={sec.title}
              className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-soft space-y-4"
            >
              <div className="flex items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-leaf-soft text-primary">
                  <sec.icon className="h-5 w-5" />
                </span>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-foreground">{sec.title}</h2>
              </div>
              <ul className="space-y-2.5 text-sm sm:text-base text-muted-foreground leading-relaxed">
                {sec.items.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </article>
          ))}

          <article className="rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-soft space-y-4">
            <div className="flex items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-leaf-soft text-primary">
                <FileText className="h-5 w-5" />
              </span>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-foreground">
                6. Data Deletion &amp; Contact Information
              </h2>
            </div>
            <p className="text-sm sm:text-base text-muted-foreground leading-relaxed">
              If you would like to request deletion of your personal data or have questions about this Privacy Policy,
              you can submit a request on our Data Deletion page or reach out to us directly:
            </p>
            <div className="grid gap-3 sm:grid-cols-3 pt-1 text-sm">
              <div className="rounded-2xl bg-leaf-soft/60 p-4 flex items-start gap-2.5">
                <Mail className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="text-xs text-muted-foreground">Email</div>
                  <a href={`mailto:${email}`} className="font-semibold text-foreground break-all hover:text-primary">
                    {email}
                  </a>
                </div>
              </div>
              <div className="rounded-2xl bg-leaf-soft/60 p-4 flex items-start gap-2.5">
                <Phone className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs text-muted-foreground">Phone</div>
                  <a href={`tel:${phone}`} className="font-semibold text-foreground hover:text-primary">
                    {phone}
                  </a>
                </div>
              </div>
              <div className="rounded-2xl bg-leaf-soft/60 p-4 flex items-start gap-2.5">
                <MapPin className="h-4 w-4 text-primary shrink-0 mt-0.5" />
                <div>
                  <div className="text-xs text-muted-foreground">Clinic Address</div>
                  <div className="font-medium text-foreground text-xs leading-relaxed">{address}</div>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap gap-3">
              <Button asChild variant="hero" className="rounded-full">
                <Link to="/data-deletion">Request Data Deletion</Link>
              </Button>
              <Button asChild variant="outline" className="rounded-full">
                <Link to="/contact">Contact Us</Link>
              </Button>
            </div>
          </article>
        </div>
      </Section>
    </>
  );
}
