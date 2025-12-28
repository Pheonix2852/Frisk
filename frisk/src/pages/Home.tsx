/**
 * Home Page - Landing page with all sections
 */

import { useEffect } from 'react';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { Hero } from '@/components/sections/Hero';
import { AnalysisPanel } from '@/components/sections/AnalysisPanel';
import { HowItWorks } from '@/components/sections/HowItWorks';
import { ExtensionSimulation } from '@/components/sections/ExtensionSimulation';
import { Pricing } from '@/components/sections/Pricing';

gsap.registerPlugin(ScrollTrigger);

export function Home() {
  useEffect(() => {
    // Smooth scroll behavior
    ScrollTrigger.defaults({
      toggleActions: 'play none none reverse',
    });

    // Refresh ScrollTrigger on resize
    const handleResize = () => {
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
    };
  }, []);

  return (
    <>
      <Hero />
      <AnalysisPanel />
      <HowItWorks />
      <Pricing />
      <ExtensionSimulation />
    </>
  );
}

export default Home;
