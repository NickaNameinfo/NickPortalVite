import React from "react";
import { Link } from "react-router-dom";

const AppFooter = () => {
  return (
    <footer>
      <div>
        <a
          href="https://nicknameportal.shop"
          target="_blank"
          rel="noopener noreferrer"
        >
          NicknamePortal
        </a>
        <span className="ms-1">&copy; {new Date().getFullYear()} Nickname Infotech.</span>
      </div>
      <div className="ms-auto flex flex-wrap gap-3 items-center">
        <Link to="/PrivacyPolicy" className="hover:underline">
          Privacy Policy
        </Link>
        <Link to="/TermsAndCondition" className="hover:underline">
          Terms &amp; Conditions
        </Link>
        <Link to="/ShippingPolicy" className="hover:underline">
          Shipping Policy
        </Link>
        <Link to="/CancellationAndRefund" className="hover:underline">
          Cancellation &amp; Refund
        </Link>
        <Link to="/Contactus" className="hover:underline">
          Contact &amp; Support
        </Link>
        <span className="me-1">Powered by</span>
        <a
          href="https://nicknameinfotech.com"
          target="_blank"
          rel="noopener noreferrer"
        >
          Nickname Infotech
        </a>
      </div>
    </footer>
  );
};

export default React.memo(AppFooter);
