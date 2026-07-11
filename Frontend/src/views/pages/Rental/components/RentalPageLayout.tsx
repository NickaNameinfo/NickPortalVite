import React from "react";
import "../../../../Components/style.scss";

type Props = {
  children: React.ReactNode;
  title?: string;
  subtitle?: string;
  actions?: React.ReactNode;
  maxWidth?: "lg" | "xl" | "3xl" | "5xl";
};

const widthClass = {
  lg: "max-w-lg",
  xl: "max-w-xl",
  "3xl": "max-w-3xl",
  "5xl": "max-w-5xl",
};

export function RentalPageLayout({
  children,
  title,
  subtitle,
  actions,
  maxWidth = "5xl",
}: Props) {
  return (
    <div className="min-h-[calc(100vh-120px)] bg-gradient-to-b from-slate-50 to-white">
      <div className={`p-4 sm:p-6 mx-auto w-full ${widthClass[maxWidth]}`}>
        {(title || actions) && (
          <div className="flex flex-wrap items-start justify-between gap-3 mb-5">
            <div>
              {title && (
                <h1 className="text-2xl font-bold text-slate-900 m-0">{title}</h1>
              )}
              {subtitle && (
                <p className="text-sm text-slate-500 mt-1 m-0">{subtitle}</p>
              )}
            </div>
            {actions && (
              <div className="flex flex-wrap gap-2 shrink-0">{actions}</div>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
