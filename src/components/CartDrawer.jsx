import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X, Minus, Plus, Trash2, CheckCircle2, ShoppingBag } from 'lucide-react';

export default function CartDrawer({
  isOpen,
  onClose,
  items,
  onUpdateQty,
  onRemove,
  onClear,
}) {
  const [deliveryMode, setDeliveryMode] = useState('once');
  const [placed, setPlaced] = useState(false);

  const subtotal = items.reduce((sum, item) => sum + item.price * item.qty, 0);

  const handleCheckout = () => {
    setPlaced(true);
    setTimeout(() => {
      onClear();
      setPlaced(false);
      onClose();
    }, 2400);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md"
          />

          <motion.aside
            initial={{ x: '110%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '110%', opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 30 }}
            className="vision-glass-deep fixed top-4 right-4 bottom-4 z-50 flex w-[calc(100%-2rem)] max-w-md flex-col overflow-hidden rounded-[2rem] text-[#FAF6EE]"
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-white/15 px-6 py-5">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.26em] text-[#F2B830]">
                  Sambasiva Dairy
                </p>
                <h3 className="font-editorial text-2xl font-bold">Your Morning Basket</h3>
              </div>
              <button
                onClick={onClose}
                aria-label="Close cart"
                className="vision-pill-btn flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#FAF6EE] transition hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-6 py-5">
              {placed ? (
                <div className="flex h-full flex-col items-center justify-center text-center">
                  <CheckCircle2 className="h-14 w-14 text-[#F2B830]" />
                  <h4 className="mt-4 font-editorial text-3xl font-bold">
                    Order Reserved
                  </h4>
                  <p className="mt-2 max-w-xs text-sm text-[#FAF6EE]/75">
                    Your dawn batch of Sambasiva Milk &amp; Bilona Ghee is queued for
                    fresh dispatch.
                  </p>
                </div>
              ) : items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center opacity-75">
                  <ShoppingBag className="h-12 w-12 text-[#F2B830]/55" />
                  <p className="mt-3 font-editorial text-2xl font-bold">Basket is empty</p>
                  <p className="mt-1 text-sm text-[#FAF6EE]/65">
                    Add Pure Farm Milk or Bilona Ghee to begin.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Delivery cadence */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-2xl border border-white/15 bg-black/30 p-1.5">
                    {[
                      { id: 'once', label: 'Single Morning Order' },
                      { id: 'daily', label: 'Daily Dawn Delivery' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        onClick={() => setDeliveryMode(opt.id)}
                        className={`cursor-pointer rounded-xl py-2 text-[11px] font-bold tracking-wide transition ${
                          deliveryMode === opt.id
                            ? 'bg-[#F5EFE4] text-[#7E1218] shadow-sm'
                            : 'text-[#FAF6EE]/75 hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {items.map((item) => (
                    <div
                      key={item.key}
                      className="vision-glass flex items-center justify-between gap-4 rounded-2xl p-4"
                    >
                      <div>
                        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[#F2B830]">
                          {item.variantLabel} · {item.unit}
                        </p>
                        <h4 className="font-editorial text-xl font-bold">{item.name}</h4>
                        <p className="mt-0.5 text-sm font-semibold text-[#FAF6EE]/80">
                          ₹{item.price * item.qty}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex items-center rounded-full border border-white/20 bg-black/30 px-1.5 py-1">
                          <button
                            onClick={() => onUpdateQty(item.key, item.qty - 1)}
                            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full hover:bg-white/15"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <span className="min-w-6 text-center text-xs font-bold">
                            {item.qty}
                          </span>
                          <button
                            onClick={() => onUpdateQty(item.key, item.qty + 1)}
                            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full hover:bg-white/15"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <button
                          onClick={() => onRemove(item.key)}
                          aria-label="Remove item"
                          className="cursor-pointer p-1.5 text-[#FAF6EE]/60 transition hover:text-[#F2B830]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            {items.length > 0 && !placed && (
              <div className="border-t border-white/15 bg-black/25 px-6 py-5">
                <div className="mb-4 flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-[0.2em] text-[#FAF6EE]/70">
                    Total ({deliveryMode === 'daily' ? 'Per Morning' : 'One-Time'})
                  </span>
                  <span className="font-editorial text-3xl font-bold text-[#F2B830]">
                    ₹{subtotal}
                  </span>
                </div>
                <button
                  onClick={handleCheckout}
                  className="w-full cursor-pointer rounded-full border border-[#F2B830]/40 bg-gradient-to-b from-[#B31922] to-[#7E1218] py-3.5 text-xs font-extrabold uppercase tracking-[0.22em] text-[#FAF6EE] shadow-md transition hover:brightness-110"
                >
                  Confirm Dawn Dispatch
                </button>
              </div>
            )}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
