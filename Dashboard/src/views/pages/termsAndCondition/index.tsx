import React from "react";

const TermsAndCondition = () => {
  return (
    <div className="bg-gray-100 text-gray-800 p-6 md:p-12 rounded-lg shadow-lg max-w-5xl mx-auto my-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-4">
        Terms &amp; Conditions
      </h1>
      <p className="text-sm text-gray-600 mb-6">Last updated: July 18, 2026</p>

      <p className="mb-6">
        Please read these Terms and Conditions carefully before using
        NicknamePortal. By accessing or using our platform, you agree to be
        bound by these Terms.
      </p>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">The Service</h2>
      <p className="mb-4">
        NicknamePortal is a multi-store marketplace platform that enables
        customers to:
      </p>
      <ul className="list-disc list-inside space-y-2 mb-6">
        <li>Browse local stores and product catalogs.</li>
        <li>Place standard ecommerce orders.</li>
        <li>
          Book one-day delivery or trial products (where enabled by the
          seller).
        </li>
        <li>
          Book short-term rental items on an hourly or daily basis.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Eligibility &amp; Accounts
      </h2>
      <p className="mb-6">
        You must be at least 18 years old to create an account, place orders, or
        book rentals. You are solely responsible for maintaining the
        confidentiality of your login credentials.
      </p>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Marketplace Role &amp; Product Restrictions
      </h2>
      <p className="mb-4">
        NicknamePortal acts as an intermediary connecting customers with
        independent stores. Product quality, inventory availability, pricing,
        delivery fulfillment, rental item condition, and store-specific policies
        are the sole responsibility of the selling store.
      </p>
      <p className="mb-6">
        <strong>Prohibited Items:</strong> Stores are strictly prohibited from
        listing or selling any products that are not government-approved.
        Selling unauthorized, banned, or non-government-approved items will
        result in immediate termination of the store&apos;s account, and
        Nickname Infotech will take strict legal action against the offending
        store.
      </p>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Orders, Pricing &amp; Platform Fees
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          <strong>Estimates:</strong> Prices, taxes, discounts, and delivery
          charges displayed at checkout remain estimates until the order is
          formally confirmed by the store.
        </li>
        <li>
          <strong>Payment Methods:</strong> Options include online payment, Cash
          on Delivery (COD), or advance payments, subject to individual store
          configurations.
        </li>
        <li>
          <strong>Platform Deductions:</strong> Nickname Infotech applies the
          following platform fees and deductions on order fulfillments:
          <ul className="list-disc list-inside ml-6 mt-2 space-y-1">
            <li>
              For orders below ₹100, Nickname Infotech will deduct ₹18 per
              order.
            </li>
            <li>
              For orders above ₹100, Nickname Infotech will deduct ₹38 per
              order.
            </li>
          </ul>
        </li>
        <li>
          <strong>Geographic Restrictions:</strong> One-day and trial orders
          require location verification and are strictly limited by the
          store&apos;s maximum delivery radius.
        </li>
        <li>
          <strong>Rental Requirements:</strong> Rental bookings may require a
          non-refundable online advance payment, valid ID verification, and
          acceptance of the store&apos;s specific rental agreement.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Limitation of Liability
      </h2>
      <p className="mb-6">
        To the maximum extent permitted by law, NicknamePortal is not liable for
        indirect, incidental, or consequential losses arising from delayed
        deliveries, defective products supplied by independent stores, or rental
        equipment misuse. Our total liability for platform-related issues is
        strictly limited to the amount paid through the platform for the
        specific affected booking or order.
      </p>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">Contact</h2>
      <ul className="list-disc list-inside space-y-2">
        <li>
          Email:{" "}
          <a
            href="mailto:support@nicknameinfotech.com"
            className="text-blue-500 hover:underline"
          >
            support@nicknameinfotech.com
          </a>
        </li>
        <li>
          Phone:{" "}
          <a
            href="tel:+918111071866"
            className="text-blue-500 hover:underline"
          >
            +91 8111071866
          </a>
        </li>
        <li>Address: 38, CL Rd, Periyapet, Vaniyambadi, Tamil Nadu 635751</li>
      </ul>
    </div>
  );
};

export default TermsAndCondition;
