// Design System Tokens for POLIGAP
export const designTokens = {
  colors: {
    primary: {
      50: 'rgb(240, 245, 255)',   // Very light purple/blue
      100: 'rgb(224, 235, 255)',  // Light purple/blue
      500: 'rgb(99, 102, 241)',   // Primary purple/blue
      600: 'rgb(79, 70, 229)',    // Dark purple/blue
      900: 'rgb(49, 46, 129)',    // Very dark purple/blue
    },
    secondary: {
      50: 'rgb(255, 242, 242)',   // Very light pink/red
      100: 'rgb(254, 226, 226)',  // Light pink/red
      500: 'rgb(239, 68, 68)',    // Secondary pink/red
      600: 'rgb(220, 38, 38)',    // Dark pink/red
      900: 'rgb(153, 27, 27)',    // Very dark pink/red
    },
    accent: {
      green: {
        50: 'rgb(240, 253, 244)',
        500: 'rgb(34, 197, 94)',   // Green accent
        600: 'rgb(22, 163, 74)',
      },
      blue: {
        50: 'rgb(239, 246, 255)',
        500: 'rgb(59, 130, 246)',  // Blue accent
        600: 'rgb(37, 99, 235)',
      },
      red: {
        50: 'rgb(254, 242, 242)',
        500: 'rgb(239, 68, 68)',   // Red accent
        600: 'rgb(220, 38, 38)',
      },
    },
    neutral: {
      white: 'rgb(255, 255, 255)',
      50: 'rgb(249, 250, 251)',    // Off-white
      100: 'rgb(243, 244, 246)',   // Very light gray
      200: 'rgb(229, 231, 235)',   // Light gray
      300: 'rgb(209, 213, 219)',   // Light gray
      400: 'rgb(156, 163, 175)',   // Medium gray
      500: 'rgb(107, 114, 128)',   // Gray
      600: 'rgb(75, 85, 99)',     // Dark gray
      700: 'rgb(55, 65, 81)',     // Dark gray
      800: 'rgb(31, 41, 55)',     // Very dark gray
      900: 'rgb(17, 24, 39)',     // Near black
      slate: 'rgb(248, 250, 252)', // Light blue-gray
    }
  },
  
  typography: {
    fontFamily: {
      primary: 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen, Ubuntu, Cantarell, "Fira Sans", "Droid Sans", "Helvetica Neue", sans-serif',
      mono: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace'
    },
    fontSize: {
      xs: '12px',
      sm: '14px',
      base: '16px',
      lg: '18px',
      xl: '20px',
      '2xl': '24px',
      '3xl': '30px',
      '4xl': '36px',
      '5xl': '48px'
    },
    fontWeight: {
      regular: 400,
      medium: 500,
      semibold: 600,
      bold: 700
    }
  },
  
  spacing: {
    xs: '4px',
    sm: '8px',
    md: '16px',
    lg: '24px',
    xl: '32px',
    '2xl': '48px',
    '3xl': '64px'
  },
  
  borderRadius: {
    sm: '4px',
    md: '8px',
    lg: '12px',
    xl: '16px',
    full: '50%'
  },
  
  shadows: {
    sm: 'rgba(0, 0, 0, 0.05) 0px 1px 2px 0px',
    base: 'rgba(0, 0, 0, 0.1) 0px 1px 3px 0px, rgba(0, 0, 0, 0.06) 0px 1px 2px 0px',
    md: 'rgba(0, 0, 0, 0.1) 0px 4px 6px -1px, rgba(0, 0, 0, 0.06) 0px 2px 4px -1px',
    lg: 'rgba(0, 0, 0, 0.1) 0px 10px 15px -3px, rgba(0, 0, 0, 0.05) 0px 4px 6px -2px',
    xl: 'rgba(0, 0, 0, 0.25) 0px 20px 25px -5px, rgba(0, 0, 0, 0.04) 0px 10px 10px -5px'
  },
  
  transitions: {
    fast: '150ms ease',
    base: '250ms ease',
    slow: '350ms ease',
    spring: '250ms cubic-bezier(0.4, 0, 0.2, 1)'
  }
};

export type DesignTokens = typeof designTokens;
