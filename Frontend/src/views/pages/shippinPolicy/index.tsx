import React from "react";
import { Link } from "react-router-dom";

const ShippingPolicy = () => {
  return (
    <div className="bg-gray-100 text-gray-800 p-6 md:p-12 rounded-lg shadow-lg max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold text-gray-900 mb-4">
        Shipping &amp; Delivery Policy
      </h1>
      <p className="text-sm text-gray-600 mb-6">Last updated: July 18, 2026</p>

      <p className="mb-6">
        Please read this Shipping &amp; Delivery Policy together with our{" "}
        <Link to="/TermsAndCondition" className="text-blue-500 hover:underline">
          Terms &amp; Conditions
        </Link>{" "}
        and{" "}
        <Link
          to="/CancellationAndRefund"
          className="text-blue-500 hover:underline"
        >
          Cancellation &amp; Refund
        </Link>{" "}
        policy.
      </p>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Standard Orders
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          <strong>Fulfillment:</strong> Shipping and delivery are arranged
          directly by the store accepting your order.
        </li>
        <li>
          <strong>Timelines:</strong> Standard fulfillment windows generally
          range between 2–7 business days unless a different estimate is
          explicitly displayed by the store.
        </li>
        <li>
          <strong>Free Shipping:</strong> Stores may configure free shipping
          milestones (e.g., orders above ₹300).
        </li>
        <li>
          <strong>In-Store Pickup:</strong> If selected, please wait for an
          explicit &quot;Ready for Pickup&quot; confirmation before visiting the
          store.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        One-Day Delivery &amp; Trials
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          Serviceability and delivery distance are dynamically calculated from
          the store to your location at checkout.
        </li>
        <li>
          Orders outside a store&apos;s defined operating radius will be
          automatically restricted.
        </li>
        <li>
          Trial products are intended for short-term evaluation only; any misuse
          or damage may void refund eligibility.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Rental Handovers
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          Handover takes place at the specific delivery or pickup location
          designated during the booking process.
        </li>
        <li>
          Verification may require photo proof and real-time location capture by
          the delivery agent or store staff.
        </li>
        <li>
          Items must be returned on time and in acceptable condition according to
          the store&apos;s rental terms.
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

export default ShippingPolicy;
