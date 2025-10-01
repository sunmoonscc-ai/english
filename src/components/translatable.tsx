
"use client";

import React from "react";

type TranslatableProps = {
  children: string;
  as?: React.ElementType;
  className?: string;
};

// This component is now a simple wrapper. The translation logic has been removed.
export const Translatable: React.FC<TranslatableProps> = ({ children, as: Component = "span", ...props }) => {
  return <Component {...props}>{children}</Component>;
};
