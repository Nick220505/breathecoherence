import { Hanken_Grotesk, Jost } from 'next/font/google';

const bodyFont = Hanken_Grotesk({
  subsets: ['latin'],
  variable: '--font-hanken-grotesk',
});

const headingFont = Jost({ subsets: ['latin'], variable: '--font-jost' });

export const fontClassName = `${bodyFont.variable} ${headingFont.variable}`;
