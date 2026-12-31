import type { Metadata } from 'next'
import './globals.css'
import './brabble.css'
import './mobile.css'
export const metadata:Metadata = {title:'SNUC Tech Society',description:'Discover opportunities, build a portfolio, and celebrate what you create at SNU Chennai.'}
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html> }

