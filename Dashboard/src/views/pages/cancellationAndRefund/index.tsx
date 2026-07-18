import React from "react";

const CancellationAndRefund = () => {
  return (
    <div className="bg-gray-100 text-gray-800 p-6 md:p-12 rounded-lg shadow-lg max-w-5xl mx-auto my-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-4">
        Cancellation &amp; Refund Policy
      </h1>
      <p className="text-sm text-gray-600 mb-6">Last updated: July 18, 2026</p>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Standard Orders
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          <strong>Before Dispatch:</strong> Cancellation requests can be
          submitted via the app before the store ships or completes the order,
          subject to store approval.
        </li>
        <li>
          <strong>After Dispatch:</strong> Returns must comply with the selling
          store&apos;s return rules (items must be unused, unsealed, and in
          original packaging).
        </li>
        <li>
          <strong>Exclusions:</strong> Perishable, personalized,
          hygiene-sensitive, or unsealed goods are strictly non-returnable.
        </li>
        <li>
          <strong>Processing Time:</strong> Approved refunds are processed
          within 14 business days via the original payment method.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        One-Day &amp; Trial Orders
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          Cancellations are permitted via the tracking screen only while the
          order status is in the early stages (e.g., Placed or Assigned).
        </li>
        <li>
          Once the order is Out for Delivery, cancellation becomes unavailable
          via the application.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Rental Bookings
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          Cancellations are permitted while the booking is pending approval or
          confirmed, provided it occurs before handover or active use.
        </li>
        <li>
          Failed identity verification, late returns, missing accessories, or
          item damage will result in deductions or total denial of the refund.
        </li>
      </ul>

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

export default CancellationAndRefund;
