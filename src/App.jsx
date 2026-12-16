import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Lenis from 'lenis';
import SpatialEnvironment from './components/SpatialEnvironment';
import MilkPourLoader from './components/MilkPourLoader';
import Navbar from './components/Navbar';
import HeroCrateSection from './components/HeroCrateSection';
import ProcessStorySection from './components/ProcessStorySection';
import ProductDuoSection from './components/ProductDuoSection';
import FooterSection from './components/FooterSection';
import CartDrawer from './components/CartDrawer';
import AttendancePortal from './components/portal/AttendancePortal';
import MilkAttendanceModule from './modules/milkAttendance/MilkAttendanceModule';

function resolveViewFromHash(hash) {
  if (hash === '#milk-attendance') return 'milk-attendance';
  if (hash === '#portal' || hash === '#signin') return 'portal';
  return 'store';
}

export default function App() {
  const [view, setView] = useState(() => resolveViewFromHash(window.location.hash));
  const [selectedProduct, setSelectedProduct] = useState('ghee');
  const [cart, setCart] = useState([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [booting, setBooting] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setBooting(false), 1400);
    return () => clearTimeout(t);
  }, []);

  // Sync URL hash navigation (#portal / #signin / #milk-attendance)
  useEffect(() => {
    const onHashChange = () => {
      setView(resolveViewFromHash(window.location.hash));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const openPortal = () => {
    window.location.hash = 'portal';
    setView('portal');
    window.scrollTo(0, 0);
  };

  const openMilkAttendance = () => {
    window.location.hash = 'milk-attendance';
    setView('milk-attendance');
    window.scrollTo(0, 0);
  };

  const closePortal = () => {
    window.location.hash = '';
    setView('store');
    window.scrollTo(0, 0);
  };

  // Smooth Lenis scroll engine (active on storefront view)
  useEffect(() => {
    if (view !== 'store') return;
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });

    let rafId = 0;
    function raf(time) {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    }
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [view]);

  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleAddToCart = (product, variant, qty) => {
    const key = `${product.id}-${variant.id}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + qty } : i));
      }
      return [
        ...prev,
        {
          key,
          id: product.id,
          name: product.name,
          variantLabel: variant.label,
          unit: variant.unit,
          price: variant.price,
          qty,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleUpdateQty = (key, newQty) => {
    if (newQty <= 0) {
      setCart((prev) => prev.filter((i) => i.key !== key));
    } else {
      setCart((prev) => prev.map((i) => (i.key === key ? { ...i, qty: newQty } : i)));
    }
  };

  const handleRemove = (key) => {
    setCart((prev) => prev.filter((i) => i.key !== key));
  };

  const cartCount = cart.reduce((acc, item) => acc + item.qty, 0);

  return (
    <div className="relative min-h-screen w-full text-[#22110C]">
      <AnimatePresence>
        {booting && (
          <motion.div
            key="milk-boot-loader"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.45, ease: 'easeOut' } }}
            className="fixed inset-0 z-[100] flex items-center justify-center px-6 backdrop-blur-xl"
            style={{
              background:
                'linear-gradient(135deg, #FFFFFF 0%, #FFFDF7 78%, #FFEE9E 100%)',
            }}
          >
            <MilkPourLoader label="Pouring Fresh Sambasiva Dairy..." />
          </motion.div>
        )}
      </AnimatePresence>

      <SpatialEnvironment />

      {view === 'milk-attendance' ? (
        <div className="relative z-10">
          <MilkAttendanceModule onBackToStore={closePortal} />
        </div>
      ) : view === 'portal' ? (
        <div className="vision-bright-surface relative z-10 min-h-screen">
          <AttendancePortal onBackToStore={closePortal} />
        </div>
      ) : (
        <div className="relative z-10">
          <Navbar
            cartCount={cartCount}
            onOpenCart={() => setCartOpen(true)}
            onScrollTo={scrollToSection}
            onOpenPortal={openPortal}
            onOpenMilkAttendance={openMilkAttendance}
          />

          <main>
            <HeroCrateSection onExploreProcess={() => scrollToSection('process')} />

            <ProcessStorySection
              onAddToCart={handleAddToCart}
              selectedProduct={selectedProduct}
              onSelectProduct={setSelectedProduct}
            />

            <ProductDuoSection onAddToCart={handleAddToCart} />
          </main>

          <FooterSection
            onScrollTo={scrollToSection}
            onOpenPortal={openPortal}
            onOpenMilkAttendance={openMilkAttendance}
          />

          <CartDrawer
            isOpen={cartOpen}
            onClose={() => setCartOpen(false)}
            items={cart}
            onUpdateQty={handleUpdateQty}
            onRemove={handleRemove}
            onClear={() => setCart([])}
          />
        </div>
      )}
    </div>
  );
}
