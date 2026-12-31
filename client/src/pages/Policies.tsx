import PolicyPage from './PolicyPage';

export function PrivacyPolicy() {
  return (
    <PolicyPage title="Privacy Policy">
      <p>Rajesh Fabrics ("we", "us") respects your privacy. This policy explains what information we collect and how we use it.</p>
      <h2 className="font-display text-xl text-navy-800">Information we collect</h2>
      <p>When you register or place an order we collect your name, email address, phone number, delivery addresses and order history. We never store payment card details — payments are processed by Razorpay.</p>
      <h2 className="font-display text-xl text-navy-800">How we use it</h2>
      <p>We use your information to process orders, send order updates and verification codes, and improve our services. We do not sell your data to third parties.</p>
      <h2 className="font-display text-xl text-navy-800">Contact</h2>
      <p>For privacy questions, reach us via the Contact page.</p>
    </PolicyPage>
  );
}

export function Terms() {
  return (
    <PolicyPage title="Terms & Conditions">
      <p>By using the Rajesh Fabrics website you agree to these terms.</p>
      <h2 className="font-display text-xl text-navy-800">Orders</h2>
      <p>All orders are subject to stock availability and price confirmation. Fabric is sold by the metre or piece as listed; colour may vary slightly between dye lots, which is natural for textiles.</p>
      <h2 className="font-display text-xl text-navy-800">Pricing & taxes</h2>
      <p>Prices are in INR and include applicable taxes unless stated otherwise. GST is calculated at checkout.</p>
      <h2 className="font-display text-xl text-navy-800">Accounts</h2>
      <p>You are responsible for keeping your account credentials confidential.</p>
    </PolicyPage>
  );
}

export function ShippingPolicy() {
  return (
    <PolicyPage title="Shipping Policy">
      <p>We dispatch orders from Hyderabad within 1–2 business days of confirmation.</p>
      <h2 className="font-display text-xl text-navy-800">Delivery</h2>
      <p>Delivery timelines vary by pincode and are shown at checkout. Metro cities typically receive orders in 3–5 business days; remote areas may take longer.</p>
      <h2 className="font-display text-xl text-navy-800">Packaging</h2>
      <p>Fabrics are folded, inspected and packed in protective covering to prevent transit damage.</p>
    </PolicyPage>
  );
}

export function ReturnsPolicy() {
  return (
    <PolicyPage title="Returns & Refund Policy">
      <p>We want you to love your fabric. If something is wrong, we're here to help.</p>
      <h2 className="font-display text-xl text-navy-800">Eligibility</h2>
      <p>Return or refund requests must be raised within 7 days of delivery. Fabrics must be unused, uncut and in original condition with tags intact. Cut metres and custom orders are non-returnable.</p>
      <h2 className="font-display text-xl text-navy-800">Process</h2>
      <p>Raise a return request from your order page. Once approved, we arrange reverse pickup. Refunds are processed to the original payment method within 5–7 business days of inspection.</p>
    </PolicyPage>
  );
}
