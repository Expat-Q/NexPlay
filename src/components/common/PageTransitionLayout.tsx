import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useRouter } from 'next/router';

interface PageTransitionLayoutProps {
  children: React.ReactNode;
}

const pageVariants = {
  initial: {
    opacity: 0,
  },
  in: {
    opacity: 1,
    transition: {
      duration: 0.15,
      ease: 'easeOut',
    },
  },
  out: {
    opacity: 0,
    transition: {
      duration: 0.1,
      ease: 'easeIn',
    },
  },
};

export const PageTransitionLayout: React.FC<PageTransitionLayoutProps> = ({ children }) => {
  const router = useRouter();

  // We key by the primary route path to trigger motion on route navigation
  const routeKey = router.asPath.split('?')[0];

  return (
    <div className="w-full h-full min-h-0 md:min-h-screen bg-transparent relative flex flex-col flex-1">
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={routeKey}
          initial="initial"
          animate="in"
          exit="out"
          variants={pageVariants}
          className="w-full h-full min-h-0 md:min-h-screen flex flex-col flex-1 bg-transparent"
        >
          {children}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};

export default PageTransitionLayout;
