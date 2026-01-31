import React from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { Ghost, Home } from 'lucide-react';

export default function Custom404() {
    const router = useRouter();

    return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center">
            <Head>
                <title>Page Not Found</title>
            </Head>

            <div className="bg-gray-100 dark:bg-gray-800 p-6 rounded-full mb-6">
                <Ghost className="w-16 h-16 text-gray-400 dark:text-gray-500" />
            </div>

            <h1 className="text-3xl font-black mb-2 text-gray-900 dark:text-white">
                Page Not Found
            </h1>

            <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-sm">
                The page you are looking for doesn&apos;t exist or has been moved.
            </p>

            <button
                onClick={() => router.push('/')}
                className="flex items-center gap-2 px-6 py-3 bg-gray-900 dark:bg-white text-white dark:text-black rounded-xl font-bold transition-all shadow-lg"
            >
                <Home size={20} />
                Return Home
            </button>
        </div>
    );
}
