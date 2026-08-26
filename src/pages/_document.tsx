import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
    return (
        <Html lang="en" className="theme-lush">
            <Head>
                <meta name="base:app_id" content="69564f344d3a403912ed88b6" />
                <link rel="manifest" href="/manifest.json" />
                <meta name="theme-color" content="#080C14" />
                <meta name="apple-mobile-web-app-capable" content="yes" />
                <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
                <meta name="apple-mobile-web-app-title" content="BaseSport" />
                
                {/* Mobile Game Fonts: Lilita One, Fredoka, Inter, Satoshi */}
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800;900&family=Lilita+One&display=swap" rel="stylesheet" />
                <link href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap" rel="stylesheet" />

                {/* Prevent extension conflicts with window.ethereum */}
                <script
                    dangerouslySetInnerHTML={{
                        __html: `
                            (function() {
                                try {
                                    const originalDefineProperty = Object.defineProperty;
                                    Object.defineProperty = function(obj, prop, descriptor) {
                                        if (prop === 'ethereum' && obj === window && descriptor && !descriptor.configurable) {
                                            descriptor.configurable = true;
                                        }
                                        return originalDefineProperty.apply(this, arguments);
                                    };
                                } catch (e) {
                                    console.warn('Ethereum safeguard failed', e);
                                }
                            })();
                        `,
                    }}
                />
            </Head>
            <body className="antialiased font-sans">
                <Main />
                <NextScript />
            </body>
        </Html>
    );
}
