import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class'],
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // 供应商来源颜色
        qianjue: {
          DEFAULT: '#3B82F6',
          light: '#60A5FA',
          dark: '#2563EB',
        },
        xinyi: {
          DEFAULT: '#10B981',
          light: '#34D399',
          dark: '#059669',
        },
        boden: {
          DEFAULT: '#F59E0B',
          light: '#FBBF24',
          dark: '#D97706',
        },
        custom: {
          DEFAULT: '#8B5CF6',
          light: '#A78BFA',
          dark: '#7C3AED',
        },
        // 状态颜色
        status: {
          planned: '#6B7280',
          in_progress: '#3B82F6',
          completed: '#10B981',
          merged: '#8B5CF6',
          failed: '#EF4444',
        },
      },
    },
  },
  plugins: [],
}

export default config
