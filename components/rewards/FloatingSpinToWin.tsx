"use client";

import React, { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { Gift } from "lucide-react";
import axios from "axios";
import { trackSpinWheel } from "@/lib/gtm";

const SpinWheelModal = dynamic(() => import("./SpinWheelModal"), {
  ssr: false,
});

export default function FloatingSpinToWin() {
  const [modalOpen, setModalOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [hasSpun, setHasSpun] = useState(false);

  useEffect(() => {
    setMounted(true);

    const checkSpunStatus = () => {
      if (typeof window === "undefined") return;
      if (localStorage.getItem("tulsi_has_spun") === "true") {
        setHasSpun(true);
        return;
      }
      const savedPhone = localStorage.getItem("tulsi_user_phone");
      if (savedPhone && savedPhone.length === 10) {
        axios
          .get(`/api/rewards/wallet?phone=${savedPhone}`)
          .then((res) => {
            if (res.data?.success && res.data?.wallet?.hasSpunWheel) {
              setHasSpun(true);
              localStorage.setItem("tulsi_has_spun", "true");
            }
          })
          .catch(() => {});
      }
    };

    checkSpunStatus();

    const handleWalletUpdate = (e: any) => {
      if (e?.detail?.hasSpunWheel || localStorage.getItem("tulsi_has_spun") === "true") {
        setHasSpun(true);
      }
    };

    const handleOpenModal = () => {
      setModalOpen(true);
    };

    window.addEventListener("wallet-updated", handleWalletUpdate);
    window.addEventListener("open-spin-modal", handleOpenModal);
    return () => {
      window.removeEventListener("wallet-updated", handleWalletUpdate);
      window.removeEventListener("open-spin-modal", handleOpenModal);
    };
  }, []);

  if (!mounted) return null;

  return (
    <>
      {/* Floating Center-Left Small Gift Button (Only if not yet spun) */}
      {!hasSpun && (
        <aside
          aria-label="Spin and Win promotion"
          className="fixed left-3 top-1/2 -translate-y-1/2 z-40"
        >
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                trackSpinWheel({ action: "open" });
                setModalOpen(true);
              }}
              title="Spin & Win"
              className="group flex items-center justify-center w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-white hover:bg-emerald-50 shadow-[0_6px_20px_rgba(0,0,0,0.16)] border border-emerald-200 transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer select-none"
            >
              <Gift className="w-5 h-5 text-emerald-700 stroke-[2.2] group-hover:rotate-[-8deg] transition-transform" />
            </button>
            <span className="pointer-events-none absolute top-0 right-0 w-3 h-3 rounded-full bg-amber-400 ring-2 ring-white" />
          </div>
        </aside>
      )}

      {/* Gamified Spin Wheel Modal with 2factor OTP */}
      <SpinWheelModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        onSuccess={(wallet) => {
          setHasSpun(true);
          localStorage.setItem("tulsi_has_spun", "true");
          window.dispatchEvent(new CustomEvent("wallet-updated", { detail: wallet }));
        }}
      />
    </>
  );
}
