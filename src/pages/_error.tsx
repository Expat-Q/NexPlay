import React from 'react';
import Head from 'next/head';
import { NextPageContext } from 'next';
import { AlertTriangle, Home } from 'lucide-react';
import { useRouter } from 'next/router';

interface ErrorProps {
    statusCode?: number;
}

const ErrorPage = ({ statusCode }: ErrorProps) => {
    const router = useRouter();

    return (
        <div className="min-h-[50vh] flex flex-col items-center justify-center p-6 text-center">
            <Head>
                <title>Error {statusCode ? statusCode : ''}</title>
            </Head>

            <div className="bg-red-500/10 p-6 rounded-full mb-6 animate-bounce">
                <AlertTriangle className="w-16 h-16 text-red-500" />
            </div>

            <h1 className="text-3xl font-black mb-2 text-gray-900 dark:text-white">
                {statusCode
                    ? `An error ${statusCode} occurred on server`
                    : 'An error occurred on client'}
            </h1>

            <p className="text-gray-500 dark:text-gray-400 mb-8 max-w-sm">
                We apologize for the inconvenience. The application encountered an unexpected state.
            </p>

            <button
                onClick={() => router.push('/')}
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-blue-500/25"
            >
                <Home size={20} />
                Return Home
            </button>
        </div>
    );
};

ErrorPage.getInitialProps = ({ res, err }: NextPageContext) => {
    const statusCode = res ? res.statusCode : err ? err.statusCode : 404;
    return { statusCode };
};

export default ErrorPage;
