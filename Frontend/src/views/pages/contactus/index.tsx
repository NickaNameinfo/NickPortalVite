import React from "react";

const ContactUs = () => {
  return (
    <div className="bg-gray-50 text-gray-800 p-6 md:p-12">
      <div className="max-w-5xl mx-auto">
        <h1 className="text-4xl font-bold text-center mb-4 text-blue-600">
          Contact &amp; Support
        </h1>
        <p className="text-lg text-center mb-10 text-gray-700">
          For order discrepancies, account management, or delivery assistance,
          please reach out through the following channels:
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white shadow-md p-6 rounded-lg">
            <h2 className="text-xl font-semibold text-blue-600 mb-2">
              Customer Support Email
            </h2>
            <p className="text-lg">
              <a
                href="mailto:support@nicknameinfotech.com"
                className="text-blue-500 hover:underline"
              >
                support@nicknameinfotech.com
              </a>
            </p>
          </div>

          <div className="bg-white shadow-md p-6 rounded-lg">
            <h2 className="text-xl font-semibold text-blue-600 mb-2">
              Helpline Phone
            </h2>
            <p className="text-lg">
              <a
                href="tel:+918111071866"
                className="text-blue-500 hover:underline"
              >
                +91 8111071866
              </a>
            </p>
          </div>

          <div className="bg-white shadow-md p-6 rounded-lg">
            <h2 className="text-xl font-semibold text-blue-600 mb-2">
              Corporate Office Address
            </h2>
            <p className="text-lg">
              38, CL Rd, Periyapet, Vaniyambadi, Tamil Nadu 635751
            </p>
          </div>

          <div className="bg-white shadow-md p-6 rounded-lg">
            <h2 className="text-xl font-semibold text-blue-600 mb-2">
              Official Website
            </h2>
            <p className="text-lg">
              <a
                href="https://nicknameportal.shop"
                target="_blank"
                rel="noopener noreferrer"
                className="text-blue-500 hover:underline"
              >
                https://nicknameportal.shop
              </a>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ContactUs;
