import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata={title:'Master Alpha Search',description:'Discover, rigorously validate, and responsibly deploy durable investment alpha.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="en"><body>{children}</body></html>}
