import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
    return (
        <Html lang="en" className="theme-lush">
            <Head>
                <meta name="base:app_id" content="69564f344d3a403912ed88b6" />
                <link rel="manifest" href="/manifest.json" />
                <meta name="theme-color" content="#74B816" />
                <meta name="apple-mobile-web-app-capable" content="yes" />
                <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
                <meta name="apple-mobile-web-app-title" content="BaseSport" />
                
                {/* Mobile Game Fonts: Lilita One, Fredoka, Inter, Satoshi */}
                <link rel="preconnect" href="https://fonts.googleapis.com" />
                <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
                <link href="https://fonts.googleapis.com/css2?family=Fredoka:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800;900&family=Lilita+One&display=swap" rel="stylesheet" />
                <link href="https://api.fontshare.com/v2/css?f[]=satoshi@400,500,700,900&display=swap" rel="stylesheet" />

                {/* Prevent multi-wallet extension conflicts with window.ethereum */}
                <script
                    dangerouslySetInnerHTML={{
                        __html: `
                            (function() {
                                try {
                                    var _ethereum = undefined;
                                    var originalDefineProperty = Object.defineProperty;
                                    
                                    // Proxy Object.defineProperty on window.ethereum to be safe & configurable
                                    Object.defineProperty = function(obj, prop, descriptor) {
                                        if ((obj === window || obj === globalThis) && prop === 'ethereum') {
                                            try {
                                                if (descriptor) {
                                                    descriptor.configurable = true;
                                                    // If it has a getter but no setter, inject a safe setter so other extensions don't crash
                                                    if (descriptor.get && !descriptor.set) {
                                                        descriptor.set = function(val) {
                                                            _ethereum = val;
                                                        };
                                                    }
                                                }
                                                return originalDefineProperty.call(this, obj, prop, descriptor);
                                            } catch (e) {
                                                // Swallow redefinition error so extensions don't halt
                                                try {
                                                    if (descriptor && 'value' in descriptor) {
                                                        _ethereum = descriptor.value;
                                                    }
                                                } catch (_) {}
                                                return obj;
                                            }
                                        }
                                        return originalDefineProperty.apply(this, arguments);
                                    };

                                    // Suppress unhandled extension errors from multi-wallet conflicts
                                    window.addEventListener('error', function(event) {
                                        var msg = event && (event.message || '');
                                        if (
                                            msg.includes('Cannot redefine property: ethereum') ||
                                            msg.includes('Cannot set property ethereum') ||
                                            msg.includes('Backpack was unable to override window.ethereum') ||
                                            msg.includes('MetaMask encountered an error setting the global Ethereum provider') ||
                                            msg.includes('MaxListenersExceededWarning') ||
                                            msg.includes('Chrome Version Cannot read properties of null')
                                        ) {
                                            if (event.preventDefault) event.preventDefault();
                                            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
                                            return true;
                                        }
                                    }, true);

                                    // Suppress unhandled promise rejections from extension conflict scripts
                                    window.addEventListener('unhandledrejection', function(event) {
                                        var reason = event && (event.reason ? (event.reason.message || event.reason) : '');
                                        if (
                                            typeof reason === 'string' && (
                                                reason.includes('ethereum') ||
                                                reason.includes('provider') ||
                                                reason.includes('redefine')
                                            )
                                        ) {
                                            if (event.preventDefault) event.preventDefault();
                                            if (event.stopImmediatePropagation) event.stopImmediatePropagation();
                                        }
                                    }, true);
                                } catch (e) {}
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
