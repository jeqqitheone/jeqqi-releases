import { layoutEditingBuild } from "../utils/layout-tags.ts";
/** @jsxImportSource react */

import { useEffect, useRef, useState } from "react";
import { getAsset } from "./Icons.tsx";
import type { NotificationTypes } from "../../shared/types.ts";

interface NotificationProps {
  message: string;
  type: NotificationTypes;
  onClose: () => void;
}

export function NotificationLane({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return <div className={`notification-lane ${className}`.trim()} data-layout-id={layoutEditingBuild ? "notification-la-div-b4c16d" : undefined}>{children}</div>;
}

export function Notification({ message, type, onClose }: NotificationProps) {
  const [isClosing, setIsClosing] = useState(false);
  const notificationRef = useRef<HTMLDivElement>(null);
  const closingTimer = useRef<ReturnType<typeof setTimeout>>();

  const handleClose = () => {
    setIsClosing(true);
    clearTimeout(closingTimer.current);
    closingTimer.current = setTimeout(() => {
      onClose();
    }, 300);
  };

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleClose();
    }
  };

  useEffect(() => {
    const timer = setTimeout(handleClose, 3000);

    return () => { clearTimeout(timer); clearTimeout(closingTimer.current); };
  }, []);

  const icon = getAsset(type);

  const notificationColors: Partial<Record<NotificationTypes, string>> = {
    success: "bg-[#ecfdf3] border border-[#bffcd9] text-[#008a2e]",
    info: "bg-[#f0f8ff] border border-[#dde7fd] text-[#0973dc]",
    warning: "bg-[#fffcf0] border border-[#fbeeb1] text-[#dc7609]",
  };

  return (
    <div
      ref={notificationRef}
      onClick={handleClose}
      onKeyDown={handleKeyDown}
      role="alert"
      tabIndex={0}
      aria-label={`${type} notification: ${message}. Press Enter or Space to dismiss.`}
      className={`notification px-4 py-2 text-sm font-medium rounded-lg shadow-md transition-opacity cursor-pointer
             ${notificationColors[type]} ${isClosing ? "slide-out" : ""}`}
     data-layout-id={layoutEditingBuild ? "notification-div-b2c51e" : undefined}>
      <div className="flex gap-2 items-center" data-layout-id={layoutEditingBuild ? "notification-div-004996" : undefined}>
        <span className="" data-layout-id={layoutEditingBuild ? "notification-span-390825" : undefined}>{icon}</span>
        <span data-layout-id={layoutEditingBuild ? "notification-span-e41313" : undefined}>{message}</span>
      </div>
    </div>
  );
}


