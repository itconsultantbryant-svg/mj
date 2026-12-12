import { SITE_NAME } from "@/lib/brand";

export const LEGAL_LAST_UPDATED = "4 December 2026";

const SUPPORT_EMAIL = "support@marketjunction.store";

function privacyContent() {
  return `
<p><strong>Last updated:</strong> ${LEGAL_LAST_UPDATED}</p>

<p>This Privacy Policy explains how ${SITE_NAME} ("we", "us", or "our") collects, uses, shares, and protects information when you use our website, marketplace, and related services (the "Service"). By using the Service, you agree to the practices described here.</p>

<h2>1. Information we collect</h2>
<ul>
  <li><strong>Account and contact details:</strong> name, email address, phone number, password (stored in hashed form), account type, profile photo, and preferences.</li>
  <li><strong>Order and transaction details:</strong> products purchased, quantities, prices, order codes, delivery or pickup details, order status, invoices, and communication about your order.</li>
  <li><strong>Payment information:</strong> the payment method selected, amount, currency, status, and provider reference. Payments are processed by third-party payment providers and mobile network operators. We do not store full card numbers, payment PINs, one-time passwords (OTPs), or verification codes.</li>
  <li><strong>Wallet information:</strong> wallet balance, top-ups, payments, refunds, and transaction history associated with your account.</li>
  <li><strong>Seller information:</strong> shop name, business details, contact details, verification documents you submit, payout information, and onboarding status.</li>
  <li><strong>Delivery information:</strong> delivery address, recipient name and phone number, pickup point, delivery updates, and information needed to complete delivery.</li>
  <li><strong>Communications:</strong> messages you send to support or our shopping assistant, including text, images, voice input, and any files you choose to upload. Our assistant is designed not to request or accept payment PINs, OTPs, or verification codes.</li>
  <li><strong>Usage and device information:</strong> pages viewed, searches, products viewed or saved, cart activity, approximate location derived from your network, browser and device type, IP address, and cookie or local-storage identifiers.</li>
  <li><strong>Reviews and content:</strong> ratings, reviews, photos, and other content you choose to submit publicly.</li>
</ul>

<h2>2. How we use information</h2>
<ul>
  <li>Create and manage accounts, authenticate users, and verify phone numbers or email addresses.</li>
  <li>Process orders, payments, wallet top-ups, refunds, and payouts.</li>
  <li>Arrange delivery or pickup and provide order updates.</li>
  <li>Operate the marketplace, including product listings, seller onboarding, and admin review.</li>
  <li>Provide customer support, respond to questions, and resolve disputes.</li>
  <li>Personalise product recommendations and improve search, checkout, and the shopping assistant.</li>
  <li>Detect and prevent fraud, abuse, unauthorised access, and other security risks.</li>
  <li>Send service messages, order updates, and — where permitted — marketing communications you can opt out of.</li>
  <li>Comply with legal obligations and enforce our Terms and Conditions.</li>
</ul>

<h2>3. Legal bases and consent</h2>
<p>We process information where necessary to perform our contract with you, to comply with law, to protect legitimate business and security interests, or with your consent. Where we rely on consent, you may withdraw it at any time without affecting processing that already occurred.</p>

<h2>4. Cookies, local storage, and analytics</h2>
<p>We use cookies, local storage, and similar technologies to keep you signed in, remember your cart and preferences, measure site performance, and understand how the Service is used. You can control cookies through your browser settings, but some features may not work without them.</p>

<h2>5. Sharing information</h2>
<p>We may share information with:</p>
<ul>
  <li><strong>Sellers</strong>, to fulfil and communicate about orders you place with them.</li>
  <li><strong>Payment providers and mobile network operators</strong> (for example, providers supporting MTN Mobile Money, Orange Money, card payments, or wallet services) to process payments and confirm status.</li>
  <li><strong>Delivery partners and pickup points</strong>, to deliver orders and provide updates.</li>
  <li><strong>Service providers</strong> that help us host, secure, analyse, communicate, and operate the Service, under appropriate confidentiality and processing obligations.</li>
  <li><strong>Authorities or other parties</strong> where required by law, to protect rights and safety, or in connection with a merger, acquisition, or sale of assets.</li>
</ul>
<p>We do not sell your personal information. We may share aggregated or de-identified information that cannot reasonably identify you.</p>

<h2>6. Data retention</h2>
<p>We keep information for as long as needed to provide the Service, meet legal, tax, accounting, and fraud-prevention requirements, resolve disputes, and enforce agreements. Chat and assistant records may be retained for a limited period for quality, safety, and support purposes, then deleted or de-identified according to our retention settings.</p>

<h2>7. Security</h2>
<p>We use reasonable technical and organisational safeguards, including hashed passwords, hashed OTPs, access controls, and secure transmission. No method of transmission or storage is completely secure. Please use a strong, unique password and never share your password, payment PIN, OTP, or verification code with anyone, including in chat, voice, uploads, or support messages.</p>

<h2>8. Your choices and rights</h2>
<p>Subject to applicable law, you may request access to, correction of, or deletion of your personal information; object to or restrict certain processing; withdraw consent; or ask for a copy of information you provided. You can update some information from your account settings. To make a request, contact us at <strong>${SUPPORT_EMAIL}</strong>.</p>
<p>You may also have the right to complain to a relevant data-protection authority. We encourage you to contact us first so we can try to resolve the issue.</p>

<h2>9. Children</h2>
<p>The Service is not intended for children under 18. We do not knowingly collect personal information from children. If you believe a child has provided information, contact us so we can take appropriate action.</p>

<h2>10. International transfers</h2>
<p>Our providers may process information in countries other than yours. Where required, we use appropriate safeguards for cross-border transfers.</p>

<h2>11. Third-party links and services</h2>
<p>The Service may link to third-party websites or payment pages. Their privacy practices are governed by their own policies. Review those policies before providing information.</p>

<h2>12. Changes to this policy</h2>
<p>We may update this Privacy Policy from time to time. The "Last updated" date above shows the latest version. Material changes will be communicated through the Service or by other appropriate means.</p>

<h2>13. Contact us</h2>
<p>For privacy questions or requests, contact <strong>${SUPPORT_EMAIL}</strong>. You can also review our <a href="/pages/terms">Terms and Conditions</a>.</p>
`;
}

function termsContent() {
  return `
<p><strong>Last updated:</strong> ${LEGAL_LAST_UPDATED}</p>

<p>These Terms and Conditions ("Terms") govern your access to and use of ${SITE_NAME} (the "Service"), including our website, marketplace, shopping assistant, wallet, and related services. By creating an account, placing an order, or otherwise using the Service, you agree to these Terms. If you do not agree, do not use the Service.</p>

<h2>1. About the marketplace</h2>
<p>${SITE_NAME} is a multivendor marketplace that connects customers with independent sellers. Sellers are responsible for their own listings, products, pricing, stock, and fulfilment. We facilitate discovery, checkout, payments, and order management, but unless expressly stated, we are not the seller of the products.</p>

<h2>2. Accounts and security</h2>
<ul>
  <li>You must provide accurate, current, and complete information and keep it up to date.</li>
  <li>You are responsible for activity under your account and for keeping your password confidential.</li>
  <li>Phone or email verification may use one-time passwords (OTPs). Never share an OTP, payment PIN, or verification code with anyone, including in chat, voice notes, uploads, or support messages.</li>
  <li>Tell us promptly if you suspect unauthorised access or a security incident.</li>
  <li>We may suspend or restrict accounts that violate these Terms, pose a security risk, or are used for fraud or abuse.</li>
</ul>

<h2>3. Orders and contract</h2>
<ul>
  <li>Product listings are invitations to purchase and may change or be withdrawn. An order is accepted when the seller or platform confirms it, subject to stock, price, and verification checks.</li>
  <li>We may cancel or refuse an order if a product is unavailable, a price or description error occurred, payment is not authorised, or we suspect fraud.</li>
  <li>You are responsible for reviewing product details, options, quantity, delivery address, and order total before confirming.</li>
  <li>Order confirmations, invoices, and status updates may be provided through the Service, email, SMS, or your account.</li>
</ul>

<h2>4. Prices, fees, and payments</h2>
<ul>
  <li>Prices are shown in the currency displayed at checkout and may include or exclude delivery, taxes, or other fees as indicated.</li>
  <li>Available payment methods may include MTN Mobile Money, Orange Money, card, wallet balance, bank transfer, or cash on delivery, depending on configuration and the order.</li>
  <li>By choosing a payment method, you authorise the applicable payment provider to charge the amount shown. Payments are confirmed only after the provider or platform verifies them.</li>
  <li>For mobile money, approve the prompt on your phone using the provider's secure interface. For card payments, complete the secure card form. Never enter a PIN, OTP, or verification code in chat or in an unverified page.</li>
  <li>Failed, reversed, or disputed payments may result in the order remaining unpaid, being cancelled, or being suspended pending review.</li>
  <li>Cash on delivery, where available, requires payment at delivery. Bank transfers must follow the instructions shown and may require proof of payment.</li>
</ul>

<h2>5. Wallet</h2>
<ul>
  <li>Wallet funds can be added using the methods shown in your account and used to pay for eligible orders.</li>
  <li>Wallet top-ups are credited only after the payment provider confirms them. Wallet balances do not earn interest and are not a bank deposit.</li>
  <li>You are responsible for checking the amount and payment method before confirming a top-up. Contact support promptly if a top-up is missing or incorrect.</li>
  <li>Wallet funds may be subject to refund, reversal, or hold where a payment is disputed, fraudulent, or reversed by the provider.</li>
</ul>

<h2>6. Delivery and pickup</h2>
<ul>
  <li>Delivery and pickup options depend on the seller, your location, and the items. Estimated times are not guaranteed.</li>
  <li>You must provide a complete, accurate address and a reachable phone number. Failed delivery due to incorrect details or unavailability may result in additional fees or cancellation.</li>
  <li>Risk in products passes as described by the seller or applicable law. Inspect deliveries and report damage, missing items, or errors promptly.</li>
  <li>Delivery partners may contact you about your order and may require confirmation at handover.</li>
</ul>

<h2>7. Returns, refunds, and cancellations</h2>
<ul>
  <li>Cancellation may be available before an order is fulfilled or delivered. Once an order is in progress, cancellation may no longer be possible.</li>
  <li>Returns, exchanges, and refunds are subject to the seller's policy, product condition, and applicable law. Some items (for example, opened personal-care or digital products) may not be returnable.</li>
  <li>Contact support with your order code and details if an item is damaged, incorrect, or missing. Do not return an item until return instructions are confirmed.</li>
  <li>Refund timing depends on the payment method and provider. Wallet refunds may be credited faster than card or mobile-money refunds.</li>
</ul>

<h2>8. Seller terms</h2>
<ul>
  <li>Sellers must register at the seller portal, complete onboarding, provide accurate business and contact information, and obtain any required approvals before listing products.</li>
  <li>Product uploads and listing tools may remain locked until onboarding is submitted and the shop is approved by an administrator.</li>
  <li>Sellers are responsible for product accuracy, legality, quality, stock, pricing, taxes, and customer service for their orders.</li>
  <li>Prohibited items include illegal goods, stolen property, counterfeit products, unsafe products, and anything that violates applicable law or platform policy.</li>
  <li>Commissions, fees, payouts, and payment terms are shown in the seller dashboard or seller agreement. Sellers are responsible for their own taxes and records.</li>
  <li>We may remove listings, restrict selling privileges, or suspend shops that violate these Terms or pose a risk to customers.</li>
</ul>

<h2>9. Acceptable use</h2>
<p>You agree not to:</p>
<ul>
  <li>Use the Service for fraud, money laundering, illegal products, or unlawful activity.</li>
  <li>Attempt to access accounts, systems, or data without authorisation.</li>
  <li>Interfere with the Service, introduce malware, scrape at scale, or bypass security controls.</li>
  <li>Post false, misleading, abusive, hateful, or infringing content.</li>
  <li>Harass other users, sellers, delivery partners, or support staff.</li>
  <li>Request, collect, or share payment PINs, OTPs, or verification codes through the Service.</li>
</ul>

<h2>10. Content, reviews, and intellectual property</h2>
<p>You retain ownership of content you submit, but grant us a non-exclusive licence to use, display, and moderate it to operate and promote the Service. Reviews must reflect genuine experiences. We may remove content that violates these Terms or applicable law. The ${SITE_NAME} name, logo, design, and software are protected by intellectual-property laws and may not be used without permission.</p>

<h2>11. Disclaimers</h2>
<p>The Service is provided on an "as available" basis. To the extent permitted by law, we disclaim implied warranties of merchantability, fitness for a particular purpose, and non-infringement. We do not guarantee uninterrupted or error-free operation, or that product information supplied by sellers is always complete or accurate.</p>

<h2>12. Limitation of liability</h2>
<p>To the extent permitted by law, ${SITE_NAME} and its operators will not be liable for indirect, incidental, special, consequential, or punitive damages, loss of profits, data, or goodwill arising from the Service. Our total liability for a claim relating to an order will not exceed the amount paid for that order, except where liability cannot be limited by law.</p>

<h2>13. Indemnity</h2>
<p>You agree to indemnify and hold harmless ${SITE_NAME} and its operators from claims, losses, liabilities, and expenses arising from your breach of these Terms, your content, or your misuse of the Service, to the extent permitted by law.</p>

<h2>14. Suspension and termination</h2>
<p>We may suspend, restrict, or terminate access to the Service, remove listings, or cancel orders where we reasonably believe these Terms have been violated, a security or fraud risk exists, or required by law. Provisions that by their nature should survive termination will continue to apply.</p>

<h2>15. Governing law and disputes</h2>
<p>These Terms are governed by the laws of the Republic of Liberia, without regard to conflict-of-law rules. Before starting formal proceedings, please contact us so we can try to resolve the issue. Subject to applicable consumer-protection rights, disputes will be handled by the competent courts of Liberia.</p>

<h2>16. Changes to these Terms</h2>
<p>We may update these Terms from time to time. The "Last updated" date above shows the latest version. Continued use of the Service after changes take effect means you accept the updated Terms.</p>

<h2>17. Contact us</h2>
<p>Questions about these Terms? Contact <strong>${SUPPORT_EMAIL}</strong>. Please also read our <a href="/pages/privacy">Privacy Policy</a>.</p>
`;
}

/**
 * Built-in legal pages keep the footer links working even when a CMS page
 * has not been created or published yet. A published CMS page always wins.
 * @param {string} slug
 */
export function getBuiltInLegalPage(slug) {
  const key = String(slug || "").toLowerCase();
  if (key === "privacy" || key === "privacy-policy") {
    return {
      title: "Privacy Policy",
      slug: "privacy",
      metaTitle: `Privacy Policy · ${SITE_NAME}`,
      metaDesc: `How ${SITE_NAME} collects, uses, shares, and protects your information.`,
      content: privacyContent(),
      updatedAt: LEGAL_LAST_UPDATED,
    };
  }
  if (key === "terms" || key === "terms-and-conditions" || key === "terms-of-service") {
    return {
      title: "Terms and Conditions",
      slug: "terms",
      metaTitle: `Terms and Conditions · ${SITE_NAME}`,
      metaDesc: `The terms that govern your use of ${SITE_NAME}, orders, payments, wallet, delivery, and seller services.`,
      content: termsContent(),
      updatedAt: LEGAL_LAST_UPDATED,
    };
  }
  return null;
}
