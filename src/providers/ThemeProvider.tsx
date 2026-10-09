import React, { createContext, useContext, useState, useEffect } from 'react';

export type AppTheme = 'lush' | 'dark';

interface ThemeContextType {
  theme: AppTheme;
  toggleTheme: () => void;
  setTheme: (theme: AppTheme) => void;
  isLush: boolean;
}

const ThemeContext = createContext<ThemeContextType>({
  theme: 'lush',
  toggleTheme: () => {},
  setTheme: () => {},
  isLush: true,
});

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setThemeState] = useState<AppTheme>('lush');
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedTheme = localStorage.getItem('bsf_theme') as AppTheme;
      if (savedTheme === 'dark' || savedTheme === 'lush') {
        setThemeState(savedTheme);
        applyThemeClass(savedTheme);
      } else {
        applyThemeClass('lush');
      }
    } catch (e) {
      applyThemeClass('lush');
    }
  }, []);

  const applyThemeClass = (newTheme: AppTheme) => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      root.classList.remove('theme-lush', 'theme-dark', 'dark');
      root.classList.add(`theme-${newTheme}`);
      if (newTheme === 'dark') {
        root.classList.add('dark');
      }
    }
  };

  const setTheme = (newTheme: AppTheme) => {
    setThemeState(newTheme);
    applyThemeClass(newTheme);
    try {
      localStorage.setItem('bsf_theme', newTheme);
    } catch (e) {}
  };

  const toggleTheme = () => {
    const nextTheme: AppTheme = theme === 'lush' ? 'dark' : 'lush';
    setTheme(nextTheme);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        isLush: theme === 'lush',
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export const useTheme = () => useContext(ThemeContext);
