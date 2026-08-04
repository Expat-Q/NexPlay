import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
    return (
        <Html lang="en">
            <Head>
                <meta name="base:app_id" content="69564f344d3a403912ed88b6" />
                <meta
                    name="fc:miniapp"
                    content={JSON.stringify({
                        version: "next",
                        imageUrl: "https://basesportfantasy.vercel.app/splash.png",
                        button: {
                            title: "Play Now",
                            action: {
                                type: "launch_miniapp",
                                name: "Base Sport Fantasy",
                                url: "https://basesportfantasy.vercel.app",
                                splashImageUrl: "https://basesportfantasy.vercel.app/splash.png",
                                splashBackgroundColor: "#000000"
                            }
                        }
                    })}
                />
                {/* Prevent extension conflicts with window.ethereum */}
                <script
                    dangerouslySetInnerHTML={{
                        __html: `
                            (function() {
                                try {
                                    const originalDefineProperty = Object.defineProperty;
                                    Object.defineProperty = function(obj, prop, descriptor) {
                                        if (prop === 'ethereum' && obj === window && descriptor && !descriptor.configurable) {
                                            // Force it to be configurable so extensions don't crash when trying to redefine it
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
            <body>
                <Main />
                <NextScript />
            </body>
        </Html>
    );
}
