"use client";

import * as React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

/**
 * Layered metallic/glass 3D USDC coin element with GPU-composited floating motion.
 * Automatically renders statically when prefers-reduced-motion is enabled.
 */
export function UsdcCoin3D({
  size = 64,
  delay = 0,
  duration = 6,
  tiltDeg = 14,
  className,
}: {
  size?: number;
  delay?: number;
  duration?: number;
  tiltDeg?: number;
  className?: string;
}) {
  const reduced = useReducedMotion();

  return (
    <motion.div
      aria-hidden="true"
      initial={reduced ? false : { opacity: 0, scale: 0.85, y: 14 }}
      animate={
        reduced
          ? { opacity: 1, scale: 1, y: 0 }
          : {
              opacity: 1,
              scale: 1,
              y: [0, -10, 0],
              rotateY: [-tiltDeg, tiltDeg, -tiltDeg],
              rotateZ: [-3, 3, -3],
            }
      }
      transition={
        reduced
          ? { duration: 0 }
          : {
              opacity: { duration: 0.6, delay },
              scale: { duration: 0.6, delay },
              y: { duration, delay, repeat: Infinity, ease: "easeInOut" },
              rotateY: { duration: duration * 1.25, delay, repeat: Infinity, ease: "easeInOut" },
              rotateZ: { duration: duration * 1.4, delay, repeat: Infinity, ease: "easeInOut" },
            }
      }
      style={{ width: size, height: size, perspective: 600 }}
      className={cn("pointer-events-none select-none", className)}
    >
      {/* Layered rim depth shadow */}
      <div
        className="relative flex h-full w-full items-center justify-center rounded-full"
        style={{
          background:
            "linear-gradient(140deg, rgba(103, 232, 249, 0.92) 0%, rgba(20, 184, 166, 0.9) 48%, rgba(15, 23, 42, 0.96) 100%)",
          boxShadow:
            "0 18px 38px -12px rgba(20, 184, 166, 0.45), inset 0 2px 4px rgba(255, 255, 255, 0.45), inset 0 -4px 8px rgba(3, 7, 18, 0.65)",
        }}
      >
        {/* Recessed coin face */}
        <div
          className="flex h-[78%] w-[78%] items-center justify-center rounded-full border border-cyan-200/35"
          style={{
            background:
              "radial-gradient(circle at 32% 28%, rgba(34, 211, 238, 0.35), rgba(11, 19, 36, 0.92) 70%)",
          }}
        >
          <svg
            viewBox="0 0 36 36"
            className="h-[68%] w-[68%] text-cyan-200"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M11 7.5C6.8 10.1 5 14 5 18C5 22 6.8 25.9 11 28.5"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d="M25 7.5C29.2 10.1 31 14 31 18C31 22 29.2 25.9 25 28.5"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              opacity="0.72"
            />
            <path
              d="M18 8.5V27.5M21.4 13.2C21.4 11.4 19.8 10.4 17.8 10.4C15.7 10.4 14.3 11.5 14.3 13.2C14.3 15 15.8 15.8 18 16.4C20.2 17 21.8 17.8 21.8 19.9C21.8 21.8 20.1 23 17.8 23C15.5 23 14 21.7 13.9 19.9"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
        </div>
      </div>
    </motion.div>
  );
}
