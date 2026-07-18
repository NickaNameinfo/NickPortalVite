import React from "react";

const PrivacyPolicy = () => {
  return (
    <div className="bg-gray-100 text-gray-800 p-6 md:p-12 rounded-lg shadow-lg max-w-5xl mx-auto my-6">
      <h1 className="text-3xl font-bold text-gray-900 mb-4">1. Privacy Policy</h1>
      <p className="text-sm text-gray-600 mb-6">Last updated: July 18, 2026</p>

      <p className="mb-6">
        This Privacy Policy explains how NicknamePortal (“we”, “us”, or “our”)
        collects, uses, and protects your information when you use our website,
        mobile app, and related services for marketplace shopping, one-day
        delivery, and rental bookings.
      </p>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">Who We Are</h2>
      <p className="mb-6">
        NicknamePortal is operated by Nickname Infotech. Our registered address
        is 38, CL Rd, Periyapet, Vaniyambadi, Tamil Nadu 635751. Website:{" "}
        <a
          href="https://nicknameportal.shop"
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-500 hover:underline"
        >
          https://nicknameportal.shop
        </a>
      </p>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Information We Collect
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          <strong>Account Details:</strong> Name, email address, phone number,
          and password when you register as a customer or seller.
        </li>
        <li>
          <strong>Location &amp; Delivery Data:</strong> Delivery and billing
          addresses, GPS location (with user permission), and map links used for
          checkout, one-day delivery quotes, and rental handovers.
        </li>
        <li>
          <strong>Order &amp; Booking Data:</strong> Cart items, payment modes
          (online, COD, or advance), one-day trial selections, and rental
          start/end times.
        </li>
        <li>
          <strong>Identity Verification:</strong> Identity documents uploaded for
          rental bookings when a store requires valid ID proof.
        </li>
        <li>
          <strong>Device &amp; Usage Data:</strong> App version, IP address, and
          crash or diagnostic logs required to maintain platform security.
        </li>
        <li>
          <strong>Payment References:</strong> Tokenized references from our
          payment partners (e.g., Razorpay). Note: We do not store full card
          numbers on our servers.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        How We Use Your Information
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>To manage and maintain your user or seller account.</li>
        <li>
          To process standard ecommerce orders, one-day/trial orders, and rental
          bookings.
        </li>
        <li>
          To calculate delivery distance, serviceability, and accurate charges.
        </li>
        <li>
          To send real-time notifications regarding order status, delivery
          assignments, and rental timelines.
        </li>
        <li>
          To provide customer support and facilitate dispute resolution.
        </li>
        <li>
          To meet legal, tax, and fraud-prevention compliance obligations.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Sharing of Information
      </h2>
      <p className="mb-4">
        We strictly limit data sharing to what is necessary to fulfill your
        requests:
      </p>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          <strong>Sellers:</strong> Shared with the specific store fulfilling
          your order or rental.
        </li>
        <li>
          <strong>Logistics:</strong> Shared with delivery personnel or
          store-assigned staff for pickup and delivery.
        </li>
        <li>
          <strong>Payment Gateways:</strong> Shared securely to complete online
          or advance transactions.
        </li>
        <li>
          <strong>Legal Compliance:</strong> Disclosed to law enforcement or
          regulators only when explicitly required by law.
        </li>
        <li>
          <strong>Privacy Commitment:</strong> We do not sell, rent, or trade
          your personal information to third parties for marketing purposes.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">
        Data Retention &amp; Security
      </h2>
      <ul className="list-disc list-inside space-y-3 mb-6">
        <li>
          We retain account, order, and booking records for as long as necessary
          to maintain service history, process refunds, and satisfy legal
          obligations.
        </li>
        <li>
          While we implement robust technical and organizational measures to
          protect your data, no method of transmission over the internet is 100%
          secure.
        </li>
        <li>
          <strong>Store Data Security Obligation:</strong> Individual stores and
          merchants are solely responsible for keeping all customer identity
          documents and verification data collected from the customer secure.
          Stores must implement strict security measures to protect this
          sensitive information from unauthorized access or leaks.
        </li>
      </ul>

      <h2 className="text-2xl font-semibold text-gray-900 mb-3">Contact</h2>
      <ul className="list-disc list-inside space-y-2 mb-2">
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

export default PrivacyPolicy;
