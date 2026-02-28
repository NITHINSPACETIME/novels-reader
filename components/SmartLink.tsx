"use client";

import React from "react";
import Link from "next/link";

export interface SmartLinkProps {
  href: string;
  className?: string;
  style?: React.CSSProperties;
  onClick?: () => void;
  children: React.ReactNode;
  title?: string;
  ariaLabel?: string;
  isOrv?: boolean;
  activeChapter?: boolean;
  prefetch?: boolean;
}

export const SmartLink = ({
  href,
  className,
  style,
  onClick,
  children,
  title,
  ariaLabel,
  activeChapter,
  prefetch = false,
}: SmartLinkProps) => (
  <Link
    prefetch={prefetch}
    href={href}
    className={className}
    style={style}
    aria-label={ariaLabel}
    onClick={onClick}
    title={title}
    aria-current={activeChapter ? "page" : undefined}
    data-active-chapter={activeChapter ? "true" : undefined}
  >
    {children}
  </Link>
);
