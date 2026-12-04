import { useEffect, useState } from 'react';

export interface AndroidScaleState {
  fontScale: number;
  isLargeFont: boolean;
  isExtraLargeFont: boolean;
  isLandscape: boolean;
}

const readInitialScale = (): number => {
  if (typeof window === 'undefined') return 1;
  const winScale = (window as any).__ANDROID_FONT_SCALE__;
  if (typeof winScale === 'number' && winScale > 0) return winScale;
  const cssVal = parseFloat(
    getComputedStyle(document.documentElement).getPropertyValue('--android-font-scale'),
  );
  return Number.isFinite(cssVal) && cssVal > 0 ? cssVal : 1;
};

const readIsLandscape = (): boolean => {
  if (typeof window === 'undefined') return false;
  return window.innerWidth > window.innerHeight;
};

export function useAndroidFontScale(): AndroidScaleState {
  const [fontScale, setFontScale] = useState<number>(readInitialScale);
  const [isLandscape, setIsLandscape] = useState<boolean>(readIsLandscape);

  useEffect(() => {
    const syncAttributes = (scale: number) => {
      const tier = scale >= 1.5 ? 'xlarge' : scale >= 1.25 ? 'large' : 'normal';
      document.documentElement.setAttribute('data-font-scale', tier);
    };

    syncAttributes(fontScale);

    const handleFontScale = (e: Event) => {
      const detail = (e as CustomEvent<{ fontScale?: number }>).detail;
      const next = detail?.fontScale && detail.fontScale > 0 ? detail.fontScale : readInitialScale();
      setFontScale(next);
      syncAttributes(next);
    };

    const handleViewportChange = () => {
      setIsLandscape(readIsLandscape());
    };

    window.addEventListener('androidFontScaleChange', handleFontScale);
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('orientationchange', handleViewportChange);
    window.visualViewport?.addEventListener('resize', handleViewportChange);

    return () => {
      window.removeEventListener('androidFontScaleChange', handleFontScale);
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('orientationchange', handleViewportChange);
      window.visualViewport?.removeEventListener('resize', handleViewportChange);
    };
  }, [fontScale]);

  return {
    fontScale,
    isLargeFont: fontScale >= 1.25,
    isExtraLargeFont: fontScale >= 1.5,
    isLandscape,
  };
}
